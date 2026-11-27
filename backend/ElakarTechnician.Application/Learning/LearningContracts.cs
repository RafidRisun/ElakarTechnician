using System.Text.Json;
using System.Text.Json.Serialization;
namespace ElakarTechnician.Application.Learning;

// Learning HTTP contracts distinguish an assessment result from course content.
// An attempt may pass without qualifying for a badge until every group has passed.
public sealed record LearningAttempt(Guid Id, string Badge, int Score, bool Passed, bool Paid, int PriceBdt, int Total, string? QuizId, bool QualifiesBadge);

// Clients submit selected option indexes and the revision they reviewed.
// They never submit an authoritative score or a correct-answer key.
public sealed record AnswersRequest(int[] Answers, string? Revision, Guid? DrawId = null);
public sealed record LessonProgressResponse(int Completed);
// Explicit learner projection omits Question.Answer. Keep future server-only
// assessment fields out of these public response shapes as well.
public sealed record PublicQuestion(string QuestionText, string QuestionBn, string[] Options, string[] OptionsBn);
public sealed record PublicLesson(string? Id, string Title, string TitleBn, string? Body, string? BodyBn, JsonElement[]? Blocks);
public sealed record PublicQuiz(string Id, string Title, string TitleBn, string[] LessonIds, IEnumerable<PublicQuestion> Questions,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? AttemptSize = null);
public sealed record PublicQuizDraw(Guid Id, IEnumerable<PublicQuestion> Questions);
public sealed record PublicCourse(string? Id, string Revision, int SchemaVersion, string Badge, string Title, string TitleBn,
    IEnumerable<PublicLesson> Lessons, IEnumerable<PublicQuestion> Questions, IEnumerable<PublicQuiz> Quizzes,
    IEnumerable<string> PassedQuizIds, int Completed, int LessonCount, int QuestionCount, int PassPercent, int PassScore, int PriceBdt);

public sealed record BadgeInvoice(string Reference, string ProviderName, string Badge, string CourseRevision,
    int AmountBdt, string Recipient, string SupportPhone, DateTime CreatedAt, bool Enabled, int Version);
