using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Persistence;

public sealed class DatabaseSchema(ElakarDbContext db)
{
    // Match the original migrator's lock so old and new processes serialize DDL.
    private const long SchemaLock = 72948102;
    // The clean EF migration and the complete legacy schema share this inventory.
    private const string BaselineFingerprint = "D42A80028E225EB6C0F6F030A4084CDE6412E4B084ED5630FE2A431126438B43";

    public async Task EnsureReady()
    {
        var known = db.Database.GetMigrations().ToArray();
        await db.Database.OpenConnectionAsync();
        string[] applied;
        try
        {
            applied = await ReadMigrationHistory((NpgsqlConnection)db.Database.GetDbConnection());
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
        CheckMigrationHistory(known, applied);
        if (known.Length == 0 || applied.Length != known.Length)
            throw new InvalidOperationException("The database needs a schema upgrade. Apply the approved migrations before starting the API.");
    }

    public async Task Migrate(string legacyDirectory)
    {
        await db.Database.OpenConnectionAsync();
        try
        {
            var connection = (NpgsqlConnection)db.Database.GetDbConnection();
            await using (var acquire = Database.Command(connection, "SELECT pg_advisory_lock($1)", SchemaLock))
                await acquire.ExecuteNonQueryAsync();
            try
            {
                var known = db.Database.GetMigrations().ToArray();
                var applied = await ReadMigrationHistory(connection);
                CheckMigrationHistory(known, applied);
                if (known.Length == 0)
                    throw new InvalidOperationException("No EF schema migrations are available.");

                if (applied.Length == 0)
                    await PrepareBaseline(connection, legacyDirectory, known[0]);

                await db.Database.MigrateAsync();
                // PostGIS may have been installed after Npgsql discovered database types.
                await connection.ReloadTypesAsync();
            }
            finally
            {
                await using var release = Database.Command(connection, "SELECT pg_advisory_unlock($1)", SchemaLock);
                await release.ExecuteNonQueryAsync();
            }
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    private async Task PrepareBaseline(NpgsqlConnection connection, string legacyDirectory, string initialMigration)
    {
        await using var hasHistory = Database.Command(connection, "SELECT to_regclass('public.schema_migrations') IS NOT NULL");
        if ((bool)(await hasHistory.ExecuteScalarAsync())!)
        {
            // Legacy DDL, schema checks and the new history marker commit together.
            await using var transaction = await connection.BeginTransactionAsync();
            await using (var settings = Database.Command(connection, "SET LOCAL search_path = public"))
                await settings.ExecuteNonQueryAsync();
            await LegacySchemaUpgrade.Apply(connection, legacyDirectory);
            await VerifyBaseline(connection);
            var history = db.GetService<IHistoryRepository>();
            await CreateHistoryTable(connection, history);
            await using (var mark = Database.Command(connection, history.GetInsertScript(new HistoryRow(initialMigration, ProductInfo.GetVersion()))))
                await mark.ExecuteNonQueryAsync();
            await transaction.CommitAsync();
            return;
        }

        // A schema without migration provenance requires operator review. An
        // empty database may already have the PostgreSQL PostGIS extension.
        await using var existing = Database.Command(connection, """
            SELECT EXISTS (
                SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'S')
                  AND c.relname <> '__EFMigrationsHistory'
                  AND NOT EXISTS (
                      SELECT FROM pg_depend d WHERE d.classid = 'pg_class'::regclass
                        AND d.objid = c.oid AND d.deptype = 'e'
                  )
            )
            """);
        if ((bool)(await existing.ExecuteScalarAsync())!)
            throw new InvalidOperationException("Refusing to create a database baseline over an unrecognized schema.");
        await CreateHistoryTable(connection, db.GetService<IHistoryRepository>());
    }

    private static async Task VerifyBaseline(NpgsqlConnection connection)
    {
        using var schema = typeof(DatabaseSchema).Assembly.GetManifestResourceStream(
            "ElakarTechnician.Infrastructure.Persistence.BaselineSchema.sql")
            ?? throw new InvalidOperationException("The embedded baseline schema inventory is missing.");
        using var reader = new StreamReader(schema);
        await using var inventory = Database.Command(connection, await reader.ReadToEndAsync());
        var json = (string)(await inventory.ExecuteScalarAsync())!;
        var fingerprint = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json)));
        if (fingerprint != BaselineFingerprint)
            throw new InvalidOperationException("The legacy database schema does not match the verified EF baseline. Review the schema before adopting it.");
    }

    private async Task<string[]> ReadMigrationHistory(NpgsqlConnection connection)
    {
        await using var checkPath = Database.Command(connection, "SELECT current_schema() = 'public'");
        if ((bool?)(await checkPath.ExecuteScalarAsync()) != true)
            throw new InvalidOperationException("The connection must use public as its default schema.");

        await using var exists = Database.Command(connection,
            """SELECT to_regclass('public."__EFMigrationsHistory"') IS NOT NULL""");
        return (bool)(await exists.ExecuteScalarAsync())!
            ? (await db.Database.GetAppliedMigrationsAsync()).ToArray()
            : [];
    }

    private static async Task CreateHistoryTable(NpgsqlConnection connection, IHistoryRepository history)
    {
        await using var create = Database.Command(connection, history.GetCreateIfNotExistsScript());
        await create.ExecuteNonQueryAsync();
    }

    private static void CheckMigrationHistory(string[] known, string[] applied)
    {
        if (!applied.SequenceEqual(known.Take(applied.Length), StringComparer.Ordinal))
            throw new InvalidOperationException("The database EF migration history does not match this application build.");
    }
}
