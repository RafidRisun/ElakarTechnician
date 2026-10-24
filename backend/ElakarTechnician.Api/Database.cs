using Npgsql;
using System.Globalization;
namespace ElakarTechnician.Api;

public sealed class Database(NpgsqlDataSource source)
{
    public NpgsqlDataSource Source => source;
    public static NpgsqlCommand Command(NpgsqlConnection connection, string sql, params object?[] values)
    {
        var command = new NpgsqlCommand(sql, connection);
        foreach (var value in values) command.Parameters.Add(new NpgsqlParameter { Value = value ?? DBNull.Value });
        return command;
    }
    public async Task<int> Execute(string sql, params object?[] values)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, sql, values);
        return await command.ExecuteNonQueryAsync();
    }
    public async Task<T?> Scalar<T>(string sql, params object?[] values)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, sql, values);
        var result = await command.ExecuteScalarAsync();
        return result is null or DBNull ? default : (T)result;
    }
    public async Task Migrate(string directory)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using (var command = Command(connection, """
            SELECT pg_advisory_xact_lock(72948102);
            CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
            """)) await command.ExecuteNonQueryAsync();
        foreach (var file in Directory.GetFiles(directory, "*.sql").Order())
        {
            var name = Path.GetFileName(file);
            await using var exists = Command(connection, "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE name=$1)", name);
            if ((bool)(await exists.ExecuteScalarAsync())!) continue;
            await using var migration = Command(connection, await File.ReadAllTextAsync(file));
            await migration.ExecuteNonQueryAsync();
            await using var record = Command(connection, "INSERT INTO schema_migrations(name) VALUES($1)", name);
            await record.ExecuteNonQueryAsync();
        }
        await transaction.CommitAsync();
    }
    public async Task<ProviderProfile> Profile(Guid id)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, """
            SELECT p.id,p.name,p.phone,p.service,p.area,
            ST_Y(p.location::geometry),ST_X(p.location::geometry),p.photo_url,p.demo_verified,
            ARRAY(SELECT badge FROM earned_badges WHERE provider_id=p.id ORDER BY badge),
            p.present_address,p.permanent_address,p.workshop_address,p.gender,p.date_of_birth
            FROM providers p WHERE p.id=$1
            """, id);
        await using var reader = await command.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) throw new ApiError(401, "session_expired");
        return new(reader.GetGuid(0),reader.GetString(1),reader.GetString(2),reader.GetString(3),reader.GetString(4),
            reader.GetDouble(5),reader.GetDouble(6),reader.IsDBNull(7)?null:reader.GetString(7),reader.GetBoolean(8),reader.GetFieldValue<string[]>(9),
            reader.IsDBNull(10)?null:reader.GetString(10),reader.IsDBNull(11)?null:reader.GetString(11),
            reader.IsDBNull(12)?null:reader.GetString(12),reader.IsDBNull(13)?null:reader.GetString(13),
            reader.IsDBNull(14)?null:reader.GetFieldValue<DateOnly>(14).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));
    }
    public async Task<List<PublicProvider>> Search(string service, double lat, double lon, int page)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, """
            SELECT p.id,p.name,p.service,p.phone,p.area,p.photo_url,
              ARRAY(SELECT badge FROM earned_badges WHERE provider_id=p.id ORDER BY badge) AS badges
            FROM providers p
            WHERE p.demo_verified AND p.service=$1
              AND ST_DWithin(p.location,ST_SetSRID(ST_MakePoint($2,$3),4326)::geography,500)
            ORDER BY (SELECT count(*) FROM earned_badges WHERE provider_id=p.id) DESC,
              ST_Distance(p.location,ST_SetSRID(ST_MakePoint($2,$3),4326)::geography),p.id
            LIMIT 21 OFFSET $4
            """,service,lon,lat,page*20);
        await using var reader=await command.ExecuteReaderAsync();
        List<PublicProvider> results=[];
        while(await reader.ReadAsync())
            results.Add(new(reader.GetGuid(0),reader.GetString(1),reader.GetString(2),reader.GetString(3),
                reader.GetString(4),reader.IsDBNull(5)?null:reader.GetString(5),reader.GetFieldValue<string[]>(6)));
        return results;
    }
}
