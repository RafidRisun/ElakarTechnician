using Npgsql;
using System.Security.Cryptography;
using static ElakarTechnician.Api.LearningProgress;
namespace ElakarTechnician.Api;

// Owns learning write transactions: ordered review, server-scored assessment
// and demo awards. Each workflow keeps all dependent SQL on one locked connection.
public sealed class LearningWorkflows(Database db, ProviderQueries providers, ICourseCatalog catalog, IConfiguration config)
{
    // Review may repeat an already reviewed lesson but cannot skip a lesson.
    // Schema 2 also stops at the first group whose quiz has not passed.
    public async Task<LessonProgressResponse> CompleteLesson(Guid providerId, string badge, int index, string? revision)
    {
        var course = await catalog.Get(badge, (await providers.GetProfile(providerId)).Service);
        RequireRevision(course, revision);
        if (index < 0 || index >= course.Lessons.Length) throw new ApiError(400, "invalid_request");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var completedLessons = await LockProgress(connection, providerId, course);
        if (index > completedLessons) throw new ApiError(409, "review_lessons");
        if (course.SchemaVersion == 2)
        {
            var passedQuizIds = await ReadPassedQuizIds(connection, providerId, course);
            var boundary = course.Quizzes!.FirstOrDefault(group => !passedQuizIds.Contains(group.Id));
            if (boundary is not null && index > Array.FindIndex(course.Lessons, lesson => lesson.Id == boundary.LessonIds[^1]))
                throw new ApiError(409, "review_lessons");
        }
        var nextCompleted = Math.Max(completedLessons, index + 1);
        await using (var update = Database.Command(connection, "UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2", providerId, course.Key, nextCompleted))
            await update.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return new(nextCompleted);
    }

    private async Task<(Course Course, CourseQuiz Quiz)> GetQuiz(Guid providerId, string badge, string quizId, string? revision)
    {
        var course = await catalog.Get(badge, (await providers.GetProfile(providerId)).Service);
        RequireRevision(course, revision);
        var quiz = course.Quizzes?.FirstOrDefault(group => group.Id == quizId);
        return (course, quiz ?? throw new ApiError(404, "not_found"));
    }

    private static async Task<int> RequireQuizReady(NpgsqlConnection connection, Guid providerId, Course course, CourseQuiz quiz, int completed)
    {
        var passed = await ReadPassedQuizIds(connection, providerId, course);
        var next = course.Quizzes!.FirstOrDefault(group => !passed.Contains(group.Id));
        var lastLesson = Array.FindIndex(course.Lessons, lesson => lesson.Id == quiz.LessonIds[^1]);
        if (next?.Id != quiz.Id || completed <= lastLesson) throw new ApiError(409, "review_lessons");
        return passed.Count;
    }

    public async Task<PublicQuizDraw> StartQuizDraw(Guid providerId, string badge, string quizId, string? revision)
    {
        var (course, quiz) = await GetQuiz(providerId, badge, quizId, revision);
        if (quiz.AttemptSize is not int size) throw new ApiError(400, "invalid_request");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var completed = await LockProgress(connection, providerId, course);
        await RequireQuizReady(connection, providerId, course, quiz, completed);
        await using (var existing = Database.Command(connection, """
            SELECT id,question_positions FROM quiz_draws
            WHERE provider_id=$1 AND course_key=$2 AND quiz_id=$3 AND attempt_id IS NULL
            """, providerId, course.Key, quizId))
        await using (var reader = await existing.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync()) return Project(reader.GetGuid(0), reader.GetFieldValue<int[]>(1));
        }
        var bank = Enumerable.Range(0, quiz.Questions.Length).ToArray();
        RandomNumberGenerator.Shuffle<int>(bank);
        var positions = bank[..size];
        var id = Guid.NewGuid();
        await using (var insert = Database.Command(connection, """
            INSERT INTO quiz_draws(id,provider_id,course_key,quiz_id,question_positions) VALUES($1,$2,$3,$4,$5)
            """, id, providerId, course.Key, quizId, positions)) await insert.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return Project(id, positions);

        PublicQuizDraw Project(Guid drawId, int[] selection) =>
            new(drawId, selection.Select(position => ToPublicQuestion(quiz.Questions[position])));
    }

    // Validate revision and answer shape, then lock progress before checking
    // prerequisites, scoring and inserting a pass. A transaction keeps these atomic.
    public async Task<LearningAttempt> SubmitQuizGroup(Guid providerId, string badge, string quizId, AnswersRequest request)
    {
        var (course, quiz) = await GetQuiz(providerId, badge, quizId, request.Revision);
        if (request.Answers is null || request.Answers.Length != quiz.QuestionCount || request.Answers.Any(a => a is < 0 or > 3))
            throw new ApiError(400, "answer_all");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var completedLessons = await LockProgress(connection, providerId, course);
        var questions = quiz.Questions;
        // Fixed quizzes retain their original pass-replay contract. Bank submissions
        // replay their own result (including a failure), even during a later reread.
        Guid? previousId;
        if (quiz.AttemptSize is not null)
        {
            if (request.DrawId is null) throw new ApiError(409, "review_lessons");
            await using var draw = Database.Command(connection, """
                SELECT question_positions,attempt_id FROM quiz_draws
                WHERE id=$1 AND provider_id=$2 AND course_key=$3 AND quiz_id=$4
                """, request.DrawId, providerId, course.Key, quiz.Id);
            await using var reader = await draw.ExecuteReaderAsync();
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            questions = reader.GetFieldValue<int[]>(0).Select(position => quiz.Questions[position]).ToArray();
            previousId = reader.IsDBNull(1) ? null : reader.GetGuid(1);
        }
        else
        {
            await using var previous = Database.Command(connection, "SELECT attempt_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2 AND quiz_id=$3", providerId, course.Key, quizId);
            previousId = (Guid?)await previous.ExecuteScalarAsync();
        }
        if (previousId is not null)
        {
            await using var previous = Database.Command(connection, $"SELECT {AttemptColumns(BadgePaymentMode.IsManual(config))} FROM quiz_attempts q WHERE id=$1", previousId);
            await using var reader = await previous.ExecuteReaderAsync();
            await reader.ReadAsync();
            return ReadAttempt(reader);
        }
        var passedCount = await RequireQuizReady(connection, providerId, course, quiz, completedLessons);
        // Correct answers stay in the backend catalog. Compare option indexes here;
        // 80% passes, and only the final outstanding group can qualify this attempt for a badge.
        var total = questions.Length;
        var score = questions.Select((question, index) => question.Answer == request.Answers[index] ? 1 : 0).Sum();
        var passed = score >= PassScore(total);
        var qualifiesBadge = passed && passedCount + 1 == course.Quizzes!.Length;
        var attempt = Guid.NewGuid();
        await using (var insert = Database.Command(connection, "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,total,quiz_id,qualifies_badge) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", attempt, providerId, badge, course.Key, score, total, quizId, qualifiesBadge))
            await insert.ExecuteNonQueryAsync();
        if (quiz.AttemptSize is not null)
        {
            await using var finish = Database.Command(connection, "UPDATE quiz_draws SET attempt_id=$2 WHERE id=$1", request.DrawId, attempt);
            await finish.ExecuteNonQueryAsync();
        }
        if (passed)
        {
            await using var pass = Database.Command(connection, "INSERT INTO quiz_group_passes(provider_id,course_key,quiz_id,attempt_id) VALUES($1,$2,$3,$4)", providerId, course.Key, quizId, attempt);
            await pass.ExecuteNonQueryAsync();
        }
        else
        {
            // Failure requires rereading this group from its first lesson. Previously
            // passed quiz groups remain saved and do not need to be taken again.
            var firstLessonIndex = Array.FindIndex(course.Lessons, lesson => lesson.Id == quiz.LessonIds[0]);
            await using var reset = Database.Command(connection, "UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2", providerId, course.Key, firstLessonIndex);
            await reset.ExecuteNonQueryAsync();
        }
        await transaction.CommitAsync();
        return new LearningAttempt(attempt, badge, score, passed, false, 200, total, quizId, qualifiesBadge);
    }

    // Keep the original schema 1 behavior: ten server-scored questions after all
    // lessons, followed by a review reset even when the final assessment passes.
    public async Task<LearningAttempt> SubmitLegacyQuiz(Guid providerId, string badge, AnswersRequest request)
    {
        var course = await catalog.Get(badge, (await providers.GetProfile(providerId)).Service);
        if (course.SchemaVersion != 1) throw new ApiError(409, "quiz_group_required");
        if (request.Answers is null || request.Answers.Length != 10 || request.Answers.Any(a => a is < 0 or > 3))
            throw new ApiError(400, "answer_all");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var completed = await LockProgress(connection, providerId, course);
        if (completed != course.Lessons.Length) throw new ApiError(409, "review_lessons");
        var score = course.Questions!.Select((question, index) => question.Answer == request.Answers[index] ? 1 : 0).Sum();
        var attempt = Guid.NewGuid();
        await using (var insert = Database.Command(connection, "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score) VALUES($1,$2,$3,$4,$5)", attempt, providerId, badge, course.Key, score))
            await insert.ExecuteNonQueryAsync();
        await using (var reset = Database.Command(connection, "UPDATE lesson_progress SET completed=0 WHERE provider_id=$1 AND course_key=$2", providerId, course.Key))
            await reset.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return new LearningAttempt(attempt, badge, score, score >= 8, false, 200, 10, null, true);
    }

    // Explicitly simulated payment: no financial credentials or bKash request.
    // Lock the provider and owned attempt, verify eligibility, then award and mark paid
    // in one transaction. The unique provider/badge rule and COALESCE make repeats safe.
    public async Task<ProviderProfile> PayDemo(Guid providerId, Guid attempt, DemoPaymentRequest request)
    {
        if (BadgePaymentMode.IsManual(config) || !config.GetValue<bool>("Demo:Enabled")) throw new ApiError(403, "demo_disabled");
        if (!request.ConfirmSimulation) throw new ApiError(400, "confirm_simulation");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using (var account = Database.Command(connection, "SELECT id FROM providers WHERE id=$1 FOR UPDATE", providerId))
            await account.ExecuteScalarAsync();
        string badge;
        await using (var read = Database.Command(connection, "SELECT badge,score,total,qualifies_badge FROM quiz_attempts WHERE id=$1 AND provider_id=$2 FOR UPDATE", attempt, providerId))
        await using (var reader = await read.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            if (reader.GetInt32(1) < PassScore(reader.GetInt32(2)) || !reader.GetBoolean(3)) throw new ApiError(409, "quiz_not_passed");
            badge = reader.GetString(0);
        }
        await using (var award = Database.Command(connection, "INSERT INTO earned_badges(provider_id,badge,attempt_id) VALUES($1,$2,$3) ON CONFLICT(provider_id,badge) DO NOTHING", providerId, badge, attempt))
            await award.ExecuteNonQueryAsync();
        await using (var paid = Database.Command(connection, "UPDATE quiz_attempts SET paid_at=COALESCE(paid_at,now()) WHERE id=$1", attempt))
            await paid.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return await providers.GetProfile(providerId);
    }
}
