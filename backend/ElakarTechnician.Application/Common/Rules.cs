using System.Text.RegularExpressions;
using System.Globalization;
using ElakarTechnician.Domain.Providers;
namespace ElakarTechnician.Application.Common;

// Server-side validation shared by account and feature workflows. These
// canonical service/badge keys also match stored data; display labels may differ.
public static partial class Rules
{
    public static IReadOnlyList<string> Services => ProviderRules.Services;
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
    public static void Coordinates(double lat, double lon) => ProviderRules.Coordinates(lat, lon);
    public static string Text(string? text, int max, string code) => ProviderRules.Text(text, max, code);
    // Full addresses, gender and birth date belong to the owner's private profile.
    // Use a calendar date through today, with optional workshop and no age rule.
    public static NormalizedPrivateDetails ProviderDetails(string? presentAddress, string? permanentAddress, string? workshopAddress, string? gender, string? dateOfBirth)
    {
        var details = ProviderRules.PrivateDetails(presentAddress, permanentAddress, workshopAddress,
            gender, dateOfBirth, DateOnly.FromDateTime(DateTime.UtcNow));
        return new(details.PresentAddress, details.PermanentAddress, details.WorkshopAddress,
            details.Gender, details.DateOfBirth.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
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
