using System.Globalization;

namespace ElakarTechnician.Domain.Providers;

public static class ProviderRules
{
    public static IReadOnlyList<string> Services { get; } =
        Array.AsReadOnly<string>(["Electrician", "Fridge Mechanic", "AC Mechanic", "TV Mechanic"]);

    public static void Coordinates(double latitude, double longitude)
    {
        if (!double.IsFinite(latitude) || !double.IsFinite(longitude)
            || latitude is < -90 or > 90 || longitude is < -180 or > 180)
            throw new ProviderValidationException("invalid_location");
    }

    public static string Text(string? text, int maxLength, string errorCode)
    {
        var trimmed = text?.Trim() ?? "";
        if (trimmed.Length < 2 || trimmed.Length > maxLength)
            throw new ProviderValidationException(errorCode);
        return trimmed;
    }

    public static PrivateProviderDetails PrivateDetails(
        string? presentAddress, string? permanentAddress, string? workshopAddress,
        string? gender, string? dateOfBirth, DateOnly today)
    {
        var present = Text(presentAddress, 500, "invalid_present_address");
        var permanent = Text(permanentAddress, 500, "invalid_permanent_address");
        var workshop = string.IsNullOrWhiteSpace(workshopAddress)
            ? null
            : Text(workshopAddress, 500, "invalid_workshop_address");
        if (gender is not ("male" or "female" or "other"))
            throw new ProviderValidationException("invalid_gender");
        if (!DateOnly.TryParseExact(dateOfBirth, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var birthDate)
            || birthDate > today)
            throw new ProviderValidationException("invalid_date_of_birth");
        return new(present, permanent, workshop, gender, birthDate);
    }
}

public sealed record PrivateProviderDetails(
    string PresentAddress, string PermanentAddress, string? WorkshopAddress, string Gender, DateOnly DateOfBirth);

public sealed class ProviderValidationException(string code) : Exception(code)
{
    public string Code { get; } = code;
}
