using ElakarTechnician.Application.Providers;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace ElakarTechnician.Infrastructure.Providers;

internal sealed class EfNearbyProviderSearch(ElakarDbContext db, ProviderReadMode mode) : INearbyProviderSearch
{
    public Task<List<NearbyProvider>> Search(string service, double latitude, double longitude,
        int radiusMeters, int offset, int limit, CancellationToken cancellationToken)
    {
        var origin = new Point(longitude, latitude) { SRID = 4326 };
        var badges = ProviderBadges.Query(db, mode);
        return db.Providers.AsNoTracking()
            .Where(row => row.Service == service && (mode.UseSms ? row.PhoneVerifiedAt.HasValue : row.DemoVerified))
            .Where(row => row.Location.IsWithinDistance(origin, radiusMeters))
            .OrderByDescending(row => badges.Count(badge => badge.ProviderId == row.Id))
            .ThenBy(row => row.Location.Distance(origin))
            .ThenBy(row => row.Id)
            .Skip(offset)
            .Take(limit)
            .Select(row => new NearbyProvider(row.Id, row.Name, row.Service, row.Phone, row.Area, row.PhotoUrl,
                badges.Where(badge => badge.ProviderId == row.Id).OrderBy(badge => badge.Badge)
                    .Select(badge => badge.Badge).ToArray()))
            .ToListAsync(cancellationToken);
    }
}
