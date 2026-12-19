using Microsoft.AspNetCore.Mvc;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/safety-pilot")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SafetyPilotController : ControllerBase
{
    [HttpGet]
    [HttpPost]
    [HttpPost("{id:guid}/answers")]
    public IActionResult Retired()
    {
        SessionService.Current(HttpContext);
        return StatusCode(410, new { code = "content_not_ready" });
    }
}
