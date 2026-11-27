using System.Security.Cryptography;
using System.Text.Json;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Domain.CourseAdmin;
using ElakarTechnician.Infrastructure.Persistence;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

internal sealed class AdminBootstrap(Database db) : IAdminBootstrap
{
    // CLI-only provisioning. Commit the account after writing credentials to a new file.
    public async Task Bootstrap(string username, string output)
    {
        username = AdminRules.NormalizeUsername(username);
        if (!AdminRules.IsValidUsername(username)) throw new ApiError(400, "invalid_username");
        if (!Path.IsPathFullyQualified(output)) throw new InvalidOperationException("Credentials file must be an absolute path.");
        if (File.Exists(output)) throw new InvalidOperationException("Credentials file already exists; choose a new ignored local path.");
        Directory.CreateDirectory(Path.GetDirectoryName(output)!);

        var password = Convert.ToBase64String(RandomNumberGenerator.GetBytes(30)) + "!a9";
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using (var insert = Database.Command(connection, """
            INSERT INTO admin_users(id, username, password_hash, must_change_password) VALUES($1,$2,$3,true)
            """, Guid.NewGuid(), username, AdminAccountOperations.Hasher.HashPassword(username, password)))
            await insert.ExecuteNonQueryAsync();

        var written = false;
        try
        {
            await using (var file = new FileStream(output, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                written = true;
                await JsonSerializer.SerializeAsync(file, new { username, password, mustChangePassword = true });
                await file.FlushAsync();
            }
            await transaction.CommitAsync();
        }
        catch
        {
            if (written) File.Delete(output);
            throw;
        }
    }
}
