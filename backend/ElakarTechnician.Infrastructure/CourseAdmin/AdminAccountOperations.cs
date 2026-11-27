using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Domain.Auth;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

internal sealed class AdminAccountOperations(ElakarDbContext context, Database db) : IAdminAccountOperations
{
    internal static readonly PasswordHasher<string> Hasher = new();
    private static readonly string DummyHash = Hasher.HashPassword("unknown-admin", "unusable-admin-password");

    public Task<AdminIdentity?> FindSession(string token)
    {
        var hash = SessionToken.Hash(token);
        var identity = from session in context.AdminSessions.AsNoTracking()
                       join admin in context.AdminUsers.AsNoTracking() on session.AdminId equals admin.Id
                       where session.TokenHash == hash && session.ExpiresAt > DateTime.UtcNow
                       select new AdminIdentity(new AdminUser(admin.Id, admin.Username, admin.MustChangePassword), hash);
        return identity.SingleOrDefaultAsync();
    }

    // Login and password rotation take the same account lock. Keep password
    // verification, optional rehashing and session issuance in one transaction.
    public async Task<AdminSignIn> SignIn(string username, string password)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        AdminUser? user = null;
        string hash = DummyHash;
        await using (var command = Database.Command(connection, """
            SELECT id, username, must_change_password, password_hash
            FROM admin_users WHERE username=$1 FOR UPDATE
            """, username))
        await using (var reader = await command.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync())
            {
                user = new(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2));
                hash = reader.GetString(3);
            }
        }

        var verified = Hasher.VerifyHashedPassword(username, hash, password);
        if (user is null || verified == PasswordVerificationResult.Failed)
            throw new ApiError(401, "invalid_credentials");
        if (verified == PasswordVerificationResult.SuccessRehashNeeded)
        {
            await using var rehash = Database.Command(connection,
                "UPDATE admin_users SET password_hash=$2 WHERE id=$1", user.Id, Hasher.HashPassword(username, password));
            await rehash.ExecuteNonQueryAsync();
        }

        var token = await StoreNewSession(connection, user.Id);
        await transaction.CommitAsync();
        return new(user, token);
    }

    public async Task<AdminSignIn> ChangePassword(AdminIdentity identity, string currentPassword, string newPassword)
    {
        var user = identity.User;
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        string hash;
        await using (var account = Database.Command(connection, "SELECT password_hash FROM admin_users WHERE id=$1 FOR UPDATE", user.Id))
            hash = await account.ExecuteScalarAsync() as string ?? throw new ApiError(401, "admin_session_expired");
        if (Hasher.VerifyHashedPassword(user.Username, hash, currentPassword) == PasswordVerificationResult.Failed)
            throw new ApiError(401, "invalid_credentials");

        // Recheck the requesting session after acquiring the same account lock
        // as sign-in. A competing password change may have already revoked it.
        await using (var active = Database.Command(connection, """
            SELECT EXISTS(SELECT 1 FROM admin_sessions WHERE token_hash=$1 AND admin_id=$2 AND expires_at>now())
            """, identity.SessionHash, user.Id))
            if (!(bool)(await active.ExecuteScalarAsync())!) throw new ApiError(401, "admin_session_expired");
        await using (var update = Database.Command(connection, """
            UPDATE admin_users SET password_hash=$2, must_change_password=false WHERE id=$1
            """, user.Id, Hasher.HashPassword(user.Username, newPassword)))
            await update.ExecuteNonQueryAsync();
        await using (var revoke = Database.Command(connection, "DELETE FROM admin_sessions WHERE admin_id=$1", user.Id))
            await revoke.ExecuteNonQueryAsync();

        var token = await StoreNewSession(connection, user.Id);
        await transaction.CommitAsync();
        return new(user with { MustChangePassword = false }, token);
    }

    public Task RevokeSession(string sessionHash) => context.AdminSessions
        .Where(session => session.TokenHash == sessionHash)
        .ExecuteDeleteAsync();

    private static async Task<string> StoreNewSession(NpgsqlConnection connection, Guid id)
    {
        var token = SessionToken.Create();
        await using (var clean = Database.Command(connection, "DELETE FROM admin_sessions WHERE expires_at<now()"))
            await clean.ExecuteNonQueryAsync();
        await using var insert = Database.Command(connection, """
            INSERT INTO admin_sessions(token_hash, admin_id, expires_at) VALUES($1,$2,now()+interval '12 hours')
            """, SessionToken.Hash(token), id);
        await insert.ExecuteNonQueryAsync();
        return token;
    }
}
