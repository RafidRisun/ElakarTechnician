using System.Text.Json;
using System.Text.RegularExpressions;

namespace ElakarTechnician.Application.Courses;

// Authoring validation returns field paths and English/Bengali explanations.
// Drafts may be unfinished; publication requires complete bilingual learning content.
public sealed record CourseIssue(string Path, string Message, string MessageBn);
public sealed class CourseValidationException(CourseIssue[] issues) : Exception("invalid_course")
{
    public CourseIssue[] Issues { get; } = issues;
}

public static partial class CourseValidation
{
    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex StableId();
    [GeneratedRegex(@"^/course-assets/[a-zA-Z0-9][a-zA-Z0-9_-]*\.png$")]
    private static partial Regex ImagePath();
    public static bool ValidId(string? id) => id is { Length: >= 1 and <= 100 } && StableId().IsMatch(id);
    public static bool HasCitation(JsonElement block) =>
        block.ValueKind == JsonValueKind.Object && block.TryGetProperty("sources", out var sources) &&
        sources.ValueKind == JsonValueKind.Array && sources.GetArrayLength() is > 0 and <= 30 &&
        sources.EnumerateArray().All(source => source.ValueKind == JsonValueKind.Object &&
            source.TryGetProperty("documentId", out var id) && id.ValueKind == JsonValueKind.String && Guid.TryParse(id.GetString(), out _) &&
            source.TryGetProperty("page", out var page) && page.ValueKind == JsonValueKind.Number &&
            page.TryGetInt32(out var number) && number > 0);

    // Workflow entry point: collect all issues before rejecting the write so the
    // editor can show multiple corrections while preserving the unsaved document.
    public static void Require(Course? course, bool publication, bool allowLegacy = false)
    {
        var issues = Validate(course, publication, allowLegacy);
        if (issues.Length > 0) throw new CourseValidationException(issues);
    }

    // Draft validation rejects unsafe shapes and references while allowing an
    // editor to save unfinished text, groups, questions and rich content.
    public static CourseIssue[] Validate(Course? c, bool publication, bool allowLegacy = false)
    {
        var conceptual = c?.SchemaVersion == Course.AiSchema;
        List<CourseIssue> issues = [];
        void Issue(string path, string en, string bn) => issues.Add(new(path, en, bn));
        void Text(string? value, string path, int max = 100000)
        {
            if (value is null || value.Length > max || publication && string.IsNullOrWhiteSpace(value))
                Issue(path, publication ? "Enter text in this field (within the length limit)." : "Use text within the length limit.", "এই ঘরে নির্ধারিত সীমার মধ্যে লেখা দিন।");
            else if (conceptual && ConceptualLearning.ContainsMath(value))
                Issue(path, "Use conceptual content without mathematics.", "গাণিতিক বিষয় বাদ দিয়ে মূল ধারণা লিখুন।");
        }
        void Id(string? id, string path)
        {
            if (!ValidId(id)) Issue(path, "Use a stable ID with lowercase letters, numbers and single hyphens (up to 100 characters).", "আইডিতে ছোট ইংরেজি অক্ষর, সংখ্যা ও একক হাইফেন ব্যবহার করুন (সর্বোচ্চ ১০০ অক্ষর)।");
        }
        void Question(Question? q, string path)
        {
            if (q is null)
            {
                Issue(path, "Add a question.", "একটি প্রশ্ন যোগ করুন।");
                return;
            }
            Text(q.QuestionText, path + ".questionText", 10000);
            Text(q.QuestionBn, path + ".questionBn", 10000);
            void Options(string[]? values, string name)
            {
                if (values is null || values.Length > 4 || publication && values.Length != 4)
                {
                    Issue(path + "." + name, "Provide four options in each language.", "প্রতি ভাষায় চারটি উত্তর দিন।");
                    return;
                }
                for (int i = 0; i < values.Length; i++) Text(values[i], $"{path}.{name}[{i}]", 10000);
            }
            Options(q.Options, "options");
            Options(q.OptionsBn, "optionsBn");
            if (q.Answer is < -1 or > 3 || publication && q.Answer < 0)
                Issue(path + ".answer", "Select one of the four correct answers.", "চারটি উত্তরের মধ্যে সঠিক উত্তর বাছুন।");
        }
        // Rich blocks are JSON because each type has different fields. Inspect kinds
        // before reading them and constrain paths, sizes and supported block types.
        void Block(JsonElement b, string path)
        {
            if (b.ValueKind != JsonValueKind.Object)
            {
                Issue(path, "Use a supported content block.", "সমর্থিত কনটেন্ট ব্লক ব্যবহার করুন।");
                return;
            }
            string? String(string key) => b.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
            void Word(string key)
            {
                if (!b.TryGetProperty(key, out var value))
                {
                    if (publication) Text(null, path + "." + key);
                    return;
                }
                Text(value.ValueKind == JsonValueKind.String ? value.GetString() : null, path + "." + key);
            }
            JsonElement[]? Array(string key)
            {
                if (!b.TryGetProperty(key, out var value))
                {
                    Issue(path + "." + key, "Provide this list; it may be empty while drafting.", "এই তালিকা দিন; খসড়ায় তালিকা খালি রাখা যাবে।");
                    return null;
                }
                if (value.ValueKind != JsonValueKind.Array || value.GetArrayLength() > 200)
                {
                    Issue(path + "." + key, "Use a list with at most 200 entries.", "সর্বোচ্চ ২০০টি আইটেমের তালিকা ব্যবহার করুন।");
                    return null;
                }
                var values = value.EnumerateArray().ToArray();
                if (publication && values.Length == 0) Issue(path + "." + key, "Add content to this list.", "এই তালিকায় কনটেন্ট যোগ করুন।");
                return values;
            }
            JsonElement[]? Words(string key)
            {
                var values = Array(key);
                if (values is not null) for (int i = 0; i < values.Length; i++)
                    Text(values[i].ValueKind == JsonValueKind.String ? values[i].GetString() : null, $"{path}.{key}[{i}]");
                return values;
            }
            void Pair(JsonElement[]? a, JsonElement[]? bn, string key)
            {
                if (publication && a is not null && bn is not null && a.Length != bn.Length)
                    Issue(path + "." + key, "Keep matching numbers of items in both languages.", "দুই ভাষায় সমান সংখ্যক আইটেম রাখুন।");
            }
            switch (String("type"))
            {
                case "heading":
                    Word("text");
                    Word("textBn");
                    if (b.TryGetProperty("level", out var level) && (level.ValueKind != JsonValueKind.Number || !level.TryGetInt32(out var n) || n is not (2 or 3)))
                        Issue(path + ".level", "Heading level must be 2 or 3.", "শিরোনামের স্তর ২ বা ৩ হতে হবে।");
                    break;
                case "paragraph":
                    Word("text");
                    Word("textBn");
                    break;
                case "list":
                    Pair(Words("items"), Words("itemsBn"), "items");
                    break;
                case "table":
                    var headers = Words("headers");
                    var headersBn = Words("headersBn");
                    Pair(headers, headersBn, "headers");
                    if (headers is { Length: > 20 } || headersBn is { Length: > 20 }) Issue(path + ".headers", "Use at most 20 columns.", "সর্বোচ্চ ২০টি কলাম ব্যবহার করুন।");
                    var rows = Array("rows");
                    var rowsBn = Array("rowsBn");
                    Pair(rows, rowsBn, "rows");
                    void Rows(JsonElement[]? values, string key, int? width)
                    {
                        if (values is null) return;
                        for (int i = 0; i < values.Length; i++)
                        {
                            var row = values[i];
                            if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() > 20 || publication && row.GetArrayLength() != width)
                            {
                                Issue($"{path}.{key}[{i}]", "Match each row to the table columns (up to 20).", "প্রতি সারি টেবিলের কলামের সঙ্গে মিলিয়ে দিন (সর্বোচ্চ ২০টি)।");
                                continue;
                            }
                            int j = 0;
                            foreach (var cell in row.EnumerateArray()) Text(cell.ValueKind == JsonValueKind.String ? cell.GetString() : null, $"{path}.{key}[{i}][{j++}]");
                        }
                    }
                    Rows(rows, "rows", headers?.Length);
                    Rows(rowsBn, "rowsBn", headers?.Length);
                    break;
                case "image":
                    if (conceptual && publication && (!b.TryGetProperty("conceptReviewed", out var reviewed) ||
                        reviewed.ValueKind != JsonValueKind.True))
                        Issue(path + ".conceptReviewed", "Review the image for formulas and calculations before publishing.",
                            "প্রকাশের আগে ছবিতে সূত্র বা হিসাব আছে কি না যাচাই করুন।");
                    var src = String("src");
                    if (src is not null && src.Length > 0 && !ImagePath().IsMatch(src) || publication && string.IsNullOrWhiteSpace(src))
                        Issue(path + ".src", "Upload a PNG image for this block.", "এই ব্লকের জন্য একটি পিএনজি ছবি আপলোড করুন।");
                    if (b.TryGetProperty("src", out var source) && source.ValueKind != JsonValueKind.String)
                        Issue(path + ".src", "Use the uploaded image path.", "আপলোড করা ছবির ঠিকানা ব্যবহার করুন।");
                    Word("alt");
                    Word("altBn");
                    foreach (var key in new[] { "width", "height" })
                    {
                        if (!b.TryGetProperty(key, out var dimension))
                        {
                            if (publication) Issue(path + "." + key, "Enter the image dimensions.", "ছবির মাপ দিন।");
                            continue;
                        }
                        if (dimension.ValueKind != JsonValueKind.Number || !dimension.TryGetDouble(out var d) || !double.IsFinite(d) || d < 0 || d > 16384 || publication && d == 0)
                            Issue(path + "." + key, "Use a positive image dimension up to 16384.", "ছবির মাপ ১ থেকে ১৬৩৮৪-এর মধ্যে দিন।");
                    }
                    break;
                default:
                    Issue(path + ".type", "Choose heading, paragraph, list, table or image.", "শিরোনাম, অনুচ্ছেদ, তালিকা, টেবিল বা ছবি বাছুন।");
                    break;
            }
        }
        if (c is null) return [new("course", "Provide a course document.", "কোর্সের তথ্য দিন।")];
        var ai = c.SchemaVersion == Course.AiSchema;
        if (!ai && c.SchemaVersion != 2 && !(allowLegacy && c.SchemaVersion == 1)) Issue("schemaVersion", "Use course schema version 2.", "কোর্সের স্কিমা সংস্করণ ২ ব্যবহার করুন।");
        if (!Rules.Badges.Contains(c.Badge)) Issue("badge", "Choose a valid badge.", "সঠিক ব্যাজ বাছুন।");
        if (c.Service != "all" && !Rules.Services.Contains(c.Service)) Issue("service", "Choose a valid service.", "সঠিক সার্ভিস বাছুন।");
        Text(c.Title, "title", 500);
        Text(c.TitleBn, "titleBn", 500);
        if (c.SchemaVersion >= 2) Id(c.Id, "id");
        if (ai && (c.Badge == "safety") != (c.Service == "all"))
            Issue("service", "Common Safety is shared. Each fundamentals badge belongs to one trade.", "সাধারণ নিরাপত্তা সবার জন্য। প্রতিটি মৌলিক ব্যাজ একটি পেশার জন্য।");
        if (ai && (c.Lessons is { Length: > 5 } || publication && c.Lessons is not { Length: 5 }))
            Issue("lessons", "Publish exactly five ordered lessons.", "ক্রম অনুযায়ী ঠিক পাঁচটি পাঠ প্রকাশ করুন।");
        if (c.Lessons is null || c.Lessons.Length > 50 || publication && c.Lessons.Length == 0)
            Issue("lessons", "Use 1–50 lessons for publication.", "প্রকাশের জন্য ১–৫০টি পাঠ দিন।");
        HashSet<string> lessonIds = [];
        foreach (var (lesson, i) in (c.Lessons ?? []).Select((l, i) => (l, i)))
        {
            var path = $"lessons[{i}]";
            if (lesson is null)
            {
                Issue(path, "Add a lesson.", "একটি পাঠ যোগ করুন।");
                continue;
            }
            Text(lesson.Title, path + ".title", 500);
            Text(lesson.TitleBn, path + ".titleBn", 500);
            if (c.SchemaVersion == 1)
            {
                Text(lesson.Body, path + ".body");
                Text(lesson.BodyBn, path + ".bodyBn");
                continue;
            }
            Id(lesson.Id, path + ".id");
            if (lesson.Id is not null && !lessonIds.Add(lesson.Id)) Issue(path + ".id", "Lesson IDs must be unique.", "পাঠের আইডি আলাদা হতে হবে।");
            if (lesson.Blocks is null || lesson.Blocks.Length > 200 || publication && lesson.Blocks.Length == 0)
            {
                Issue(path + ".blocks", "Add up to 200 content blocks to the lesson.", "পাঠে সর্বোচ্চ ২০০টি কনটেন্ট ব্লক যোগ করুন।");
                continue;
            }
            for (int j = 0; j < lesson.Blocks.Length; j++)
            {
                var block = lesson.Blocks[j];
                var blockPath = $"{path}.blocks[{j}]";
                Block(block, blockPath);
                if (ai && publication && !HasCitation(block))
                    Issue(blockPath, "Cite at least one imported PDF page.", "অন্তত একটি আমদানি করা পিডিএফ পৃষ্ঠা উল্লেখ করুন।");
            }
        }
        if (ai)
        {
            if (c.Questions is { Length: > 0 } || c.Quizzes is null || c.Quizzes.Length != (c.Lessons?.Length ?? 0) ||
                c.Quizzes.Select((quiz, index) => quiz is not null &&
                    quiz.Id == (c.Lessons![index]?.Id + "-quiz") && ValidId(quiz.Id) &&
                    quiz.LessonIds is { Length: 1 } && quiz.LessonIds[0] == c.Lessons[index]?.Id &&
                    quiz.Questions is { Length: 0 } && quiz.AttemptSize is null).Any(valid => !valid))
                Issue("quizzes", "Each lesson must have its own AI quiz.", "প্রতিটি পাঠের জন্য আলাদা এআই কুইজ থাকতে হবে।");
            return issues.ToArray();
        }
        // Existing legacy courses retain their ten-question format only when the
        // caller explicitly allows it. Newly created admin courses use schema 2.
        if (c.SchemaVersion == 1)
        {
            if (c.Questions is not { Length: 10 }) Issue("questions", "Legacy courses require ten questions.", "পুরোনো কোর্সে দশটি প্রশ্ন দিন।");
            foreach (var (q, i) in (c.Questions ?? []).Select((q, i) => (q, i))) Question(q, $"questions[{i}]");
            return issues.ToArray();
        }
        if (c.Questions is { Length: > 0 }) Issue("questions", "Put questions inside quiz groups.", "কুইজ গ্রুপের মধ্যে প্রশ্ন রাখুন।");
        if (c.Quizzes is null || c.Quizzes.Length > 50 || publication && c.Quizzes.Length == 0)
            Issue("quizzes", "Add up to 50 quiz groups covering every lesson.", "সব পাঠ নিয়ে সর্বোচ্চ ৫০টি কুইজ গ্রুপ যোগ করুন।");
        HashSet<string> quizIds = [];
        foreach (var (q, i) in (c.Quizzes ?? []).Select((q, i) => (q, i)))
        {
            var path = $"quizzes[{i}]";
            if (q is null)
            {
                Issue(path, "Add a quiz group.", "একটি কুইজ গ্রুপ যোগ করুন।");
                continue;
            }
            Id(q.Id, path + ".id");
            if (q.Id is not null && !quizIds.Add(q.Id)) Issue(path + ".id", "Quiz IDs must be unique.", "কুইজের আইডি আলাদা হতে হবে।");
            Text(q.Title, path + ".title", 500);
            Text(q.TitleBn, path + ".titleBn", 500);
            if (q.LessonIds is null || q.LessonIds.Length > 50 || publication && q.LessonIds.Length == 0 ||
                q.LessonIds is not null && (q.LessonIds.Any(id => id is null || !lessonIds.Contains(id)) || q.LessonIds.Distinct().Count() != q.LessonIds.Length))
                Issue(path + ".lessonIds", "Select existing lessons once within this group.", "এই গ্রুপে বিদ্যমান পাঠ একবার করে বাছুন।");
            if (q.Questions is null)
                Issue(path + ".questions", "Provide a question list. A draft may use an empty list.", "প্রশ্নের তালিকা দিন। খসড়ায় তালিকা খালি থাকতে পারে।");
            if (q.AttemptSize is int size)
            {
                if (size < 1)
                    Issue(path + ".attemptSize", "Enter a positive whole number of questions per attempt.", "প্রতি কুইজে প্রশ্নের সংখ্যার জন্য একটি ধনাত্মক পূর্ণসংখ্যা দিন।");
                else if (publication && q.Questions is not null && !q.HasPublishableQuestionCount())
                    Issue(path + ".attemptSize", "The number drawn cannot exceed the number of questions in the bank.", "প্রতি কুইজে প্রশ্নের সংখ্যা প্রশ্নভান্ডারের মোট প্রশ্নের চেয়ে বেশি হতে পারবে না।");
            }
            else if (q.Questions is not null && (q.Questions.Length > 10 || publication && !q.HasPublishableQuestionCount()))
                Issue(path + ".questions", "Publication requires five or ten questions in each fixed group.", "প্রকাশের জন্য প্রতি নির্দিষ্ট কুইজ গ্রুপে পাঁচটি বা দশটি প্রশ্ন দিন।");
            foreach (var (question, j) in (q.Questions ?? []).Select((question, j) => (question, j))) Question(question, $"{path}.questions[{j}]");
        }
        // Publication checks global lesson coverage after individual groups: the
        // flattened IDs must cover every lesson exactly once in its existing order.
        if (publication && c.Quizzes is not null && !c.Quizzes.Where(q => q is not null).SelectMany(q => q.LessonIds ?? []).SequenceEqual((c.Lessons ?? []).Select(l => l?.Id)))
            Issue("quizzes", "Quiz groups must cover every lesson exactly once in lesson order, including combined groups.", "সমন্বিত গ্রুপসহ সব কুইজ গ্রুপে পাঠের ক্রমে প্রতিটি পাঠ ঠিক একবার রাখুন।");
        return issues.ToArray();
    }
}
