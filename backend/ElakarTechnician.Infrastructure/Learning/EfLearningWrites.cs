using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Domain.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Security.Cryptography;
using static ElakarTechnician.Application.Learning.LearningRules;
using static ElakarTechnician.Infrastructure.Learning.LearningProgress;

namespace ElakarTechnician.Infrastructure.Learning;

// Owns learning write transactions: ordered review, server-scored assessment
// and demo awards. Each workflow keeps all dependent SQL on one locked connection.
internal sealed class EfLearningWrites(ElakarDbContext db, LearningOptions options) : ILearningWrites
{
    // Review may repeat an already reviewed lesson but cannot skip a lesson.
    // Schema 2 also stops at the first group whose quiz has not passed.
    public async Task<LessonProgressResponse> CompleteLesson(Guid providerId, Course course, int index)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var courseKey = course.Key;
        var completedLessons = await LockProgress(connection, providerId, courseKey);
        var passedQuizIds = course.SchemaVersion == 2 && index <= completedLessons
            ? await ReadPassedQuizIds(db, providerId, courseKey)
            : [];
        RequireLessonAvailable(course, index, completedLessons, passedQuizIds);
        var nextCompleted = Math.Max(completedLessons, index + 1);
        await SetCompletedLessons(providerId, courseKey, nextCompleted);
        await transaction.CommitAsync();
        return new(nextCompleted);
    }

    private async Task<int> CountPassesForReadyQuiz(Guid providerId, Course course, string courseKey, CourseQuiz quiz, int completed)
    {
        var passed = await ReadPassedQuizIds(db, providerId, courseKey);
        RequireQuizReady(course, quiz, completed, passed);
        return passed.Count;
    }

    public async Task<PublicQuizDraw> StartQuizDraw(Guid providerId, Course course, CourseQuiz quiz, int size)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var courseKey = course.Key;
        var completed = await LockProgress(connection, providerId, courseKey);
        await CountPassesForReadyQuiz(providerId, course, courseKey, quiz, completed);
        var existing = await db.QuizDraws.AsNoTracking()
            .Where(row => row.ProviderId == providerId && row.CourseKey == courseKey
                && row.QuizId == quiz.Id && !row.AttemptId.HasValue)
            .Select(row => new { row.Id, row.QuestionPositions })
            .SingleOrDefaultAsync();
        if (existing is not null) return Project(existing.Id, existing.QuestionPositions);

        var bank = Enumerable.Range(0, quiz.Questions.Length).ToArray();
        RandomNumberGenerator.Shuffle<int>(bank);
        var positions = bank[..size];
        var id = Guid.NewGuid();
        db.QuizDraws.Add(new QuizDrawRow
        {
            Id = id,
            ProviderId = providerId,
            CourseKey = courseKey,
            QuizId = quiz.Id,
            QuestionPositions = positions,
        });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Project(id, positions);

        PublicQuizDraw Project(Guid drawId, int[] selection) =>
            new(drawId, selection.Select(position => ToPublicQuestion(quiz.Questions[position])));
    }

    // Lock progress before checking prerequisites, scoring, and inserting a pass.
    public async Task<LearningAttempt> SubmitQuizGroup(Guid providerId, Course course, CourseQuiz quiz, int[] answers, Guid? drawId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var courseKey = course.Key;
        var completedLessons = await LockProgress(connection, providerId, courseKey);
        var questions = quiz.Questions;
        // Fixed quizzes retain their original pass-replay contract. Bank submissions
        // replay their own result (including a failure), even during a later reread.
        Guid? previousId;
        if (quiz.AttemptSize is not null)
        {
            if (drawId is null) throw new ApiError(409, "review_lessons");
            await using var draw = Database.Command(connection, """
                SELECT question_positions,attempt_id FROM quiz_draws
                WHERE id=$1 AND provider_id=$2 AND course_key=$3 AND quiz_id=$4
                """, drawId, providerId, courseKey, quiz.Id);
            await using var reader = await draw.ExecuteReaderAsync();
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            questions = reader.GetFieldValue<int[]>(0).Select(position => quiz.Questions[position]).ToArray();
            previousId = reader.IsDBNull(1) ? null : reader.GetGuid(1);
        }
        else
        {
            await using var previous = Database.Command(connection, "SELECT attempt_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2 AND quiz_id=$3", providerId, courseKey, quiz.Id);
            previousId = (Guid?)await previous.ExecuteScalarAsync();
        }
        if (previousId is not null)
        {
            await using var previous = Database.Command(connection, $"SELECT {AttemptColumns(options.ManualPayment)} FROM quiz_attempts q WHERE id=$1", previousId);
            await using var reader = await previous.ExecuteReaderAsync();
            await reader.ReadAsync();
            return ReadAttempt(reader);
        }
        var passedCount = await CountPassesForReadyQuiz(providerId, course, courseKey, quiz, completedLessons);
        // Correct answers stay in the backend catalog. Compare option indexes here;
        // 80% passes, and only the final outstanding group can qualify this attempt for a badge.
        var total = questions.Length;
        var score = QuizScoring.CountCorrect(questions.Select(question => question.Answer), answers);
        var passed = QuizScoring.HasPassed(score, total);
        var qualifiesBadge = passed && passedCount + 1 == course.Quizzes!.Length;
        var attempt = Guid.NewGuid();
        await using (var insert = Database.Command(connection, "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,total,quiz_id,qualifies_badge) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", attempt, providerId, course.Badge, courseKey, score, total, quiz.Id, qualifiesBadge))
            await insert.ExecuteNonQueryAsync();
        if (quiz.AttemptSize is not null)
        {
            await using var finish = Database.Command(connection, "UPDATE quiz_draws SET attempt_id=$2 WHERE id=$1", drawId, attempt);
            await finish.ExecuteNonQueryAsync();
        }
        if (passed)
        {
            await using var pass = Database.Command(connection, "INSERT INTO quiz_group_passes(provider_id,course_key,quiz_id,attempt_id) VALUES($1,$2,$3,$4)", providerId, courseKey, quiz.Id, attempt);
            await pass.ExecuteNonQueryAsync();
        }
        else
        {
            // Failure requires rereading this group from its first lesson. Previously
            // passed quiz groups remain saved and do not need to be taken again.
            await SetCompletedLessons(providerId, courseKey, FindLesson(course, quiz.LessonIds[0]));
        }
        await transaction.CommitAsync();
        return new LearningAttempt(attempt, course.Badge, score, passed, false, 200, total, quiz.Id, qualifiesBadge);
    }

    // Keep the original schema 1 behavior: ten server-scored questions after all
    // lessons, followed by a review reset even when the final assessment passes.
    public async Task<LearningAttempt> SubmitLegacyQuiz(Guid providerId, Course course, int[] answers)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var courseKey = course.Key;
        var completed = await LockProgress(connection, providerId, courseKey);
        if (completed != course.Lessons.Length) throw new ApiError(409, "review_lessons");
        var score = QuizScoring.CountCorrect(course.Questions!.Select(question => question.Answer), answers);
        var attempt = Guid.NewGuid();
        await using (var insert = Database.Command(connection, "INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score) VALUES($1,$2,$3,$4,$5)", attempt, providerId, course.Badge, courseKey, score))
            await insert.ExecuteNonQueryAsync();
        await SetCompletedLessons(providerId, courseKey, 0);
        await transaction.CommitAsync();
        return new LearningAttempt(attempt, course.Badge, score, QuizScoring.HasPassed(score, 10), false, 200, 10, null, true);
    }

    // Explicitly simulated payment: no financial credentials or bKash request.
    // Lock the provider and owned attempt, verify eligibility, then award and mark paid
    // in one transaction. The unique provider/badge rule and COALESCE make repeats safe.
    public async Task PayDemo(Guid providerId, Guid attempt)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        await using (var account = Database.Command(connection, "SELECT id FROM providers WHERE id=$1 FOR UPDATE", providerId))
            await account.ExecuteScalarAsync();
        string badge;
        await using (var read = Database.Command(connection, "SELECT badge,score,total,qualifies_badge FROM quiz_attempts WHERE id=$1 AND provider_id=$2 FOR UPDATE", attempt, providerId))
        await using (var reader = await read.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            if (!QuizScoring.HasPassed(reader.GetInt32(1), reader.GetInt32(2)) || !reader.GetBoolean(3)) throw new ApiError(409, "quiz_not_passed");
            badge = reader.GetString(0);
        }
        await using (var award = Database.Command(connection, "INSERT INTO earned_badges(provider_id,badge,attempt_id) VALUES($1,$2,$3) ON CONFLICT(provider_id,badge) DO NOTHING", providerId, badge, attempt))
            await award.ExecuteNonQueryAsync();
        await using (var paid = Database.Command(connection, "UPDATE quiz_attempts SET paid_at=COALESCE(paid_at,now()) WHERE id=$1", attempt))
            await paid.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
    }

    private Task<int> SetCompletedLessons(Guid providerId, string courseKey, int completed) =>
        db.LessonProgress.Where(row => row.ProviderId == providerId && row.CourseKey == courseKey)
            .ExecuteUpdateAsync(update => update.SetProperty(row => row.Completed, completed));
}
