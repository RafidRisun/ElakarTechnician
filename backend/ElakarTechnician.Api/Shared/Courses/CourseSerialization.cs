using System.Text.Json;
namespace ElakarTechnician.Api;

// Shared publication deserialization, durable import identity and fallback IDs
// for legacy courses. These conventions connect archive import and database reads.
internal static class CourseSerialization
{
    internal static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };
    public const string ImportName = "initial-catalog-v1";
    // Read the stored publication as serialized Course data rather than rebuilding
    // it from editable rows; this preserves the content used to derive its revision.
    internal static Course Deserialize(string text) => JsonSerializer.Deserialize<Course>(text, JsonOptions)
        ?? throw new InvalidDataException("Stored course publication is missing.");
    internal static string CatalogId(Course c) => c.Id ?? $"legacy-{c.Badge}-{c.Service.ToLowerInvariant().Replace(' ', '-')}";

}
