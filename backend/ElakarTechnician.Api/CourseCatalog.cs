using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
namespace ElakarTechnician.Api;

public sealed record Lesson(string Title, string TitleBn, string Body, string BodyBn);
public sealed record Question(string QuestionText, string QuestionBn, string[] Options, string[] OptionsBn, [property: System.Text.Json.Serialization.JsonRequired] int Answer);
public sealed record Course(string Badge, string Service, string Title, string TitleBn, Lesson[] Lessons, Question[] Questions)
{
    [System.Text.Json.Serialization.JsonIgnore]
    public string Key => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(this))));
}
public sealed class CourseCatalog
{
    public Course[] Courses { get; }
    public CourseCatalog(string path)
    {
        Courses = JsonSerializer.Deserialize<Course[]>(File.ReadAllText(path), new JsonSerializerOptions { PropertyNameCaseInsensitive=true }) ?? [];
        HashSet<string> keys=[];
        foreach(var c in Courses)
        {
            if(c is null) throw new InvalidDataException("Course entries cannot be null.");
            bool Invalid(string? value) => string.IsNullOrWhiteSpace(value);
            if (!Rules.Badges.Contains(c.Badge) || (c.Service!="all" && !Rules.Services.Contains(c.Service)) ||
                !keys.Add(c.Badge+":"+c.Service) || Invalid(c.Title) || Invalid(c.TitleBn) ||
                c.Lessons is null || c.Lessons.Length is <1 or >50 || c.Questions is null || c.Questions.Length!=10 ||
                c.Lessons.Any(l=>l is null || Invalid(l.Title)||Invalid(l.TitleBn)||Invalid(l.Body)||Invalid(l.BodyBn)) ||
                c.Questions.Any(q=>q is null || Invalid(q.QuestionText)||Invalid(q.QuestionBn) ||
                    q.Options is null || q.OptionsBn is null || q.Options.Length!=4 || q.OptionsBn.Length!=4 ||
                    q.Options.Any(Invalid) || q.OptionsBn.Any(Invalid) || q.Answer is <0 or >3))
                throw new InvalidDataException("Invalid course content. See docs/course-content.md.");
        }
    }
    public Course Get(string badge,string service)
    {
        Rules.Badge(badge);
        return Courses.FirstOrDefault(c=>c.Badge==badge && c.Service==service)
            ?? Courses.FirstOrDefault(c=>c.Badge==badge && c.Service=="all")
            ?? throw new ApiError(404,"content_not_ready");
    }
}
