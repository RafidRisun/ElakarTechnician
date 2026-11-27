using Npgsql;
using System.Text.Json;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Writes immutable course snapshots and moves the course's publication pointer
// using the caller's transaction. Learners see the change only after commit.
internal static class CoursePublication
{
    // The content hash deduplicates unchanged republishes. Keep serialized Course
    // content intact: changing its serialized fields/order can change progress revisions.
    internal static async Task PublishSnapshot(NpgsqlConnection connection, string courseId, Course course)
    {
        var revision = course.Key;
        await using (var snapshot = Database.Command(connection, """
            INSERT INTO course_publications(course_id,revision,serialized_content) VALUES($1,$2,$3)
            ON CONFLICT(course_id,revision) DO NOTHING
            """, courseId, revision, JsonSerializer.Serialize(course))) await snapshot.ExecuteNonQueryAsync();
        await using (var update = Database.Command(connection, "UPDATE courses SET published_revision=$2 WHERE id=$1", courseId, revision))
            await update.ExecuteNonQueryAsync();
    }

    internal static Task AdvanceVersion(ElakarDbContext context, string courseId) =>
        context.Courses.Where(row => row.Id == courseId).ExecuteUpdateAsync(setters => setters
            .SetProperty(row => row.Version, row => row.Version + 1)
            .SetProperty(row => row.UpdatedAt, _ => DateTime.UtcNow));
}
