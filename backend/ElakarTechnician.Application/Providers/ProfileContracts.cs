using ElakarTechnician.Domain.Providers;

namespace ElakarTechnician.Application.Providers;

public sealed record ProfileInput(
    string? Name, string? Area, double Latitude, double Longitude,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress,
    string? Gender, string? DateOfBirth);

public sealed record ValidatedProfileUpdate(
    string Name, string Area, double Latitude, double Longitude, PrivateProviderDetails Details);

public sealed record ProfileView(
    Guid Id, string Name, string Phone, string Service, string Area,
    double Latitude, double Longitude, string? PhotoUrl, bool DemoVerified, string[] Badges,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender,
    string? DateOfBirth, bool PhoneVerified, string VerificationMode);

public interface IProfileReader
{
    Task<ProfileView> Read(Guid providerId, CancellationToken cancellationToken);
}

public interface IProfileUpdateWriter
{
    Task<ProfileView> Save(Guid providerId, ValidatedProfileUpdate update, CancellationToken cancellationToken);
}

public interface IProfilePhotoFiles
{
    Task<string> Save(Guid providerId, string? base64, CancellationToken cancellationToken);
}

public interface IProfilePhotoWriter
{
    Task<ProfileView> SetPhoto(Guid providerId, string url, CancellationToken cancellationToken);
}

public sealed class InvalidProfileInput(string code) : Exception(code)
{
    public string Code { get; } = code;
}

public sealed class ProfileUnavailable : Exception;
