using ElakarTechnician.Application.Providers;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace ElakarTechnician.Infrastructure.Providers;

internal sealed class EfProfileWriter(ElakarDbContext db, IProfileReader reader) : IProfileUpdateWriter, IProfilePhotoWriter
{
    public async Task<ProfileView> Save(Guid providerId, ValidatedProfileUpdate update, CancellationToken cancellationToken)
    {
        var location = new Point(update.Longitude, update.Latitude) { SRID = 4326 };
        var details = update.Details;
        var affected = await db.Providers.Where(row => row.Id == providerId).ExecuteUpdateAsync(setters => setters
            .SetProperty(row => row.Name, update.Name)
            .SetProperty(row => row.Area, update.Area)
            .SetProperty(row => row.Location, location)
            .SetProperty(row => row.PresentAddress, details.PresentAddress)
            .SetProperty(row => row.PermanentAddress, details.PermanentAddress)
            .SetProperty(row => row.WorkshopAddress, details.WorkshopAddress)
            .SetProperty(row => row.Gender, details.Gender)
            .SetProperty(row => row.DateOfBirth, details.DateOfBirth), cancellationToken);
        if (affected == 0) throw new ProfileUnavailable();
        return await reader.Read(providerId, cancellationToken);
    }

    public async Task<ProfileView> SetPhoto(Guid providerId, string url, CancellationToken cancellationToken)
    {
        var affected = await db.Providers.Where(row => row.Id == providerId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(row => row.PhotoUrl, url), cancellationToken);
        if (affected == 0) throw new ProfileUnavailable();
        return await reader.Read(providerId, cancellationToken);
    }
}
