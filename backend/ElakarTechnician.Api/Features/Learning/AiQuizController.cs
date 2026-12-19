using ElakarTechnician.Application.Learning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[EnableRateLimiting("api")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/courses/{badge}/quizzes/{quiz}/conversation")]
public sealed class AiQuizController(IAiQuizzes quizzes) : ControllerBase
{
    private Guid Owner => SessionService.Current(HttpContext);

    [HttpGet]
    public async Task<IActionResult> Read(string badge, string quiz, [FromQuery] string revision, CancellationToken token)
    {
        var session = await quizzes.Read(Owner, badge, quiz, revision, token);
        return Ok(new { session });
    }

    [HttpPost]
    public Task<AiQuizView> Start(string badge, string quiz, AiQuizRequest request, CancellationToken token) =>
        quizzes.Start(Owner, badge, quiz, request, token);

    [HttpPost("{session:guid}/reply")]
    public Task<AiQuizView> Answer(string badge, string quiz, Guid session, AiReplyRequest request, CancellationToken token) =>
        quizzes.Answer(Owner, badge, quiz, session, request, token);

    [HttpPost("{session:guid}/resume")]
    public Task<AiQuizView> Resume(string badge, string quiz, Guid session, AiQuizRequest request, CancellationToken token) =>
        quizzes.Resume(Owner, badge, quiz, session, request.Revision, token);
}
