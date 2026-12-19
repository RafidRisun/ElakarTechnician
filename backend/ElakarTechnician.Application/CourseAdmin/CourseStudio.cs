using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;

namespace ElakarTechnician.Application.CourseAdmin;

public sealed record AdminCourseDetail(Course Course, int Version, string? PublishedRevision, bool Dirty);
public sealed record AdminCourseSummary(string Id, string Badge, string Service, string Title, string TitleBn,
    int LessonCount, int QuizCount, int Version, string? PublishedRevision, bool Dirty);

public sealed record StoredCourseImage(string Src, int Width, int Height);

public interface ICourseImageStorage
{
    Task<StoredCourseImage> Save(string? base64, CancellationToken cancellationToken);
    Stream? Read(string file);
    Task<bool> IsPublished(string file);
}

public interface ICourseEditorOperations
{
    Task<AdminCourseSummary[]> List();
    Task<AdminCourseDetail> Detail(string courseId);
    Task<AdminCourseDetail> Create(Course course);
    Task<AdminCourseDetail> Save(string courseId, Course? course, int version);
    Task<AdminCourseDetail> Publish(string courseId, int version);
}

public interface ICourseArchiveImport
{
    Task Import(string path, bool bundled);
}

public sealed class CourseStudio(ICourseEditorOperations drafts, ICourseImageStorage images)
{
    public Task<AdminCourseSummary[]> List() => drafts.List();
    public Task<AdminCourseDetail> Detail(string id) => drafts.Detail(id);

    public Task<AdminCourseDetail> Create(Course? course)
    {
        CourseValidation.Require(course, publication: false);
        if (course!.SchemaVersion != Course.AiSchema) throw new ApiError(409, "ai_course_required");
        return drafts.Create(course);
    }

    public Task<AdminCourseDetail> Save(string id, Course? course, int version) =>
        drafts.Save(id, course, version);

    public Task<AdminCourseDetail> Publish(string id, int version) => drafts.Publish(id, version);

    public Task<StoredCourseImage> UploadImage(string? base64, CancellationToken cancellationToken) =>
        images.Save(base64, cancellationToken);

    public Stream? ReadImage(string file) => images.Read(file);

    // The writer supplies the locked current draft, so freshness and content rules
    // run against the same version that will be updated in its transaction.
    public static Course ValidateSave(AdminCourseDetail previous, Course? candidate, int version)
    {
        RequireVersion(previous, version);
        CourseValidation.Require(candidate, publication: false, allowLegacy: previous.Course.SchemaVersion == 1);
        var updated = candidate!;
        if (updated.SchemaVersion != Course.AiSchema) throw new ApiError(409, "ai_course_required");
        var original = previous.Course;
        if (updated.Id != original.Id || updated.SchemaVersion != original.SchemaVersion ||
            updated.Badge != original.Badge || updated.Service != original.Service)
        {
            throw new CourseValidationException([
                new("id", "Course ID, schema, badge and service cannot change after creation.",
                    "তৈরির পর কোর্সের আইডি, স্কিমা, ব্যাজ ও সার্ভিস পরিবর্তন করা যাবে না।"),
            ]);
        }
        return updated;
    }

    public static void ValidatePublication(AdminCourseDetail draft, int version)
    {
        RequireVersion(draft, version);
        if (draft.Course.SchemaVersion != Course.AiSchema) throw new ApiError(409, "ai_course_required");
        CourseValidation.Require(draft.Course, publication: true);
    }

    private static void RequireVersion(AdminCourseDetail draft, int version)
    {
        if (draft.Version != version) throw new ApiError(409, "edit_conflict");
    }
}
