using Npgsql;

namespace ElakarTechnician.Infrastructure.Persistence;

internal static class LegacySchemaUpgrade
{
    // The caller owns the transaction and holds the schema lock. Run the
    // remaining legacy scripts so adoption can roll them back on schema drift.
    internal static async Task Apply(NpgsqlConnection connection, string directory)
    {
        var files = Directory.GetFiles(directory, "*.sql").Order(StringComparer.Ordinal).ToArray();
        var applied = new List<string>();
        await using (var history = Database.Command(connection, "SELECT name FROM schema_migrations ORDER BY name COLLATE \"C\""))
        {
            await using var rows = await history.ExecuteReaderAsync();
            while (await rows.ReadAsync()) applied.Add(rows.GetString(0));
        }
        if (!applied.SequenceEqual(files.Take(applied.Count).Select(Path.GetFileName), StringComparer.Ordinal))
            throw new InvalidOperationException("The legacy migration history is not a recognized prefix.");

        foreach (var file in files.Skip(applied.Count))
        {
            await using var migration = Database.Command(connection, await File.ReadAllTextAsync(file));
            await migration.ExecuteNonQueryAsync();
            await using var record = Database.Command(connection, "INSERT INTO schema_migrations(name) VALUES($1)", Path.GetFileName(file));
            await record.ExecuteNonQueryAsync();
        }
    }
}
