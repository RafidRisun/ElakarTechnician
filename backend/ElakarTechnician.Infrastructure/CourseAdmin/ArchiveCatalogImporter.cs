using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Infrastructure.Courses;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using static ElakarTechnician.Application.Courses.CourseSerialization;
using static ElakarTechnician.Infrastructure.CourseAdmin.CourseDraftStore;
using static ElakarTechnician.Infrastructure.CourseAdmin.CoursePublication;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

// Bootstraps editable drafts and initial publications from the archive exactly
// once. Database changes made later remain authoritative across API restarts.
internal sealed class ArchiveCatalogImporter(ElakarDbContext context) : ICourseArchiveImport
{
    public async Task Import(string path, bool bundled)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)context.Database.GetDbConnection();
        // An advisory transaction lock serializes concurrent startup imports. Data and
        // the durable marker commit together, so failure cannot mark a partial import complete.
        await using (var gate = Database.Command(connection, "SELECT pg_advisory_xact_lock(72948103)")) await gate.ExecuteNonQueryAsync();
        if (await context.CourseCatalogImports.AnyAsync(marker => marker.Name == ImportName))
        {
            if (bundled) await UpgradeQuestionBanks(connection, path);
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
            await Insert(context, courseId, course);
            await PublishSnapshot(connection, courseId, course);
        }
        await RecordImport(ImportName, source.Courses.Length);
        await transaction.CommitAsync();
    }

    // These are the immutable revisions of the shipped fixed courses before banks were added.
    // A later edit to a bank or its attempt size cannot identify that historical publication.
    private static readonly IReadOnlyDictionary<string, string> FixedRevisions = new Dictionary<string, string>
    {
        ["common-safety"] = "43C0962F24490400B1C18FFEDD215E1FF383E8E4800624E142D736492EDE2407",
        ["fundamental-electrician"] = "9F8F0A25A90D13FA7049B1E4732C9E860F50131724E509C42B571FCEB19DBC6C",
        ["fundamental-fridge"] = "523A24EC33D28A127166B20A4D252499D74B7CBF85D8B4F0F39677BAC18C503F",
        ["fundamental-ac"] = "AA37082E37E629AB8C50AB1F4C77361B36656408B24E56DA7427168CC8C4763D",
        ["fundamental-tv"] = "84003733C2ECEAAAFAD2D2027C4688061B00CD7350222C87F171F16BFD4CBC3E"
    };

    // Only the shipped archive has an automatic upgrade path. Preserve both prior
    // publications and operator changes, including private edits waiting for publication.
    private async Task UpgradeQuestionBanks(NpgsqlConnection connection, string path)
    {
        const string release = "bundled-quiz-banks-2026-11";
        if (await context.CourseCatalogImports.AnyAsync(marker => marker.Name == release)) return;

        var upgraded = 0;
        foreach (var expanded in new CourseCatalog(path).Courses)
        {
            var id = CatalogId(expanded);
            if (!FixedRevisions.TryGetValue(id, out var originalRevision) ||
                expanded.Quizzes?.Any(group => group.AttemptSize is not null) != true) continue;
            await using var match = Database.Command(connection,
                "SELECT id FROM courses WHERE id=$1 AND published_revision=$2 FOR UPDATE", id, originalRevision);
            if (await match.ExecuteScalarAsync() is null) continue;
            var draft = await Read(context, id);
            if (draft.Dirty) continue;

            await WriteChildren(context, id, expanded, replace: true);
            await PublishSnapshot(connection, id, expanded);
            await AdvanceVersion(context, id);
            upgraded++;
        }
        await RecordImport(release, upgraded);
    }

    private Task RecordImport(string name, int count)
    {
        context.CourseCatalogImports.Add(new CourseCatalogImportRow { Name = name, CourseCount = count });
        return context.SaveChangesAsync();
    }
}
