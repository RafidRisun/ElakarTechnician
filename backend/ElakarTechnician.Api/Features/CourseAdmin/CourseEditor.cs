using static ElakarTechnician.Api.CourseDraftStore;
using static ElakarTechnician.Api.CoursePublication;
namespace ElakarTechnician.Api;

// Owns database transactions for Course Studio. Drafts are editable normalized
// rows; publication selects an immutable serialized snapshot for learner reads.
public sealed class CourseEditor(Database db)
{
    public async Task<AdminCourseSummary[]> List()
    {
        // Read all normalized records in one consistent transaction so summaries
        // cannot mix one editor's version with another editor's content.
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        List<string> courseIds = [];
        await using (var command = Database.Command(connection, "SELECT id FROM courses ORDER BY badge,service,id"))
        await using (var reader = await command.ExecuteReaderAsync())
            while (await reader.ReadAsync()) courseIds.Add(reader.GetString(0));
        List<AdminCourseSummary> items = [];
        foreach (var courseId in courseIds)
        {
            var detail = await Read(connection, courseId);
            var updatedCourse = detail.Course;
            items.Add(new(courseId, updatedCourse.Badge, updatedCourse.Service, updatedCourse.Title, updatedCourse.TitleBn, updatedCourse.Lessons.Length, updatedCourse.SchemaVersion == 1 ? 1 : updatedCourse.Quizzes!.Length, detail.Version, detail.PublishedRevision, detail.Dirty));
        }
        await transaction.CommitAsync();
        return items.ToArray();
    }

    // A repeatable-read snapshot keeps the parent course and its separate lesson,
    // quiz and question queries consistent while other administrators save changes.
    public async Task<AdminCourseDetail> Detail(string courseId)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        var result = await Read(connection, courseId);
        await transaction.CommitAsync();
        return result;
    }

    // Draft validation permits unfinished content. Insert parent/children together
    // but leave PublishedRevision empty until a separate successful Publish operation.
    public async Task<AdminCourseDetail> Create(Course? course)
    {
        CourseValidation.Require(course, publication: false);
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await Insert(connection, course!.Id!, course);
        var result = await Read(connection, course.Id!);
        await transaction.CommitAsync();
        return result;
    }

    // Lock the course and compare the editor's version before replacing children.
    // Identity/schema/badge/service stay fixed; all draft changes commit together.
    // Throwing before commit disposes the transaction and rolls back partial writes.
    public async Task<AdminCourseDetail> Save(string courseId, Course? course, int version)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var previous = await Read(connection, courseId, locked: true);
        if (previous.Version != version) throw new ApiError(409, "edit_conflict");
        CourseValidation.Require(course, publication: false, allowLegacy: previous.Course.SchemaVersion == 1);
        var updatedCourse = course!;
        if (updatedCourse.Id != previous.Course.Id || updatedCourse.SchemaVersion != previous.Course.SchemaVersion || updatedCourse.Badge != previous.Course.Badge || updatedCourse.Service != previous.Course.Service)
            throw new CourseValidationException([new("id", "Course ID, schema, badge and service cannot change after creation.", "তৈরির পর কোর্সের আইডি, স্কিমা, ব্যাজ ও সার্ভিস পরিবর্তন করা যাবে না।")]);
        await using (var update = Database.Command(connection, "UPDATE courses SET title=$2,title_bn=$3,version=version+1,updated_at=now() WHERE id=$1", courseId, updatedCourse.Title, updatedCourse.TitleBn))
            await update.ExecuteNonQueryAsync();
        await WriteChildren(connection, courseId, updatedCourse, replace: true);
        var result = await Read(connection, courseId);
        await transaction.CommitAsync();
        return result;
    }

    // Publish the locked version the editor reviewed, after stricter validation
    // checks complete bilingual content and ordered coverage. Advance the draft version
    // to reject older editor writes, while content hashes identify learner revisions.
    public async Task<AdminCourseDetail> Publish(string courseId, int version)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        var draft = await Read(connection, courseId, locked: true);
        if (draft.Version != version) throw new ApiError(409, "edit_conflict");
        CourseValidation.Require(draft.Course, publication: true, allowLegacy: true);
        await PublishSnapshot(connection, courseId, draft.Course);
        await using (var update = Database.Command(connection, "UPDATE courses SET version=version+1,updated_at=now() WHERE id=$1", courseId))
            await update.ExecuteNonQueryAsync();
        var result = await Read(connection, courseId);
        await transaction.CommitAsync();
        return result;
    }

}
