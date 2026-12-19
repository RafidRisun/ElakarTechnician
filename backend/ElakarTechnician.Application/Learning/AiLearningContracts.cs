using System.Text.Json;
using ElakarTechnician.Application.CourseAdmin;

namespace ElakarTechnician.Application.Learning;

public sealed record AiText(string En, string Bn);
public sealed record AiQuestion(AiText Text, string Objective, string Rubric, int[] Evidence);
public sealed record AiGrade(bool Credit, AiText Reason, int Block);
public sealed record AiTurn(AiText Question, string? Answer);
public sealed record AiQuizView(Guid Id, AiTurn[] Turns, AiGrade[]? Grades, LearningAttempt? Attempt, string Stage, bool QualificationEnabled);
public sealed record AiQuizRequest(string Revision, Guid RequestId);
public sealed record AiReplyRequest(string Revision, Guid RequestId, int Position, string Reply);

public interface IAiQuizzes
{
    Task<AiQuizView?> Read(Guid provider, string badge, string quiz, string revision, CancellationToken token);
    Task<AiQuizView> Start(Guid provider, string badge, string quiz, AiQuizRequest request, CancellationToken token);
    Task<AiQuizView> Answer(Guid provider, string badge, string quiz, Guid session, AiReplyRequest request, CancellationToken token);
    Task<AiQuizView> Resume(Guid provider, string badge, string quiz, Guid session, string revision, CancellationToken token);
}

public sealed record AiPdfRegistration(Guid Id, int Version, string Name, string Edition, string Permission, long Size, string Checksum);
public sealed record AiPdfUpload(Guid Id, string Name, string Edition, string Permission, long Size, string Checksum, long Received, bool Completed);
public sealed record AiImportRequest(int Version, Guid Operation, Guid[] Uploads);

public interface IAiPdfUploads
{
    Task<AiPdfUpload> Register(string course, Guid admin, AiPdfRegistration file, CancellationToken token);
    Task<AiPdfUpload[]> List(string course, Guid admin, int version, CancellationToken token);
    Task<AiPdfUpload> Write(string course, Guid admin, Guid file, long offset, long length, Stream body, CancellationToken token);
    Task<AiPdfUpload> Complete(string course, Guid admin, Guid file, CancellationToken token);
}
public sealed record AiImportStatus(Guid Id, int DraftVersion, string State, JsonElement? Result);
public interface IAiCourseImports
{
    Task<bool> Available(CancellationToken token);
    Task<AiImportStatus> Queue(string course, Guid admin, AiImportRequest request, CancellationToken token);
    Task<JsonElement> Pages(string course, Guid operation, Guid document, int after, CancellationToken token);
    Task<AiImportStatus?> Latest(string course, CancellationToken token);
    Task<AiImportStatus> Read(string course, Guid operation, CancellationToken token);
    Task<AdminCourseDetail> Apply(string course, Guid operation, int version, int? lesson, CancellationToken token);
}
