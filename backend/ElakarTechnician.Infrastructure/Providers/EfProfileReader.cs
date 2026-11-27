using System.Globalization;
using ElakarTechnician.Application.Providers;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.Providers;

internal sealed class EfProfileReader(ElakarDbContext db, ProviderReadMode mode) : IProfileReader
{
    public async Task<ProfileView> Read(Guid providerId, CancellationToken cancellationToken)
    {
        var badges = ProviderBadges.Query(db, mode);
        var profile = await db.Providers.AsNoTracking()
            .Where(row => row.Id == providerId)
            .Select(row => new
            {
                row.Id, row.Name, row.Phone, row.Service, row.Area, row.Location,
                row.PhotoUrl, row.DemoVerified,
                Badges = badges.Where(badge => badge.ProviderId == row.Id).OrderBy(badge => badge.Badge)
                    .Select(badge => badge.Badge).ToArray(),
                row.PresentAddress, row.PermanentAddress, row.WorkshopAddress, row.Gender,
                row.DateOfBirth, PhoneVerified = row.PhoneVerifiedAt.HasValue
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (profile is null) throw new ProfileUnavailable();
        return new ProfileView(
            profile.Id, profile.Name, profile.Phone, profile.Service, profile.Area,
            profile.Location.Y, profile.Location.X, profile.PhotoUrl, profile.DemoVerified, profile.Badges,
            profile.PresentAddress, profile.PermanentAddress, profile.WorkshopAddress, profile.Gender,
            profile.DateOfBirth?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            profile.PhoneVerified, mode.UseSms ? "sms" : "demo");
    }
}

internal static class ProviderBadges
{
    internal sealed class BadgeName
    {
        public Guid ProviderId { get; init; }
        public required string Badge { get; init; }
    }

    internal static IQueryable<BadgeName> Query(ElakarDbContext db, ProviderReadMode mode) =>
        mode.UseManualBadges
            ? db.ManualBadges.Where(row => row.Enabled)
                .Select(row => new BadgeName { ProviderId = row.ProviderId, Badge = row.Badge })
            : db.EarnedBadges.Select(row => new BadgeName { ProviderId = row.ProviderId, Badge = row.Badge });
}
