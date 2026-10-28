using System.Text.Json.Serialization;
namespace ElakarTechnician.Api;

// Provider account request/response shapes. Required coordinate properties
// prevent a missing JSON value from silently becoming latitude or longitude zero.
public sealed record RegisterRequest(string Name, string Phone, string Password, string Service, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender, string? DateOfBirth);
public sealed record LoginRequest(string Phone, string Password);

// Native clients receive a token to store securely; browser clients receive
// a null token because the actual session is carried by an HttpOnly cookie.
public sealed record ProviderSessionResponse(string? Token, ProviderProfile Profile);
