using ElakarTechnician.Application.Providers;
using System.Text.Json.Serialization;
namespace ElakarTechnician.Api;

// Provider account request/response shapes. Required coordinate properties
// prevent a missing JSON value from silently becoming latitude or longitude zero.
public sealed record RegisterRequest(string Name, string Phone, string Password, string Service, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender, string? DateOfBirth, Guid? ChallengeId = null, string? Code = null)
{
    public override string ToString() => nameof(RegisterRequest);
}
public sealed record LoginRequest(string Phone, string Password)
{
    public override string ToString() => nameof(LoginRequest);
}
public sealed record SendPhoneCodeRequest(string? Phone);
public sealed record ResetPasswordRequest(string? Phone, Guid? ChallengeId, string? Code, string? NewPassword)
{
    public override string ToString() => nameof(ResetPasswordRequest);
}
public sealed record ConfirmPhoneRequest(Guid? ChallengeId, string? Code)
{
    public override string ToString() => nameof(ConfirmPhoneRequest);
}

// Native clients receive a token to store securely; browser clients receive
// a null token because the actual session is carried by an HttpOnly cookie.
public sealed record ProviderSessionResponse(string? Token, ProfileView Profile)
{
    public override string ToString() => nameof(ProviderSessionResponse);
}
