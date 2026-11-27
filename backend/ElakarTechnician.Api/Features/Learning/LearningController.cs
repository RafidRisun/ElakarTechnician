using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Application.Providers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
[EnableRateLimiting("api")]
public sealed class LearningController(
    LearningWorkflows learning, GetPublishedCourse course, ILearningAttemptReader attempts) : ControllerBase
{
    private Guid Owner => SessionService.Current(HttpContext);

    [HttpGet("me/pending-badges")]
    public Task<List<LearningAttempt>> GetPendingBadges(CancellationToken cancellationToken) =>
        attempts.GetPendingBadges(Owner, cancellationToken);

    [HttpGet("courses/{badge}")]
    public Task<PublicCourse> GetCourse(string badge, CancellationToken cancellationToken) =>
        course.Execute(Owner, badge, cancellationToken);

    [HttpPost("courses/{badge}/lessons/{index:int}")]
    public Task<LessonProgressResponse> CompleteLesson(
        string badge, int index, [FromQuery] string? revision, CancellationToken cancellationToken) =>
        learning.CompleteLesson(Owner, badge, index, revision, cancellationToken);

    [HttpPost("courses/{badge}/quizzes/{quizId}/draw")]
    public Task<PublicQuizDraw> StartQuizDraw(
        string badge, string quizId, [FromQuery] string? revision, CancellationToken cancellationToken) =>
        learning.StartQuizDraw(Owner, badge, quizId, revision, cancellationToken);

    [HttpPost("courses/{badge}/quizzes/{quizId}")]
    public Task<LearningAttempt> SubmitQuizGroup(
        string badge, string quizId, AnswersRequest request, CancellationToken cancellationToken) =>
        learning.SubmitQuizGroup(Owner, badge, quizId, request, cancellationToken);

    [HttpPost("courses/{badge}/quiz")]
    public Task<LearningAttempt> SubmitLegacyQuiz(string badge, AnswersRequest request, CancellationToken cancellationToken) =>
        learning.SubmitLegacyQuiz(Owner, badge, request, cancellationToken);

    [HttpGet("attempts/{attempt:guid}")]
    public Task<LearningAttempt> GetAttempt(Guid attempt, CancellationToken cancellationToken) =>
        attempts.GetAttempt(Owner, attempt, cancellationToken);

    [HttpPost("attempts/{attempt:guid}/pay-demo")]
    public Task<ProfileView> PayDemo(Guid attempt, DemoPaymentRequest request, CancellationToken cancellationToken) =>
        learning.PayDemo(Owner, attempt, request, cancellationToken);
}
