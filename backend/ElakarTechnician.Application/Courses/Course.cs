using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
namespace ElakarTechnician.Application.Courses;

// Backend course document types contain both languages and private answer
// keys. Learner endpoints project these into separate answer-free response records.
public sealed record Lesson(string Title, string TitleBn, string? Body, string? BodyBn, string? Id, JsonElement[]? Blocks);
public sealed record Question(string QuestionText, string QuestionBn, string[] Options, string[] OptionsBn, [property: JsonRequired] int Answer);
public sealed record CourseQuiz(string Id, string Title, string TitleBn, string[] LessonIds, Question[] Questions,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? AttemptSize = null)
{
    // Omitting a null AttemptSize above preserves the revision hash of existing publications.
    [JsonIgnore] public int QuestionCount => AttemptSize ?? Questions.Length;
    public bool HasPublishableQuestionCount() => AttemptSize is int size
        ? size > 0 && Questions is not null && size <= Questions.Length
        : Questions is { Length: 5 or 10 };
}
public sealed record Course(string Badge, string Service, string Title, string TitleBn, Lesson[] Lessons, Question[]? Questions, int SchemaVersion = 1, string? Id = null, CourseQuiz[]? Quizzes = null)
{
    public const int AiSchema = 3;

    // Key is a content revision, not the stable course ID. Progress is scoped by
    // this SHA-256 hash. Legacy serialization deliberately includes only its original
    // fields; schema 2 hashes the full course. Property order/serialization therefore
    // matters when maintaining these records, and Key itself must stay out of JSON.
    [JsonIgnore]
    public string Key => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(SchemaVersion == 1
        ? JsonSerializer.Serialize(new { Badge, Service, Title, TitleBn, Lessons = Lessons.Select(l => new { l.Title, l.TitleBn, l.Body, l.BodyBn }), Questions })
        : JsonSerializer.Serialize(this))));
}
