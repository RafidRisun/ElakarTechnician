using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
public sealed class OperationsController(ICourseCatalog catalog, ApiConfigResponse clientConfiguration) : ControllerBase
{
    [HttpGet("health")]
    public async Task<HealthResponse> Health(CancellationToken token) =>
        new("ok", clientConfiguration.Demo, await catalog.Count(token));

    [HttpGet("config")]
    [EnableRateLimiting("api")]
    public ApiConfigResponse ClientConfiguration() => clientConfiguration;
}
