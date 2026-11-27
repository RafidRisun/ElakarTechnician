using Npgsql;
using System.Globalization;
namespace ElakarTechnician.Infrastructure.Persistence;

// Small PostgreSQL helpers keep SQL visible in each feature. Simple operations
// open their own connections; transactional workflows borrow Source directly.
public sealed class Database(NpgsqlDataSource source)
{
    public NpgsqlDataSource Source => source;
    // SQL uses positional placeholders ($1, $2, ...). Values are sent separately
    // as parameters, including database NULL, instead of being pasted into SQL text.
    // The caller owns this command and its existing connection/transaction.
    public static NpgsqlCommand Command(NpgsqlConnection connection, string sql, params object?[] values)
    {
        var command = new NpgsqlCommand(sql, connection);
        foreach (var value in values) command.Parameters.Add(new NpgsqlParameter { Value = value ?? DBNull.Value });
        return command;
    }
    // For one independent write, dispose the command and return the connection
    // to the pool after execution. Do not use this helper inside a larger transaction.
    public async Task<int> Execute(string sql, params object?[] values)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, sql, values);
        return await command.ExecuteNonQueryAsync();
    }
    // Read a single value, using the type's default when SQL returns no value.
    // The requested type must match the PostgreSQL result type.
    public async Task<T?> Scalar<T>(string sql, params object?[] values)
    {
        await using var connection = await source.OpenConnectionAsync();
        await using var command = Command(connection, sql, values);
        var result = await command.ExecuteScalarAsync();
        return result is null or DBNull ? default : (T)result;
    }
}
