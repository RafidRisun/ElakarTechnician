using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
namespace ElakarTechnician.Api;

public sealed record RegisterRequest(string Name, string Phone, string Password, string Service, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude);
public sealed record LoginRequest(string Phone, string Password);
public sealed record ProfileUpdate(string Name, string Area, [property: JsonRequired] double Latitude, [property: JsonRequired] double Longitude);
public sealed record PhotoRequest(string Base64);
public sealed record AnswersRequest(int[] Answers);
public sealed record DemoPaymentRequest(bool ConfirmSimulation);
public sealed record ProviderProfile(Guid Id, string Name, string Phone, string Service, string Area, double Latitude, double Longitude, string? PhotoUrl, bool DemoVerified, string[] Badges);
public sealed record PublicProvider(Guid Id, string Name, string Service, string Phone, string Area, string? PhotoUrl, string[] Badges);
public sealed class ApiError(int status, string code) : Exception(code)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}
public static partial class Rules
{
    public static readonly string[] Services = ["Electrician", "Fridge Mechanic", "AC Mechanic", "TV Mechanic"];
    public static readonly string[] Badges = ["fundamental", "safety"];
    [GeneratedRegex(@"^(?:\+?88)?(01[3-9]\d{8})$")]
    private static partial Regex PhonePattern();
    public static string Phone(string? raw)
    {
        var match = PhonePattern().Match((raw ?? "").Trim().Replace(" ", "").Replace("-", ""));
        if (!match.Success) throw new ApiError(400, "invalid_phone");
        return match.Groups[1].Value;
    }
    public static void Coordinates(double lat, double lon)
    {
        if (!double.IsFinite(lat) || !double.IsFinite(lon) || lat is < -90 or > 90 || lon is < -180 or > 180)
            throw new ApiError(400, "invalid_location");
    }
    public static string Text(string? text, int max, string code)
    {
        var value = text?.Trim() ?? "";
        if (value.Length < 2 || value.Length > max) throw new ApiError(400, code);
        return value;
    }
    public static void Password(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length is < 10 or > 128)
            throw new ApiError(400, "invalid_password");
    }
    public static void Badge(string badge)
    {
        if (!Badges.Contains(badge)) throw new ApiError(404, "not_found");
    }
}
