using Microsoft.AspNetCore.Identity;
using Npgsql;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ElakarTechnician.Api;

// Separate administrator authentication with its own tables, request identity
// and cookie. Shares the token hash function, never the provider session realm.
public sealed partial class AdminSessionService(Database db)
{
    public const string CookieName = "elakar_admin_session";
    private static readonly PasswordHasher<string> Hasher = new();
    private static readonly string DummyHash = Hasher.HashPassword("unknown-admin", "unusable-admin-password");
    [GeneratedRegex("^[a-z0-9][a-z0-9._-]{2,63}$")]
    private static partial Regex UsernamePattern();
    public static string Username(string? value)
    {
        var username = (value ?? "").Trim().ToLowerInvariant();
        if (!UsernamePattern().IsMatch(username)) throw new ApiError(400, "invalid_username");
        return username;
    }
    public static AdminUser Current(HttpContext ctx) => ctx.Items["adminUser"] as AdminUser ?? throw new ApiError(401, "admin_session_expired");
    // A bootstrap login can inspect its session, but content writes stay blocked
    // until the initial generated password has been replaced.
    public static AdminUser RequireWrite(HttpContext ctx)
    {
        var user = Current(ctx);
        if (user.MustChangePassword) throw new ApiError(403, "password_change_required");
        return user;
    }
    // Resolve admin credentials only on admin routes. Stored SHA-256 token hashes
    // and expiry determine identity; a provider token cannot match this separate store.
    public async Task Authenticate(HttpContext ctx)
    {
        if (!ctx.Request.Path.StartsWithSegments("/api/admin")) return;
        var bearer = ctx.Request.Headers.Authorization.ToString();
        var token = bearer.StartsWith("Bearer ", StringComparison.Ordinal) ? bearer[7..] : ctx.Request.Cookies[CookieName];
        if (string.IsNullOrEmpty(token) || token.Length > 256) return;
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT a.id,a.username,a.must_change_password FROM admin_sessions s
            JOIN admin_users a ON a.id=s.admin_id WHERE s.token_hash=$1 AND s.expires_at>now()
            """, SessionService.Hash(token));
        await using var reader = await command.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            ctx.Items["adminUser"] = new AdminUser(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2));
            ctx.Items["adminSessionHash"] = SessionService.Hash(token);
        }
    }
    private static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    // Use the caller's existing account transaction when replacing sessions.
    // Only token hashes are stored; the raw token is returned/cookied after commit.
    private static async Task Store(NpgsqlConnection connection, Guid id, string token)
    {
        await using (var clean = Database.Command(connection, "DELETE FROM admin_sessions WHERE expires_at<now()")) await clean.ExecuteNonQueryAsync();
        await using var insert = Database.Command(connection, "INSERT INTO admin_sessions(token_hash,admin_id,expires_at) VALUES($1,$2,now()+interval '12 hours')", SessionService.Hash(token), id);
        await insert.ExecuteNonQueryAsync();
    }
    private static AdminSessionResponse Response(HttpContext ctx, AdminUser user, string token)
    {
        var native = ctx.Request.Headers["X-Elakar-Client"] == "native";
        if (!native) ctx.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = ctx.Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api/admin",
            MaxAge = TimeSpan.FromHours(12)
        });
        return new(user.Id, user.Username, user.MustChangePassword, native ? token : null);
    }
    // Lock the admin account while verifying/rehashing and issuing a session.
    // Password rotation takes the same lock, preventing competing login/rotation writes.
    public async Task<AdminSessionResponse> Login(string? rawUsername, string? password, HttpContext ctx)
    {
        var username = (rawUsername ?? "").Trim().ToLowerInvariant();
        if (password is null || password.Length > 128 || username.Length > 64) throw new ApiError(401, "invalid_credentials");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync();
        AdminUser? user = null;
        string hash = DummyHash;
        await using (var command = Database.Command(connection, "SELECT id,username,must_change_password,password_hash FROM admin_users WHERE username=$1 FOR UPDATE", username))
        await using (var reader = await command.ExecuteReaderAsync())
            if (await reader.ReadAsync())
            {
                user = new(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2));
                hash = reader.GetString(3);
            }
        var verified = Hasher.VerifyHashedPassword(username, hash, password);
        if (user is null || verified == PasswordVerificationResult.Failed) throw new ApiError(401, "invalid_credentials");
        if (verified == PasswordVerificationResult.SuccessRehashNeeded)
        {
            await using var rehash = Database.Command(connection, "UPDATE admin_users SET password_hash=$2 WHERE id=$1", user.Id, Hasher.HashPassword(username, password));
            await rehash.ExecuteNonQueryAsync();
        }
        var token = NewToken();
        await Store(connection, user.Id, token);
        await tx.CommitAsync();
        return Response(ctx, user, token);
    }
    // Changing a password locks the account, verifies the current password/session,
    // revokes every old session and issues one replacement in the same transaction.
    public async Task<AdminSessionResponse> Password(string? currentPassword, string? newPassword, HttpContext ctx)
    {
        var user = Current(ctx);
        Rules.Password(newPassword);
        if (currentPassword is null || currentPassword.Length > 128 || currentPassword == newPassword) throw new ApiError(400, "invalid_password");
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync();
        string hash;
        await using (var read = Database.Command(connection, "SELECT password_hash FROM admin_users WHERE id=$1 FOR UPDATE", user.Id))
            hash = (string)(await read.ExecuteScalarAsync())!;
        if (Hasher.VerifyHashedPassword(user.Username, hash, currentPassword) == PasswordVerificationResult.Failed)
            throw new ApiError(401, "invalid_credentials");
        // Recheck the requesting session after the account lock. A password
        // rotation in a competing request must not revive a revoked session.
        await using (var active = Database.Command(connection, "SELECT EXISTS(SELECT 1 FROM admin_sessions WHERE token_hash=$1 AND admin_id=$2 AND expires_at>now())", ctx.Items["adminSessionHash"], user.Id))
            if (!(bool)(await active.ExecuteScalarAsync())!) throw new ApiError(401, "admin_session_expired");
        await using (var update = Database.Command(connection, "UPDATE admin_users SET password_hash=$2,must_change_password=false WHERE id=$1", user.Id, Hasher.HashPassword(user.Username, newPassword!)))
            await update.ExecuteNonQueryAsync();
        await using (var revoke = Database.Command(connection, "DELETE FROM admin_sessions WHERE admin_id=$1", user.Id))
            await revoke.ExecuteNonQueryAsync();
        var token = NewToken();
        await Store(connection, user.Id, token);
        await tx.CommitAsync();
        return Response(ctx, user with { MustChangePassword = false }, token);
    }
    public async Task Logout(HttpContext ctx)
    {
        Current(ctx);
        await db.Execute("DELETE FROM admin_sessions WHERE token_hash=$1", ctx.Items["adminSessionHash"]);
        ctx.Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/api/admin", Secure = ctx.Request.IsHttps, SameSite = SameSiteMode.Lax });
    }
    // Local CLI-only account creation writes a generated initial password to a
    // new credentials file. Roll back the account and remove the newly written file
    // if this operation fails; there is no public administrator registration route.
    public async Task Bootstrap(string username, string output)
    {
        username = Username(username);
        if (!Path.IsPathFullyQualified(output)) throw new InvalidOperationException("Credentials file must be an absolute path.");
        if (File.Exists(output)) throw new InvalidOperationException("Credentials file already exists; choose a new ignored local path.");
        var folder = Path.GetDirectoryName(output)!;
        Directory.CreateDirectory(folder);
        var password = Convert.ToBase64String(RandomNumberGenerator.GetBytes(30)) + "!a9";
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var tx = await connection.BeginTransactionAsync();
        await using (var insert = Database.Command(connection, "INSERT INTO admin_users(id,username,password_hash,must_change_password) VALUES($1,$2,$3,true)", Guid.NewGuid(), username, Hasher.HashPassword(username, password)))
            await insert.ExecuteNonQueryAsync();
        // FileMode.CreateNew avoids overwriting somebody else's credentials.
        // Never put the generated password in command arguments, logs or stdout.
        bool written = false;
        try
        {
            await using (var file = new FileStream(output, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                written = true;
                await JsonSerializer.SerializeAsync(file, new { username, password, mustChangePassword = true });
                await file.FlushAsync();
            }
            await tx.CommitAsync();
        }
        catch
        {
            if (written) File.Delete(output);
            throw;
        }
    }
}
