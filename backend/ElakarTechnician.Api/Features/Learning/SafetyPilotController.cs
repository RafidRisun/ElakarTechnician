using ElakarTechnician.Application.Learning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/safety-pilot")]
[EnableRateLimiting("api")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SafetyPilotController(SafetyPilot pilot) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Read(CancellationToken ct) =>
        new JsonResult(await pilot.Read(SessionService.Current(HttpContext), ct));

    [HttpPost]
    public Task<SafetyPilotView> Start(SafetyPilotStart request, CancellationToken ct) =>
        pilot.Start(SessionService.Current(HttpContext), request.PreviousId, ct);

    [HttpPost("{id:guid}/answers")]
    public Task<SafetyPilotView> Answer(Guid id, SafetyPilotAnswer request, CancellationToken ct) =>
        pilot.Answer(SessionService.Current(HttpContext), id, request.Turn, request.Answer, ct);
}

public sealed record SafetyPilotStart(Guid? PreviousId);
public sealed record SafetyPilotAnswer(int Turn, string? Answer);
