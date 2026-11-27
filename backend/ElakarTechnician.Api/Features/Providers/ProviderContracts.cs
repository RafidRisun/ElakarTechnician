using System.Text.Json.Serialization;
namespace ElakarTechnician.Api;

// HTTP shapes separate editable account fields, the owner's complete profile,
// and the deliberately smaller public search projection.
public sealed record ProfileUpdate(string Name, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender, string? DateOfBirth);
public sealed record PhotoRequest(string Base64);
// Only authenticated owner routes return exact coordinates and private
// addresses, gender and date of birth. Nullable details support older accounts.
public sealed record ProviderProfile(Guid Id, string Name, string Phone, string Service, string Area, double Latitude, double Longitude, string? PhotoUrl, bool DemoVerified, string[] Badges,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender, string? DateOfBirth, bool PhoneVerified, string VerificationMode);
// Public allowlist: adding an owner-profile property must not automatically
// expose it here. Area is an approximate public label, not a full private address.
public sealed record PublicProvider(Guid Id, string Name, string Service, string Phone, string Area, string? PhotoUrl, string[] Badges);

public sealed record ProviderSearchResponse(IEnumerable<PublicProvider> Items, bool HasMore, int Page, int RadiusMeters);
