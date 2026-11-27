using ElakarTechnician.Domain.Providers;

namespace ElakarTechnician.Application.Providers;

public sealed record NearbyProvider(
    Guid Id, string Name, string Service, string Phone, string Area, string? PhotoUrl, string[] Badges);

public sealed record NearbyProvidersPage(
    IEnumerable<NearbyProvider> Items, bool HasMore, int Page, int RadiusMeters);

public interface INearbyProviderSearch
{
    Task<List<NearbyProvider>> Search(string service, double latitude, double longitude,
        int radiusMeters, int offset, int limit, CancellationToken cancellationToken);
}

public sealed class FindNearbyProviders(INearbyProviderSearch search)
{
    private const int RadiusMeters = 500;
    private const int PageSize = 20;

    public async Task<NearbyProvidersPage> Execute(string? service, double latitude, double longitude,
        int? page, CancellationToken cancellationToken)
    {
        try { ProviderRules.Coordinates(latitude, longitude); }
        catch (ProviderValidationException error) { throw new InvalidProfileInput(error.Code); }
        if (service is null || !ProviderRules.Services.Contains(service))
            throw new InvalidProfileInput("invalid_service");
        if (page is < 0 or > 100) throw new InvalidProfileInput("invalid_request");

        var pageNumber = page ?? 0;
        var results = await search.Search(service, latitude, longitude, RadiusMeters,
            pageNumber * PageSize, PageSize + 1, cancellationToken);
        return new(results.Take(PageSize), results.Count > PageSize, pageNumber, RadiusMeters);
    }
}
