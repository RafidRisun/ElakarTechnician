using static ElakarTechnician.Api.CourseSerialization;
namespace ElakarTechnician.Api;

// Learners only read immutable published snapshots.
// Joins each course to its currently selected published revision. Editable
// draft rows are never returned through this learner-facing catalog boundary.
public sealed class DatabaseCourseCatalog(Database db) : ICourseCatalog
{
    public async Task<Course[]> All()
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.serialized_content FROM courses c JOIN course_publications p
            ON p.course_id=c.id AND p.revision=c.published_revision ORDER BY c.id
            """);
        await using var reader = await command.ExecuteReaderAsync();
        List<Course> courses = [];
        while (await reader.ReadAsync()) courses.Add(Deserialize(reader.GetString(0)));
        return courses.ToArray();
    }

    // Choose a service-specific publication first, with an all-services fallback.
    // Deserialize the saved snapshot so learner progress uses its original content hash.
    public async Task<Course> Get(string badge, string service)
    {
        Rules.Badge(badge);
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.serialized_content FROM courses c JOIN course_publications p
            ON p.course_id=c.id AND p.revision=c.published_revision
            WHERE c.badge=$1 AND (c.service=$2 OR c.service='all')
            ORDER BY CASE WHEN c.service=$2 THEN 0 ELSE 1 END LIMIT 1
            """, badge, service);
        return await command.ExecuteScalarAsync() is string text ? Deserialize(text) : throw new ApiError(404, "content_not_ready");
    }

}
