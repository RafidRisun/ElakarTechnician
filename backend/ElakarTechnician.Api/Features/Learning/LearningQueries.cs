using Npgsql;
using static ElakarTechnician.Api.LearningProgress;
namespace ElakarTechnician.Api;

// Reads current published learning content and provider-owned assessment
// state, returning answer-free course projections and resumable badge attempts.
public sealed class LearningQueries(Database db, ProviderQueries providers, ICourseCatalog catalog, IConfiguration config)
{
    private bool Manual => BadgePaymentMode.IsManual(config);
    // Return the latest unpaid qualifying pass per unearned badge. Eligibility
    // is stored on the attempt, so it can survive a later course-content revision.
    public async Task<List<LearningAttempt>> GetPendingBadges(Guid providerId)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        var pending = Manual
            ? "NOT EXISTS(SELECT 1 FROM badge_invoices i WHERE i.provider_id=q.provider_id AND i.badge=q.badge)"
            : "paid_at IS NULL AND NOT EXISTS(SELECT 1 FROM earned_badges b WHERE b.provider_id=q.provider_id AND b.badge=q.badge)";
        await using var command = Database.Command(connection, $"""
            SELECT DISTINCT ON (badge) {AttemptColumns(Manual)} FROM quiz_attempts q
            WHERE provider_id=$1 AND score >= quiz_pass_score(total) AND qualifies_badge AND {pending}
            ORDER BY badge,created_at DESC,id DESC
            """, providerId);
        await using var reader = await command.ExecuteReaderAsync();
        List<LearningAttempt> items = [];
        while (await reader.ReadAsync()) items.Add(ReadAttempt(reader));
        return items;
    }

    // Select by the owner's saved service, then read review and quiz passes for
    // this revision only. Projection strips answer keys before the response is serialized.
    public async Task<PublicCourse> GetCourse(Guid providerId, string badge)
    {
        var course = await catalog.Get(badge, (await providers.GetProfile(providerId)).Service);
        var progress = await db.Scalar<int>("SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2", providerId, course.Key);
        await using var connection = await db.Source.OpenConnectionAsync();
        var passedQuizIds = await ReadPassedQuizIds(connection, providerId, course);
        var activeQuiz = course.Quizzes?.FirstOrDefault(quiz => !passedQuizIds.Contains(quiz.Id)) ?? course.Quizzes?.LastOrDefault();
        return new(course.Id, course.Key, course.SchemaVersion, course.Badge, course.Title, course.TitleBn,
            course.Lessons.Select(lesson => new PublicLesson(lesson.Id, lesson.Title, lesson.TitleBn, lesson.Body, lesson.BodyBn, lesson.Blocks)),
            (course.Questions ?? []).Select(ToPublicQuestion),
            (course.Quizzes ?? []).Select(quiz => new PublicQuiz(quiz.Id, quiz.Title, quiz.TitleBn, quiz.LessonIds,
                quiz.AttemptSize is null ? quiz.Questions.Select(ToPublicQuestion) : [], quiz.AttemptSize)),
            (course.Quizzes ?? []).Where(quiz => passedQuizIds.Contains(quiz.Id)).Select(quiz => quiz.Id),
            progress, course.Lessons.Length, course.SchemaVersion == 2 ? course.Quizzes!.Sum(quiz => quiz.QuestionCount) : course.Questions!.Length,
            80, PassScore(activeQuiz?.QuestionCount ?? course.Questions!.Length), 200);
    }

    // Both attempt ID and authenticated owner must match. A caller cannot inspect
    // another provider's result by learning its attempt ID.
    public async Task<LearningAttempt> GetAttempt(Guid providerId, Guid attempt)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, $"SELECT {AttemptColumns(Manual)} FROM quiz_attempts q WHERE id=$1 AND provider_id=$2", attempt, providerId);
        await using var reader = await command.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
        return ReadAttempt(reader);
    }
}
