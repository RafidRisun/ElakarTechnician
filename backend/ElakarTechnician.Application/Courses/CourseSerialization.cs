using System.Text.Json;
namespace ElakarTechnician.Application.Courses;

// Shared publication deserialization, durable import identity and fallback IDs
// for legacy courses. These conventions connect archive import and database reads.
public static class CourseSerialization
{
    public static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };
    public const string ImportName = "initial-catalog-v1";
    // Read the stored publication as serialized Course data rather than rebuilding
    // it from editable rows; this preserves the content used to derive its revision.
    public static Course Deserialize(string text) => JsonSerializer.Deserialize<Course>(text, JsonOptions)
        ?? throw new InvalidDataException("Stored course publication is missing.");
    public static string CatalogId(Course c) => c.Id ?? $"legacy-{c.Badge}-{c.Service.ToLowerInvariant().Replace(' ', '-')}";

}
