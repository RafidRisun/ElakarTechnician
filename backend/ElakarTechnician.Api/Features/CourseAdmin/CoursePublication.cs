using Npgsql;
using System.Text.Json;
namespace ElakarTechnician.Api;

// Writes immutable course snapshots and moves the course's publication pointer
// using the caller's transaction. Learners see the change only after commit.
internal static class CoursePublication
{
    // The content hash deduplicates unchanged republishes. Keep serialized Course
    // content intact: changing its serialized fields/order can change progress revisions.
    internal static async Task PublishSnapshot(NpgsqlConnection connection, string courseId, Course course)
    {
        await using (var snapshot = Database.Command(connection, """
            INSERT INTO course_publications(course_id,revision,serialized_content) VALUES($1,$2,$3)
            ON CONFLICT(course_id,revision) DO NOTHING
            """, courseId, course.Key, JsonSerializer.Serialize(course))) await snapshot.ExecuteNonQueryAsync();
        await using (var update = Database.Command(connection, "UPDATE courses SET published_revision=$2 WHERE id=$1", courseId, course.Key))
            await update.ExecuteNonQueryAsync();
    }

}
