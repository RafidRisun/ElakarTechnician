using System.Text.Json.Serialization;
namespace ElakarTechnician.Api;

// Admin-only contracts include complete editable course documents and answer
// keys. They must not be reused as learner-facing course responses.
public sealed record AdminLoginRequest(string Username, string Password);
public sealed record AdminPasswordRequest(string CurrentPassword, string NewPassword);
public sealed record AdminCreateCourseRequest(Course Course);
// Version is the draft's optimistic-concurrency number. Save/publish must
// include it so a stale editor cannot silently overwrite a newer draft.
public sealed record AdminSaveCourseRequest(Course Course, [property: JsonRequired] int Version);
public sealed record AdminPublishRequest([property: JsonRequired] int Version);

// PublishedRevision is a content hash, while Version tracks editor writes.
// Dirty means current draft content differs from the selected publication.
public sealed record AdminCourseDetail(Course Course, int Version, string? PublishedRevision, bool Dirty);
public sealed record AdminCourseSummary(string Id, string Badge, string Service, string Title, string TitleBn,
    int LessonCount, int QuizCount, int Version, string? PublishedRevision, bool Dirty);


public sealed record AdminUser(Guid Id, string Username, bool MustChangePassword);
public sealed record AdminSessionResponse(Guid Id, string Username, bool MustChangePassword, string? Token);
public sealed record CourseImageResponse(string Src, int Width, int Height);
