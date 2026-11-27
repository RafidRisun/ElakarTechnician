using ElakarTechnician.Application.Maps;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
[EnableRateLimiting("api")]
public sealed class MapsController(IGeocoder geocoder, IPlaceSuggestions suggestions) : ControllerBase
{
    [HttpGet("geocode")]
    public Task<GeocodePlace[]> Geocode(string? q, double? latitude, double? longitude, string? language,
        CancellationToken cancellationToken) => geocoder.Lookup(q, latitude, longitude, language, cancellationToken);

    [HttpGet("places/suggest")]
    public Task<GeocodePlace[]> Suggest(string? q, string? language, CancellationToken cancellationToken) =>
        suggestions.Lookup(q, language, cancellationToken);
}
