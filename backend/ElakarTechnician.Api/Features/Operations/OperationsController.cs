using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
public sealed class OperationsController(ICourseCatalog catalog, ApiConfigResponse clientConfiguration) : ControllerBase
{
    [HttpGet("health")]
    public async Task<HealthResponse> Health() =>
        new("ok", clientConfiguration.Demo, (await catalog.All()).Length);

    [HttpGet("config")]
    [EnableRateLimiting("api")]
    public ApiConfigResponse ClientConfiguration() => clientConfiguration;
}
