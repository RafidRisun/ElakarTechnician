namespace ElakarTechnician.Application.Maps;

public sealed record GeocodePlace(string Name, double Latitude, double Longitude);

public interface IGeocoder
{
    Task<GeocodePlace[]> Lookup(string? q, double? latitude, double? longitude, string? language, CancellationToken cancellationToken);
}

public interface IPlaceSuggestions
{
    Task<GeocodePlace[]> Lookup(string? q, string? language, CancellationToken cancellationToken);
}
