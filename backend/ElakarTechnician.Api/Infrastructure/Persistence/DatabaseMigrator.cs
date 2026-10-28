namespace ElakarTechnician.Api;

// Applies ordered SQL migration files once, recording their names in the same
// transaction as their schema changes so a failed migration cannot be half recorded.
public sealed class DatabaseMigrator(Database db)
{
    public async Task Migrate(string directory)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        // The transaction-level advisory lock makes concurrent API starts wait for
        // one migrator. PostgreSQL releases the lock when the transaction finishes.
        await using (var command = Database.Command(connection, """
            SELECT pg_advisory_xact_lock(72948102);
            CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
            """)) await command.ExecuteNonQueryAsync();
        // File names establish migration order and identity. An applied file is
        // skipped; future schema changes belong in a new migration file.
        foreach (var file in Directory.GetFiles(directory, "*.sql").Order())
        {
            var name = Path.GetFileName(file);
            await using var exists = Database.Command(connection, "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE name=$1)", name);
            if ((bool)(await exists.ExecuteScalarAsync())!) continue;
            await using var migration = Database.Command(connection, await File.ReadAllTextAsync(file));
            await migration.ExecuteNonQueryAsync();
            await using var record = Database.Command(connection, "INSERT INTO schema_migrations(name) VALUES($1)", name);
            await record.ExecuteNonQueryAsync();
        }
        await transaction.CommitAsync();
    }
}
