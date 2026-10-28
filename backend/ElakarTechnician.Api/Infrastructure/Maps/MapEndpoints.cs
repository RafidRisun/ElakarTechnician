namespace ElakarTechnician.Api;

// HTTP adapters for two distinct external place services. Passing the request
// cancellation token lets abandoned client searches stop queued or in-flight work.
public static class MapEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/geocode", (string? q, double? latitude, double? longitude, string? language, Geocoder geocoder, CancellationToken cancellationToken) =>
            geocoder.Lookup(q, latitude, longitude, language, cancellationToken));
        api.MapGet("/places/suggest", (string? q, string? language, PlaceSuggestions suggestions, CancellationToken cancellationToken) =>
            suggestions.Lookup(q, language, cancellationToken));
    }
}
