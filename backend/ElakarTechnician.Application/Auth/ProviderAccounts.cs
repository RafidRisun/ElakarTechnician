using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Providers;

namespace ElakarTechnician.Application.Auth;

public sealed record ProviderIdentityMode(bool RequiresSms);

public sealed record SignupInput(
    string? Name, string? Phone, string Password, string? Service, string? Area,
    double Latitude, double Longitude, string? PresentAddress, string? PermanentAddress,
    string? WorkshopAddress, string? Gender, string? DateOfBirth, Guid? ChallengeId, string? Code)
{
    public override string ToString() => nameof(SignupInput);
}

public sealed record NewProvider(
    string Name, string Phone, string Password, string Service, string Area, double Latitude, double Longitude,
    string PresentAddress, string PermanentAddress, string? WorkshopAddress, string Gender, string DateOfBirth)
{
    public override string ToString() => nameof(NewProvider);
}

public sealed record PhoneProof(Guid? ChallengeId, string? Code)
{
    public override string ToString() => nameof(PhoneProof);
}

public sealed record ProviderSessionGrant(Guid ProviderId, string Token)
{
    public override string ToString() => nameof(ProviderSessionGrant);
}

public sealed record AuthenticatedProvider(string Token, ProfileView Profile)
{
    public override string ToString() => nameof(AuthenticatedProvider);
}

public interface IProviderCredentials
{
    Task<ProviderSessionGrant> Register(NewProvider provider, PhoneProof? proof);
    Task<ProviderSessionGrant> Login(string phone, string password);
    Task ResetPassword(string phone, string newPassword, PhoneProof proof);
}

public interface IDemoProviderVerification
{
    Task SetDemoVerified(Guid providerId);
}

public sealed class ProviderAccounts(
    IProviderCredentials credentials, IProfileReader profiles, ProviderIdentityMode mode, IDemoProviderVerification demo)
{
    public async Task<AuthenticatedProvider> Register(SignupInput input)
    {
        var phone = Rules.Phone(input.Phone);
        Rules.Password(input.Password);
        Rules.Coordinates(input.Latitude, input.Longitude);
        var name = Rules.Text(input.Name, 100, "invalid_name");
        var area = Rules.Text(input.Area, 160, "invalid_area");
        var details = Rules.ProviderDetails(input.PresentAddress, input.PermanentAddress, input.WorkshopAddress, input.Gender, input.DateOfBirth);
        if (input.Service is null || !Rules.Services.Contains(input.Service)) throw new ApiError(400, "invalid_service");

        var provider = new NewProvider(name, phone, input.Password, input.Service, area, input.Latitude, input.Longitude,
            details.PresentAddress, details.PermanentAddress, details.WorkshopAddress, details.Gender, details.DateOfBirth);
        var proof = mode.RequiresSms ? new PhoneProof(input.ChallengeId, input.Code) : null;
        var session = await credentials.Register(provider, proof);
        return await GetAuthenticatedProvider(session);
    }

    public async Task<AuthenticatedProvider> Login(string? rawPhone, string? password)
    {
        var phone = Rules.Phone(rawPhone);
        if (password is null || password.Length > 128) throw new ApiError(401, "invalid_credentials");
        return await GetAuthenticatedProvider(await credentials.Login(phone, password));
    }

    public Task ResetPassword(string? rawPhone, string? newPassword, PhoneProof proof)
    {
        var phone = Rules.Phone(rawPhone);
        Rules.Password(newPassword);
        return credentials.ResetPassword(phone, newPassword!, proof);
    }

    public async Task<ProfileView> VerifyDemo(Guid providerId, bool confirmed)
    {
        if (mode.RequiresSms) throw new ApiError(403, "demo_disabled");
        if (!confirmed) throw new ApiError(400, "confirm_simulation");
        await demo.SetDemoVerified(providerId);
        return await profiles.Read(providerId, CancellationToken.None);
    }

    private async Task<AuthenticatedProvider> GetAuthenticatedProvider(ProviderSessionGrant session) =>
        new(session.Token, await profiles.Read(session.ProviderId, CancellationToken.None));
}
