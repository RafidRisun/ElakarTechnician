using System.Security.Cryptography;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

internal sealed record AiPdfStorage(string WebRoot);

internal sealed class AiPdfUploads(Database database, IConfiguration configuration, AiPdfStorage storage) : IAiPdfUploads
{
    private const int ChunkBytes = 1024 * 1024;
    private const string Columns = "id,name,edition,permission,size_bytes,checksum,bytes_received,completed";
    private static AiPdfUpload Map(NpgsqlDataReader row) =>
        new(row.GetGuid(0), row.GetString(1), row.GetString(2), row.GetString(3), row.GetInt64(4),
            row.GetString(5), row.GetInt64(6), row.GetBoolean(7));

    public async Task<AiPdfUpload> Register(string course, Guid admin, AiPdfRegistration file, CancellationToken token)
    {
        _ = Folder();
        if (file.Id == Guid.Empty || file.Size < 8 || file.Checksum is not { Length: 64 } ||
            !file.Checksum.All(Uri.IsHexDigit) || !Valid(file.Name, 255) || !Valid(file.Edition, 255) ||
            !Valid(file.Permission, 1000))
            throw new ApiError(400, "invalid_pdf");
        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var transaction = await connection.BeginTransactionAsync(token);
        await using (var version = Database.Command(connection, "SELECT version FROM courses WHERE id=$1 FOR SHARE", course))
        {
            if (await version.ExecuteScalarAsync(token) is not int current) throw new ApiError(404, "not_found");
            if (current != file.Version) throw new ApiError(409, "edit_conflict");
        }
        var checksum = file.Checksum.ToUpperInvariant();
        await using var insert = Database.Command(connection, """
            INSERT INTO ai_pdf_uploads(id,course_id,admin_id,draft_version,name,edition,permission,size_bytes,checksum)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING
            """, file.Id, course, admin, file.Version, file.Name.Trim(), file.Edition.Trim(), file.Permission.Trim(), file.Size, checksum);
        await insert.ExecuteNonQueryAsync(token);
        var existing = await Find(connection, course, admin, file.Id, token, file.Version);
        if (existing.Size != file.Size || existing.Checksum != checksum || existing.Name != file.Name.Trim() ||
            existing.Edition != file.Edition.Trim() || existing.Permission != file.Permission.Trim())
            throw new ApiError(409, "pdf_upload_changed");
        await transaction.CommitAsync(token);
        return existing;
    }

    public async Task<AiPdfUpload[]> List(string course, Guid admin, int version, CancellationToken token)
    {
        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var command = Database.Command(connection, $"""
            SELECT {Columns} FROM ai_pdf_uploads WHERE course_id=$1 AND admin_id=$2 AND draft_version=$3
            ORDER BY id
            """, course, admin, version);
        await using var reader = await command.ExecuteReaderAsync(token);
        List<AiPdfUpload> results = [];
        while (await reader.ReadAsync(token)) results.Add(Map(reader));
        return results.ToArray();
    }

    public async Task<AiPdfUpload> Write(string course, Guid admin, Guid file, long offset, long length, Stream body, CancellationToken token)
    {
        if (offset < 0 || length is < 1 or > ChunkBytes) throw new ApiError(400, "invalid_pdf_range");
        var bytes = new byte[(int)length];
        try { await body.ReadExactlyAsync(bytes, token); }
        catch (EndOfStreamException) { throw new ApiError(400, "invalid_pdf_range"); }

        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var transaction = await connection.BeginTransactionAsync(token);
        var upload = await Find(connection, course, admin, file, token);
        if (offset > upload.Received || offset > upload.Size - length)
            throw new ApiError(409, "pdf_upload_changed");
        if (offset == 0 && bytes.Length >= 5 && !bytes.AsSpan().StartsWith("%PDF-"u8))
            throw new ApiError(400, "invalid_pdf");

        try
        {
            var folder = Folder();
            var path = Path.Combine(folder, file.ToString("D") + ".pdf");
            if (offset == upload.Received && new DriveInfo(Path.GetPathRoot(folder)!).AvailableFreeSpace < length)
                throw new ApiError(507, "pdf_storage_unavailable");
            if (offset < upload.Received)
            {
                if (offset + length > upload.Received) throw new ApiError(409, "pdf_upload_changed");
                await using var saved = File.OpenRead(path);
                saved.Position = offset;
                var previous = new byte[bytes.Length];
                await saved.ReadExactlyAsync(previous, token);
                if (!bytes.AsSpan().SequenceEqual(previous)) throw new ApiError(409, "pdf_upload_changed");
                return upload;
            }
            await using var stream = new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read, 65536, useAsync: true);
            if (upload.Completed || stream.Length < upload.Received) throw new ApiError(409, "pdf_upload_changed");
            if (stream.Length > upload.Received) stream.SetLength(upload.Received);
            stream.Position = offset;
            await stream.WriteAsync(bytes, token);
            await stream.FlushAsync(token);
            stream.Flush(flushToDisk: true);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { throw new ApiError(507, "pdf_storage_unavailable"); }
        var received = offset + length;
        await using var update = Database.Command(connection, "UPDATE ai_pdf_uploads SET bytes_received=$2 WHERE id=$1", file, received);
        await update.ExecuteNonQueryAsync(token);
        await transaction.CommitAsync(token);
        return upload with { Received = received };
    }

    public async Task<AiPdfUpload> Complete(string course, Guid admin, Guid file, CancellationToken token)
    {
        await using var connection = await database.Source.OpenConnectionAsync(token);
        await using var transaction = await connection.BeginTransactionAsync(token);
        var upload = await Find(connection, course, admin, file, token);
        if (upload.Completed) return upload;
        if (upload.Received != upload.Size) throw new ApiError(409, "pdf_upload_incomplete");
        try
        {
            await using var source = File.OpenRead(Path.Combine(Folder(), file.ToString("D") + ".pdf"));
            // Finish verification if the client disconnects. A retry can read the completed session.
            var signature = new byte[5];
            if (source.Read(signature) != signature.Length || !signature.AsSpan().SequenceEqual("%PDF-"u8))
                throw new ApiError(400, "invalid_pdf");
            source.Position = 0;
            if (source.Length != upload.Size ||
                Convert.ToHexString(await SHA256.HashDataAsync(source, CancellationToken.None)) != upload.Checksum)
            {
                await using var reset = Database.Command(connection, "UPDATE ai_pdf_uploads SET bytes_received=0 WHERE id=$1", file);
                await reset.ExecuteNonQueryAsync();
                await transaction.CommitAsync();
                throw new ApiError(409, "pdf_checksum_mismatch");
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { throw new ApiError(507, "pdf_storage_unavailable"); }
        await using var update = Database.Command(connection, "UPDATE ai_pdf_uploads SET completed=true WHERE id=$1", file);
        await update.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return upload with { Completed = true };
    }

    private string Folder()
    {
        var path = configuration["AiLearning:SourceDirectory"];
        if (string.IsNullOrWhiteSpace(path) || !Path.IsPathFullyQualified(path))
            throw new ApiError(503, "pdf_storage_unavailable");
        var full = Path.GetFullPath(path);
        var relative = Path.GetRelativePath(storage.WebRoot, full);
        if (!Path.IsPathRooted(relative) && relative != ".." &&
            !relative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new ApiError(503, "pdf_storage_unavailable");
        try { return Directory.CreateDirectory(full).FullName; }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { throw new ApiError(507, "pdf_storage_unavailable"); }
    }

    private static bool Valid(string? value, int max) => !string.IsNullOrWhiteSpace(value) && value.Length <= max;

    private static async Task<AiPdfUpload> Find(NpgsqlConnection connection, string course, Guid admin, Guid file, CancellationToken token, int? version = null)
    {
        await using var command = Database.Command(connection,
            $"SELECT {Columns} FROM ai_pdf_uploads WHERE id=$1 AND course_id=$2 AND admin_id=$3 AND ($4::int IS NULL OR draft_version=$4) FOR UPDATE",
            file, course, admin, version);
        await using var reader = await command.ExecuteReaderAsync(token);
        return await reader.ReadAsync(token) ? Map(reader) : throw new ApiError(404, "not_found");
    }
}
