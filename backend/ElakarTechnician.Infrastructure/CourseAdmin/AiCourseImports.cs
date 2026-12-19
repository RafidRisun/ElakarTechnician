using System.Text.Json;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using static ElakarTechnician.Infrastructure.CourseAdmin.CourseDraftStore;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

internal sealed class AiCourseImports(ElakarDbContext db, AiLearningClient client) : IAiCourseImports
{
    public Task<bool> Available(CancellationToken token) => client.Available(token);

    public async Task<AiImportStatus> Queue(string course, Guid admin, AiImportRequest request, CancellationToken token)
    {
        if (!client.Configured) throw new ApiError(503, "ai_unavailable");
        var (version, operation, uploads) = request;
        if (operation == Guid.Empty || uploads is not { Length: > 0 } || uploads.Distinct().Count() != uploads.Length)
            throw new ApiError(400, "invalid_pdf");
        await using var transaction = await db.Database.BeginTransactionAsync(token);
        var draft = await CourseDraftStore.Read(db, course, locked: true);
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var previous = await Find(connection, course, operation, token);
        if (previous is not null) return previous;
        if (draft.Version != version) throw new ApiError(409, "edit_conflict");
        if (draft.Course.Badge == "safety" ? draft.Course.Service != "all" : draft.Course.Service == "all")
            throw new ApiError(400, "invalid_request");

        await using var read = Database.Command(connection, """
            SELECT u.id,u.name,u.edition,u.permission,u.checksum,u.size_bytes
            FROM unnest($1::uuid[]) WITH ORDINALITY input(id,position)
            JOIN ai_pdf_uploads u ON u.id=input.id
            WHERE u.admin_id=$2 AND u.course_id=$3 AND u.draft_version=$4 AND u.completed
            ORDER BY input.position
            """, uploads, admin, course, version);
        var files = new List<object>();
        var checksums = new HashSet<string>();
        await using (var rows = await read.ExecuteReaderAsync(token))
            while (await rows.ReadAsync(token))
            {
                var checksum = rows.GetString(4);
                if (!checksums.Add(checksum)) throw new ApiError(400, "duplicate_pdf");
                files.Add(new
                {
                    id = rows.GetGuid(0), name = rows.GetString(1), edition = rows.GetString(2),
                    permission = rows.GetString(3), checksum, size = rows.GetInt64(5),
                });
            }
        if (files.Count != uploads.Length) throw new ApiError(409, "pdf_upload_incomplete");
        await Enqueue(connection, operation, course, version, "import",
            new { course, badge = draft.Course.Badge, trade = draft.Course.Service, files }, token);
        await transaction.CommitAsync(token);
        return new(operation, version, "queued", null);
    }

    public async Task<JsonElement> Pages(string course, Guid operation, Guid document, int after, CancellationToken token)
    {
        await Read(course, operation, token);
        return await client.ReadPages(operation, document, Math.Max(0, after), token);
    }

    public async Task<AiImportStatus?> Latest(string course, CancellationToken token)
    {
        await db.Database.OpenConnectionAsync(token);
        try
        {
            var connection = (NpgsqlConnection)db.Database.GetDbConnection();
            await using var command = Database.Command(connection, """
                SELECT id FROM ai_learning_work WHERE course_id=$1 AND kind='import' ORDER BY created_at DESC LIMIT 1
                """, course);
            return await command.ExecuteScalarAsync(token) is Guid id ? await Find(connection, course, id, token) : null;
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    public async Task<AiImportStatus> Read(string course, Guid operation, CancellationToken token)
    {
        await db.Database.OpenConnectionAsync(token);
        try
        {
            return await Find((NpgsqlConnection)db.Database.GetDbConnection(), course, operation, token)
                ?? throw new ApiError(404, "not_found");
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    public async Task<AdminCourseDetail> Apply(string course, Guid operation, int version, int? lesson, CancellationToken token)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(token);
        var draft = await CourseDraftStore.Read(db, course, locked: true);
        if (draft.Version != version) throw new ApiError(409, "edit_conflict");
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        var result = await Find(connection, course, operation, token) ?? throw new ApiError(404, "not_found");
        if (result is not { State: "ready", Result: JsonElement data } ||
            !data.TryGetProperty("lessons", out var generated))
            throw new ApiError(409, "pdf_not_ready");
        if (result.DraftVersion != version)
            throw new ApiError(409, "edit_conflict");
        var lessons = generated.Deserialize<Lesson[]>(AiLearningClient.Json);
        if (lessons is not { Length: 5 }) throw new ApiError(422, "pdf_coverage");
        if (lesson is int slot)
        {
            if (slot < 0 || slot >= 5 || draft.Course.SchemaVersion != Course.AiSchema || draft.Course.Lessons.Length != 5)
                throw new ApiError(400, "invalid_request");
            var selected = lessons[slot] with { Id = draft.Course.Lessons[slot].Id };
            lessons = draft.Course.Lessons.ToArray();
            lessons[slot] = selected;
        }
        var updated = draft.Course with
        {
            Id = course,
            SchemaVersion = Course.AiSchema,
            Lessons = lessons,
            Questions = null,
            Quizzes = lessons.Select(item => new CourseQuiz(item.Id + "-quiz", item.Title, item.TitleBn, [item.Id!], [])).ToArray(),
        };
        CourseValidation.Require(updated, publication: false);
        await VerifySources(connection, course, updated);
        await db.Courses.Where(row => row.Id == course).ExecuteUpdateAsync(update => update
            .SetProperty(row => row.SchemaVersion, Course.AiSchema)
            .SetProperty(row => row.ContentId, course)
            .SetProperty(row => row.Version, row => row.Version + 1)
            .SetProperty(row => row.UpdatedAt, _ => DateTime.UtcNow), token);
        await WriteChildren(db, course, updated, replace: true);
        var detail = await CourseDraftStore.Read(db, course);
        await transaction.CommitAsync(token);
        return detail;
    }

    internal static async Task VerifySources(NpgsqlConnection connection, string course, Course content, bool allowIncomplete = false)
    {
        await using var command = Database.Command(connection, """
            SELECT doc->>'id', (doc->>'pageCount')::int
            FROM ai_learning_work, LATERAL jsonb_array_elements(result->'documents') doc
            WHERE course_id=$1 AND kind='import' AND state='ready'
            """, course);
        var pages = new Dictionary<Guid, int>();
        await using (var reader = await command.ExecuteReaderAsync())
            while (await reader.ReadAsync())
                if (Guid.TryParse(reader.GetString(0), out var id)) pages[id] = reader.GetInt32(1);

        foreach (var (lesson, position) in content.Lessons.Select((lesson, position) => (lesson, position)))
        foreach (var (block, index) in lesson.Blocks!.Select((block, index) => (block, index)))
        {
            if (!CourseValidation.HasCitation(block))
            {
                if (allowIncomplete) continue;
                throw InvalidSource(position, index);
            }
            foreach (var source in block.GetProperty("sources").EnumerateArray())
            {
                if (!pages.TryGetValue(source.GetProperty("documentId").GetGuid(), out var count) ||
                    source.GetProperty("page").GetInt32() > count)
                    throw InvalidSource(position, index);
            }
        }
    }

    private static CourseValidationException InvalidSource(int lesson, int block) =>
        new([new($"lessons[{lesson}].blocks[{block}].sources", "Select a page from a PDF imported for this badge.",
            "এই ব্যাজের জন্য আমদানি করা পিডিএফ থেকে একটি পৃষ্ঠা বাছুন।")]);

    internal static async Task Enqueue(NpgsqlConnection connection, Guid operation, string course, int version, string kind,
        object payload, CancellationToken token = default)
    {
        await using var command = Database.Command(connection, """
            INSERT INTO ai_learning_work(id,course_id,draft_version,kind,payload) VALUES($1,$2,$3,$4,$5::jsonb)
            ON CONFLICT(id) DO NOTHING
            """, operation, course, version, kind, JsonSerializer.Serialize(payload, AiLearningClient.Json));
        if (await command.ExecuteNonQueryAsync(token) == 0) throw new ApiError(409, "already_exists");
    }

    private static async Task<AiImportStatus?> Find(NpgsqlConnection connection, string course, Guid id, CancellationToken token)
    {
        await using var command = Database.Command(connection, """
            SELECT draft_version,state,result::text FROM ai_learning_work WHERE course_id=$1 AND id=$2 AND kind='import'
            """, course, id);
        await using var reader = await command.ExecuteReaderAsync(token);
        if (!await reader.ReadAsync(token)) return null;
        return new(id, reader.GetInt32(0), reader.GetString(1),
            reader.IsDBNull(2) ? null : JsonSerializer.Deserialize<JsonElement>(reader.GetString(2)));
    }
}
