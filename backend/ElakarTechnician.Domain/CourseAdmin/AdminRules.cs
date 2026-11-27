using System.Text.RegularExpressions;

namespace ElakarTechnician.Domain.CourseAdmin;

public static partial class AdminRules
{
    [GeneratedRegex("^[a-z0-9][a-z0-9._-]{2,63}$")]
    private static partial Regex UsernamePattern();

    public static string NormalizeUsername(string? value) => (value ?? "").Trim().ToLowerInvariant();

    public static bool IsValidUsername(string value) => UsernamePattern().IsMatch(value);
}
