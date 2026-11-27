using ElakarTechnician.Application.Auth;
using ElakarTechnician.Domain.Auth;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Auth;

internal sealed class PostgresProviderSessions(ElakarDbContext db) : IProviderSessions
{
    public Task<Guid?> FindActive(string tokenHash, CancellationToken cancellationToken) =>
        db.Sessions.AsNoTracking()
            .Where(session => session.TokenHash == tokenHash && session.ExpiresAt > DateTime.UtcNow)
            .Select(session => (Guid?)session.ProviderId)
            .SingleOrDefaultAsync(cancellationToken);

    public async Task Revoke(string tokenHash) =>
        await db.Sessions.Where(session => session.TokenHash == tokenHash).ExecuteDeleteAsync();

    // The caller already holds the provider row lock in its login or signup transaction.
    internal static async Task Store(NpgsqlConnection connection, Guid providerId, string token)
    {
        await using var cleanup = Database.Command(connection, "DELETE FROM sessions WHERE expires_at<now()");
        await cleanup.ExecuteNonQueryAsync();
        await using var insert = Database.Command(connection,
            "INSERT INTO sessions(token_hash,provider_id,expires_at) VALUES($1,$2,now()+interval '30 days')",
            SessionToken.Hash(token), providerId);
        await insert.ExecuteNonQueryAsync();
    }
}
