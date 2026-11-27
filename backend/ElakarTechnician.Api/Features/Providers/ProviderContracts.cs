using System.Text.Json.Serialization;
namespace ElakarTechnician.Api;

// HTTP input for provider profile updates.
public sealed record ProfileUpdate(string Name, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude,
    string? PresentAddress, string? PermanentAddress, string? WorkshopAddress, string? Gender, string? DateOfBirth);
public sealed record PhotoRequest(string Base64);
