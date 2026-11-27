using ElakarTechnician.Application.Auth;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Domain.Auth;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Auth;

internal sealed class PostgresProviderCredentials(Database db, ElakarDbContext context, PhoneVerification verification)
    : IProviderCredentials, IDemoProviderVerification
{
    private static readonly PasswordHasher<string> Hasher = new();
    private static readonly string DummyHash = Hasher.HashPassword("unknown", "unusable-dummy-password");

    public async Task<ProviderSessionGrant> Register(NewProvider provider, PhoneProof? proof)
    {
        var providerId = Guid.NewGuid();
        var token = SessionToken.Create();
        async Task InsertProvider(NpgsqlConnection connection)
        {
            await using var insert = Database.Command(connection, """
                INSERT INTO providers(id,phone,password_hash,name,service,area,location,present_address,permanent_address,workshop_address,gender,date_of_birth,phone_verified_at)
                VALUES($1,$2,$3,$4,$5,$6,ST_SetSRID(ST_MakePoint($7,$8),4326)::geography,$9,$10,$11,$12,$13::date,
                    CASE WHEN $14 THEN statement_timestamp() END)
                """, providerId, provider.Phone, Hasher.HashPassword(provider.Phone, provider.Password),
                provider.Name, provider.Service, provider.Area, provider.Longitude, provider.Latitude,
                provider.PresentAddress, provider.PermanentAddress, provider.WorkshopAddress, provider.Gender,
                provider.DateOfBirth, proof is not null);
            await insert.ExecuteNonQueryAsync();
            await PostgresProviderSessions.Store(connection, providerId, token);
        }

        if (proof is not null)
        {
            await verification.ConfirmSignup(provider.Phone, proof.ChallengeId, proof.Code, InsertProvider);
        }
        else
        {
            await using var connection = await db.Source.OpenConnectionAsync();
            await using var transaction = await connection.BeginTransactionAsync();
            await InsertProvider(connection);
            await transaction.CommitAsync();
        }

        return new(providerId, token);
    }

    public async Task<ProviderSessionGrant> Login(string phone, string password)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = Database.Command(connection,
            "SELECT id,password_hash FROM providers WHERE phone=$1 FOR UPDATE", phone);
        Guid? providerId = null;
        var passwordHash = DummyHash;
        await using (var reader = await command.ExecuteReaderAsync())
        {
            if (await reader.ReadAsync())
            {
                providerId = reader.GetGuid(0);
                passwordHash = reader.GetString(1);
            }
        }

        // A missing account still goes through password hashing to reduce timing differences.
        var verified = Hasher.VerifyHashedPassword(phone, passwordHash, password);
        if (providerId is null || verified == PasswordVerificationResult.Failed)
            throw new ApiError(401, "invalid_credentials");
        if (verified == PasswordVerificationResult.SuccessRehashNeeded)
        {
            await using var upgrade = Database.Command(connection, "UPDATE providers SET password_hash=$1 WHERE id=$2",
                Hasher.HashPassword(phone, password), providerId.Value);
            await upgrade.ExecuteNonQueryAsync();
        }

        var token = SessionToken.Create();
        await PostgresProviderSessions.Store(connection, providerId.Value, token);
        await transaction.CommitAsync();
        return new(providerId.Value, token);
    }

    public Task ResetPassword(string phone, string newPassword, PhoneProof proof) =>
        verification.ConfirmPasswordReset(phone, proof.ChallengeId, proof.Code, async (connection, providerId) =>
        {
            await using var update = Database.Command(connection, "UPDATE providers SET password_hash=$1 WHERE id=$2",
                Hasher.HashPassword(phone, newPassword), providerId);
            await update.ExecuteNonQueryAsync();
            await using var revoke = Database.Command(connection, "DELETE FROM sessions WHERE provider_id=$1", providerId);
            await revoke.ExecuteNonQueryAsync();
        });

    public async Task SetDemoVerified(Guid providerId) =>
        await context.Providers.Where(provider => provider.Id == providerId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(provider => provider.DemoVerified, true));
}
