using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
namespace ElakarTechnician.Infrastructure.Courses;

// Loads and strictly checks the bootstrap JSON archive. Normal running learner
// requests use DatabaseCourseCatalog after the one-time import has completed.
public sealed partial class CourseCatalog : ICourseCatalog
{
    public Course[] Courses { get; }
    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex StableId();
    [GeneratedRegex(@"^/course-assets/[a-zA-Z0-9][a-zA-Z0-9_-]*\.png$")]
    private static partial Regex ImagePath();
    private static bool Text(string? value) => !string.IsNullOrWhiteSpace(value);
    private static bool Strings(string[]? values) => values is { Length: > 0 } && values.All(Text);
    private static bool ValidQuestion(Question? q) => q is not null && Text(q.QuestionText) && Text(q.QuestionBn) &&
        q.Options is { Length: 4 } && q.OptionsBn is { Length: 4 } && q.Options.All(Text) && q.OptionsBn.All(Text) && q.Answer is >= 0 and <= 3;
    // Rich lesson blocks allow a small set of shapes with paired language fields.
    // Images must use local course-assets PNG paths rather than arbitrary remote URLs.
    private static bool Block(JsonElement b)
    {
        if (b.ValueKind != JsonValueKind.Object) return false;
        string? S(string key) => b.TryGetProperty(key, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;
        JsonElement[]? A(string key) => b.TryGetProperty(key, out var p) && p.ValueKind == JsonValueKind.Array ? p.EnumerateArray().ToArray() : null;
        bool Words(JsonElement[]? a) => a is { Length: > 0 } && a.All(x => x.ValueKind == JsonValueKind.String && Text(x.GetString()));
        bool Pair(string key, string bn)
        {
            var a = A(key);
            var t = A(bn);
            return Words(a) && Words(t) && a!.Length == t!.Length;
        }
        switch (S("type"))
        {
            case "heading":
                return Text(S("text")) && Text(S("textBn")) && (!b.TryGetProperty("level", out var level) || level.TryGetInt32(out var n) && n is 2 or 3);
            case "paragraph": return Text(S("text")) && Text(S("textBn"));
            case "list": return Pair("items", "itemsBn");
            case "table":
                var headers = A("headers");
                var rows = A("rows");
                var rowsBn = A("rowsBn");
                return Pair("headers", "headersBn") && rows is { Length: > 0 } && rowsBn is not null && rows.Length == rowsBn.Length &&
                    rows.Concat(rowsBn).All(row => row.ValueKind == JsonValueKind.Array && row.GetArrayLength() == headers!.Length && Words(row.EnumerateArray().ToArray()));
            case "image":
                return ImagePath().IsMatch(S("src") ?? "") && Text(S("alt")) && Text(S("altBn")) &&
                    b.TryGetProperty("width", out var w) && w.TryGetDouble(out var width) && double.IsFinite(width) && width > 0 &&
                    b.TryGetProperty("height", out var h) && h.TryGetDouble(out var height) && double.IsFinite(height) && height > 0;
            default: return false;
        }
    }
    // Fail before import if the archive is invalid. Legacy courses keep one final
    // quiz; schema 2 requires stable IDs and ordered quiz groups covering every lesson.
    public CourseCatalog(string path)
    {
        Courses = JsonSerializer.Deserialize<Course[]>(File.ReadAllText(path), new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? [];
        HashSet<string> keys = [];
        HashSet<string> ids = [];
        foreach (var c in Courses)
        {
            bool valid = c is not null && Rules.Badges.Contains(c.Badge) && (c.Service == "all" || Rules.Services.Contains(c.Service)) &&
                keys.Add(c.Badge + ":" + c.Service) && Text(c.Title) && Text(c.TitleBn) && c.Lessons is { Length: >= 1 and <= 50 };
            if (valid && c is not null)
            {
                if (c.SchemaVersion == 1)
                    valid = c.Questions is { Length: 10 } && c.Questions.All(ValidQuestion) && c.Lessons.All(l => l is not null && Text(l.Title) && Text(l.TitleBn) && Text(l.Body) && Text(l.BodyBn));
                else if (c.SchemaVersion == 2)
                {
                    var lessonIds = c.Lessons.Select(l => l?.Id).ToArray();
                    valid = StableId().IsMatch(c.Id ?? "") && ids.Add(c.Id!) && c.Lessons.All(l => l is not null && StableId().IsMatch(l.Id ?? "") && Text(l.Title) && Text(l.TitleBn) && l.Blocks is { Length: > 0 } && l.Blocks.All(Block)) &&
                        lessonIds.Distinct().Count() == lessonIds.Length && c.Quizzes is { Length: > 0 } && c.Quizzes.All(q => q is not null && StableId().IsMatch(q.Id ?? "") && Text(q.Title) && Text(q.TitleBn) && Strings(q.LessonIds) && q.HasPublishableQuestionCount() && q.Questions.All(ValidQuestion)) &&
                        // Flattened lesson IDs must exactly match lesson order. This enforces one
                        // contiguous coverage of all lessons, including explicitly combined groups.
                        c.Quizzes.Select(q => q.Id).Distinct().Count() == c.Quizzes.Length && c.Quizzes.SelectMany(q => q.LessonIds).SequenceEqual(lessonIds);
                }
                else valid = false;
            }
            if (!valid) throw new InvalidDataException("Invalid course content. See docs/course-content.md.");
        }
    }
    public Task<int> Count(CancellationToken token) => Task.FromResult(Courses.Length);
    // Prefer a service-specific course, then the shared all-services course.
    // An unavailable badge/service combination is reported as content_not_ready.
    public Task<Course> Get(string badge, string service)
    {
        Rules.Badge(badge);
        return Task.FromResult(Courses.FirstOrDefault(c => c.Badge == badge && c.Service == service)
            ?? Courses.FirstOrDefault(c => c.Badge == badge && c.Service == "all")
            ?? throw new ApiError(404, "content_not_ready"));
    }
}
