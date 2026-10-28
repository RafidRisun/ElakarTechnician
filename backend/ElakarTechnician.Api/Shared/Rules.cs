using System.Text.RegularExpressions;
using System.Globalization;
namespace ElakarTechnician.Api;

// Server-side validation shared by account and feature workflows. These
// canonical service/badge keys also match stored data; display labels may differ.
public static partial class Rules
{
    public static readonly string[] Services = ["Electrician", "Fridge Mechanic", "AC Mechanic", "TV Mechanic"];
    public static readonly string[] Badges = ["fundamental", "safety"];
    [GeneratedRegex(@"^(?:\+?88)?(01[3-9]\d{8})$")]
    private static partial Regex PhonePattern();
    // Accept Bangladesh mobile numbers with an optional country prefix and common
    // spacing, then store/compare one local 01... form to avoid duplicate spellings.
    public static string Phone(string? raw)
    {
        var match = PhonePattern().Match((raw ?? "").Trim().Replace(" ", "").Replace("-", ""));
        if (!match.Success) throw new ApiError(400, "invalid_phone");
        return match.Groups[1].Value;
    }
    // Reject NaN/infinity as well as out-of-range values before using coordinates
    // in PostGIS or sending them to an external place service.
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
    // Full addresses, gender and birth date belong to the owner's private profile.
    // Use a calendar date through today, with optional workshop and no age rule.
    public static PrivateProviderDetails ProviderDetails(string? presentAddress, string? permanentAddress, string? workshopAddress, string? gender, string? dateOfBirth)
    {
        var present = Text(presentAddress, 500, "invalid_present_address");
        var permanent = Text(permanentAddress, 500, "invalid_permanent_address");
        var workshop = string.IsNullOrWhiteSpace(workshopAddress) ? null : Text(workshopAddress, 500, "invalid_workshop_address");
        if (gender is not ("male" or "female" or "other")) throw new ApiError(400, "invalid_gender");
        if (!DateOnly.TryParseExact(dateOfBirth, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var birthDate)
            || birthDate > DateOnly.FromDateTime(DateTime.UtcNow))
            throw new ApiError(400, "invalid_date_of_birth");
        // Canonical text with a SQL date cast avoids Npgsql's MinValue-to-infinity conversion.
        return new(present, permanent, workshop, gender, birthDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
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
