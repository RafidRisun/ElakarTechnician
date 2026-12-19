using System.Data;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using static ElakarTechnician.Infrastructure.CourseAdmin.CourseDraftStore;
using static ElakarTechnician.Infrastructure.CourseAdmin.CoursePublication;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Owns database transactions for Course Studio. Drafts are editable normalized
// rows; publication selects an immutable serialized snapshot for learner reads.
internal sealed class CourseEditor(ElakarDbContext context) : ICourseEditorOperations
{
    public async Task<AdminCourseSummary[]> List()
    {
        // Read all normalized records in one consistent transaction so summaries
        // cannot mix one editor's version with another editor's content.
        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);
        var courseIds = await context.Courses.AsNoTracking()
            .OrderBy(course => course.Badge).ThenBy(course => course.Service).ThenBy(course => course.Id)
            .Select(course => course.Id).ToListAsync();
        var items = new List<AdminCourseSummary>(courseIds.Count);
        foreach (var courseId in courseIds)
        {
            var detail = await Read(context, courseId);
            var course = detail.Course;
            var quizCount = course.SchemaVersion == 1 ? 1 : course.Quizzes!.Length;
            items.Add(new(courseId, course.Badge, course.Service, course.Title, course.TitleBn,
                course.Lessons.Length, quizCount, detail.Version, detail.PublishedRevision, detail.Dirty));
        }
        await transaction.CommitAsync();
        return items.ToArray();
    }

    // A repeatable-read snapshot keeps the parent course and its separate lesson,
    // quiz and question queries consistent while other administrators save changes.
    public async Task<AdminCourseDetail> Detail(string courseId)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);
        var result = await Read(context, courseId);
        await transaction.CommitAsync();
        return result;
    }

    // Drafts start without a published revision until the editor publishes them.
    public async Task<AdminCourseDetail> Create(Course course)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        try
        {
            await Insert(context, course.Id!, course);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new ApiError(409, "already_exists");
        }
        var result = await Read(context, course.Id!);
        await transaction.CommitAsync();
        return result;
    }

    // Lock the course and compare the editor's version before replacing children.
    // Identity/schema/badge/service stay fixed; all draft changes commit together.
    // Throwing before commit disposes the transaction and rolls back partial writes.
    public async Task<AdminCourseDetail> Save(string courseId, Course? course, int version)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        var previous = await Read(context, courseId, locked: true);
        var updatedCourse = CourseStudio.ValidateSave(previous, course, version);
        await AiCourseImports.VerifySources((NpgsqlConnection)context.Database.GetDbConnection(), courseId, updatedCourse,
            allowIncomplete: true);
        await context.Courses.Where(row => row.Id == courseId).ExecuteUpdateAsync(setters => setters
            .SetProperty(row => row.Title, updatedCourse.Title)
            .SetProperty(row => row.TitleBn, updatedCourse.TitleBn)
            .SetProperty(row => row.Version, row => row.Version + 1)
            .SetProperty(row => row.UpdatedAt, _ => DateTime.UtcNow));
        await WriteChildren(context, courseId, updatedCourse, replace: true);
        var result = await Read(context, courseId);
        await transaction.CommitAsync();
        return result;
    }

    // Publish the locked version the editor reviewed, after stricter validation
    // checks complete bilingual content and ordered coverage. Advance the draft version
    // to reject older editor writes, while content hashes identify learner revisions.
    public async Task<AdminCourseDetail> Publish(string courseId, int version)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)context.Database.GetDbConnection();
        var draft = await Read(context, courseId, locked: true);
        CourseStudio.ValidatePublication(draft, version);
        await AiCourseImports.VerifySources(connection, courseId, draft.Course);
        await PublishSnapshot(connection, courseId, draft.Course);
        if (draft.PublishedRevision != draft.Course.Key)
            await AiCourseImports.Enqueue(connection, Guid.NewGuid(), courseId, version, "index", new
            {
                badge = courseId,
                revision = draft.Course.Key,
                lessons = draft.Course.Lessons.Select(lesson => new { lesson.Id, lesson.Title, lesson.TitleBn, lesson.Blocks })
            });
        await AdvanceVersion(context, courseId);
        var result = await Read(context, courseId);
        await transaction.CommitAsync();
        return result;
    }
}
