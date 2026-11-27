using ElakarTechnician.Domain.Providers;

namespace ElakarTechnician.Application.Providers;

public sealed class UpdateProfile(IProfileUpdateWriter writer, TimeProvider clock)
{
    public Task<ProfileView> Execute(Guid providerId, ProfileInput input, CancellationToken cancellationToken)
    {
        ValidatedProfileUpdate update;
        try
        {
            ProviderRules.Coordinates(input.Latitude, input.Longitude);
            var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
            var details = ProviderRules.PrivateDetails(input.PresentAddress, input.PermanentAddress,
                input.WorkshopAddress, input.Gender, input.DateOfBirth, today);
            var name = ProviderRules.Text(input.Name, 100, "invalid_name");
            var area = ProviderRules.Text(input.Area, 160, "invalid_area");
            update = new(name, area, input.Latitude, input.Longitude, details);
        }
        catch (ProviderValidationException error)
        {
            throw new InvalidProfileInput(error.Code);
        }

        return writer.Save(providerId, update, cancellationToken);
    }
}
