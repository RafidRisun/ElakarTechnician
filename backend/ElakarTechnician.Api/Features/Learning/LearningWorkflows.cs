using Npgsql;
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

    // Validate revision and answer shape, then lock progress before checking
    // prerequisites, scoring and inserting a pass. A transaction keeps these atomic.
    public async Task<LearningAttempt> SubmitQuizGroup(Guid providerId, string badge, string quizId, AnswersRequest request)
    {
        var course = await catalog.Get(badge, (await providers.GetProfile(providerId)).Service);
        RequireRevision(course, request.Revision);
        var quiz = course.SchemaVersion == 2 ? course.Quizzes!.FirstOrDefault(group => group.Id == quizId) : null;
        if (quiz is null) throw new ApiError(404, "not_found");
        if (request.Answers is null || request.Answers.Length != quiz.Questions.Length || request.Answers.Any(a => a is < 0 or > 3))
            throw new ApiError(400, "answer_all");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var completedLessons = await LockProgress(connection, providerId, course);
        // Progress lock serializes lesson updates, repeated submissions and group pass insertion.
        await using (var previous = Database.Command(connection, $"SELECT {AttemptColumns} FROM quiz_attempts WHERE id=(SELECT attempt_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2 AND quiz_id=$3)", providerId, course.Key, quizId))
        await using (var reader = await previous.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync()) return ReadAttempt(reader);
        }
        // The earlier successful attempt is reused on repeat submissions. Otherwise
        // only the next unpassed group can be attempted after all its lessons are reviewed.
        var passedQuizIds = await ReadPassedQuizIds(connection, providerId, course);
        var nextQuiz = course.Quizzes!.First(group => !passedQuizIds.Contains(group.Id));
        var lastLessonIndex = Array.FindIndex(course.Lessons, lesson => lesson.Id == quiz.LessonIds[^1]);
        if (nextQuiz.Id != quizId || completedLessons < lastLessonIndex + 1) throw new ApiError(409, "review_lessons");
        // Correct answers stay in the backend catalog. Compare option indexes here;
        // 80% passes, and only the final outstanding group can qualify this attempt for a badge.
        var total = quiz.Questions.Length;
        var score = quiz.Questions.Select((question, index) => question.Answer == request.Answers[index] ? 1 : 0).Sum();
        var passed = score * 100 >= total * 80;
        var qualifiesBadge = passed && passedQuizIds.Count + 1 == course.Quizzes!.Length;
        var attempt = Guid.NewGuid();
        await using (var insert = Database.Command(connection, "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,total,quiz_id,qualifies_badge) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", attempt, providerId, badge, course.Key, score, total, quizId, qualifiesBadge))
            await insert.ExecuteNonQueryAsync();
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
        if (!config.GetValue<bool>("Demo:Enabled")) throw new ApiError(403, "demo_disabled");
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
            if (reader.GetInt32(1) * 100 < reader.GetInt32(2) * 80 || !reader.GetBoolean(3)) throw new ApiError(409, "quiz_not_passed");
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
