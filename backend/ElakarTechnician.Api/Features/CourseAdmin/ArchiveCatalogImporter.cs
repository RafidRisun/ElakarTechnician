using static ElakarTechnician.Api.CourseSerialization;
using static ElakarTechnician.Api.CourseDraftStore;
using static ElakarTechnician.Api.CoursePublication;
namespace ElakarTechnician.Api;

// Bootstraps editable drafts and initial publications from the archive exactly
// once. Database changes made later remain authoritative across API restarts.
public sealed class ArchiveCatalogImporter(Database db)
{
    public async Task Import(string path)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        // An advisory transaction lock serializes concurrent startup imports. Data and
        // the durable marker commit together, so failure cannot mark a partial import complete.
        await using (var gate = Database.Command(connection, "SELECT pg_advisory_xact_lock(72948103)")) await gate.ExecuteNonQueryAsync();
        await using (var exists = Database.Command(connection, "SELECT EXISTS(SELECT 1 FROM course_catalog_imports WHERE name=$1)", ImportName))
            if ((bool)(await exists.ExecuteScalarAsync())!)
            {
                await transaction.CommitAsync();
                return;
            }
        // The archive is read only before the durable import marker exists. This
        // also marks empty fixture catalogs, rather than reimporting on restart.
        var source = new CourseCatalog(path);
        // Use the same source Course for draft insertion and publication so existing
        // content hashes/progress remain valid, including legacy course serialization.
        foreach (var course in source.Courses)
        {
            var courseId = CatalogId(course);
            await Insert(connection, courseId, course);
            await PublishSnapshot(connection, courseId, course);
        }
        await using (var mark = Database.Command(connection,
            "INSERT INTO course_catalog_imports(name,course_count) VALUES($1,$2)", ImportName, source.Courses.Length))
            await mark.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
    }

}
