using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Providers;

namespace ElakarTechnician.Application.Learning;

public sealed class LearningWorkflows(
    ILearningWrites writes, IProfileReader profiles, ICourseCatalog catalog, LearningOptions options)
{
    public async Task<LessonProgressResponse> CompleteLesson(
        Guid providerId, string badge, int index, string? revision, CancellationToken cancellationToken)
    {
        var course = await GetCourse(providerId, badge, cancellationToken);
        LearningRules.RequireRevision(course, revision);
        if (index < 0 || index >= course.Lessons.Length)
            throw new ApiError(400, "invalid_request");
        return await writes.CompleteLesson(providerId, course, index);
    }

    public async Task<PublicQuizDraw> StartQuizDraw(
        Guid providerId, string badge, string quizId, string? revision, CancellationToken cancellationToken)
    {
        var (course, quiz) = await GetQuiz(providerId, badge, quizId, revision, cancellationToken);
        if (quiz.AttemptSize is not int size)
            throw new ApiError(400, "invalid_request");
        return await writes.StartQuizDraw(providerId, course, quiz, size);
    }

    public async Task<LearningAttempt> SubmitQuizGroup(
        Guid providerId, string badge, string quizId, AnswersRequest request, CancellationToken cancellationToken)
    {
        var (course, quiz) = await GetQuiz(providerId, badge, quizId, request.Revision, cancellationToken);
        var answers = RequireAnswers(request.Answers, quiz.QuestionCount);
        return await writes.SubmitQuizGroup(providerId, course, quiz, answers, request.DrawId);
    }

    public async Task<LearningAttempt> SubmitLegacyQuiz(
        Guid providerId, string badge, AnswersRequest request, CancellationToken cancellationToken)
    {
        var course = await GetCourse(providerId, badge, cancellationToken);
        if (course.SchemaVersion != 1)
            throw new ApiError(409, "quiz_group_required");
        var answers = RequireAnswers(request.Answers, 10);
        return await writes.SubmitLegacyQuiz(providerId, course, answers);
    }

    public async Task<ProfileView> PayDemo(
        Guid providerId, Guid attempt, DemoPaymentRequest request, CancellationToken cancellationToken)
    {
        if (options.ManualPayment || !options.DemoEnabled)
            throw new ApiError(403, "demo_disabled");
        if (!request.ConfirmSimulation)
            throw new ApiError(400, "confirm_simulation");
        await writes.PayDemo(providerId, attempt);
        return await profiles.Read(providerId, cancellationToken);
    }

    private async Task<Course> GetCourse(Guid providerId, string badge, CancellationToken cancellationToken)
    {
        var profile = await profiles.Read(providerId, cancellationToken);
        return await catalog.Get(badge, profile.Service);
    }

    private async Task<(Course Course, CourseQuiz Quiz)> GetQuiz(
        Guid providerId, string badge, string quizId, string? revision, CancellationToken cancellationToken)
    {
        var course = await GetCourse(providerId, badge, cancellationToken);
        LearningRules.RequireRevision(course, revision);
        if (course.SchemaVersion == Course.AiSchema) throw new ApiError(409, "ai_quiz_required");
        var quiz = course.Quizzes?.FirstOrDefault(group => group.Id == quizId);
        return (course, quiz ?? throw new ApiError(404, "not_found"));
    }

    private static int[] RequireAnswers(int[]? answers, int count)
    {
        if (answers is null || answers.Length != count || answers.Any(answer => answer is < 0 or > 3))
            throw new ApiError(400, "answer_all");
        return answers;
    }
}
