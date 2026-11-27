using System.Security.Cryptography;
using System.Text;
using Npgsql;

using ElakarTechnician.Application.Common;
using ElakarTechnician.Infrastructure.Persistence;

namespace ElakarTechnician.Infrastructure.Auth;

internal sealed record PhoneChallengeTarget(string Purpose, string Phone, Guid? ProviderId)
{
    public const string Signup = "signup", Account = "account", PasswordReset = "password_reset";
    public bool IsReset => Purpose == PasswordReset;
    public bool CanDispatch => !IsReset || ProviderId.HasValue;

    // Preserve the digest format of existing signup and account codes.
    public byte[] CodeMac(byte[] key, Guid id, string code) =>
        HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{id:N}:{Purpose}:{Phone}:{ProviderId:N}:{code}"));
}

internal static class PhoneVerificationChallenges
{
    public const int SendLimit = 5;
    // Use disjoint PostgreSQL advisory-lock namespaces for a phone and the
    // app-wide budget. Both work across API instances and release on transaction end.
    public static async Task LockPhone(NpgsqlConnection connection, string phone)
    {
        await using var command = Database.Command(connection,
            "SELECT pg_advisory_xact_lock(194731, hashtext($1))", phone);
        await command.ExecuteNonQueryAsync();
    }

    public static async Task<PhoneChallengeTarget> ResolveRecipient(NpgsqlConnection connection, PhoneChallengeTarget target)
    {
        await using var command = Database.Command(connection,
            "SELECT id, phone_verified_at IS NOT NULL FROM providers WHERE phone=$1 FOR UPDATE", target.Phone);
        await using var reader = await command.ExecuteReaderAsync();
        var exists = await reader.ReadAsync();
        if (target.IsReset)
            return target with { ProviderId = exists && reader.GetBoolean(1) ? reader.GetGuid(0) : null };
        if (target.Purpose == PhoneChallengeTarget.Signup)
        {
            if (exists) throw new ApiError(409, "already_exists");
            return target;
        }
        if (!exists || reader.GetGuid(0) != target.ProviderId) throw new ApiError(401, "session_expired");
        if (reader.GetBoolean(1)) throw new ApiError(409, "phone_already_verified");
        return target;
    }

    public static async Task<(DateTime ExpiresAt, DateTime ResendAt, bool Dispatch)> Reserve(Database db,
        Guid id, PhoneChallengeTarget target, byte[] key, string code, CancellationToken cancellationToken)
    {
        await using var connection = await db.Source.OpenConnectionAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        await LockPhone(connection, target.Phone);
        target = await ResolveRecipient(connection, target);
        await using var budgetLock = Database.Command(connection, "SELECT pg_advisory_xact_lock(194731::bigint)");
        await budgetLock.ExecuteNonQueryAsync(cancellationToken);

        // Read limits in a separate statement after acquiring the lock so a
        // waiting sender sees the previous reservation at READ COMMITTED isolation.
        await using var budget = Database.Command(connection, """
            SELECT count(*) FILTER (WHERE delivery <> 'not_sent') >= $3, count(*) FILTER (WHERE phone=$1) >= $3,
                count(*) FILTER (WHERE phone=$1 AND created_at > statement_timestamp() - interval '60 seconds') > 0
            FROM phone_verification_challenges
            WHERE created_at > statement_timestamp() - interval '30 minutes'
              AND (delivery <> 'not_sent' OR (phone=$1 AND $2))
            """, target.Phone, target.IsReset, SendLimit);
        await using (var reader = await budget.ExecuteReaderAsync(cancellationToken))
        {
            await reader.ReadAsync(cancellationToken);
            if (reader.GetBoolean(0) || reader.GetBoolean(1)) throw new ApiError(429, "otp_send_limit");
            if (reader.GetBoolean(2)) throw new ApiError(429, "otp_cooldown");
        }

        await using var cleanup = Database.Command(connection, """
            DELETE FROM phone_verification_challenges
            WHERE created_at <= statement_timestamp() - interval '30 minutes' AND expires_at <= statement_timestamp()
            """);
        await cleanup.ExecuteNonQueryAsync(cancellationToken);
        await using var supersede = Database.Command(connection, """
            UPDATE phone_verification_challenges SET superseded_at=statement_timestamp()
            WHERE phone=$1 AND purpose=$2 AND consumed_at IS NULL AND superseded_at IS NULL
            """, target.Phone, target.Purpose);
        await supersede.ExecuteNonQueryAsync(cancellationToken);
        await using var insert = Database.Command(connection, """
            INSERT INTO phone_verification_challenges(id, purpose, phone, provider_id, code_mac, delivery)
            VALUES ($1, $2, $3, $4::uuid, $5, $6)
            RETURNING expires_at, created_at + interval '60 seconds'
            """, id, target.Purpose, target.Phone, target.ProviderId, target.CodeMac(key, id, code), target.CanDispatch ? "pending" : "not_sent");
        (DateTime ExpiresAt, DateTime ResendAt) times;
        await using (var reader = await insert.ExecuteReaderAsync(cancellationToken))
        {
            await reader.ReadAsync(cancellationToken);
            times = (reader.GetDateTime(0), reader.GetDateTime(1));
        }
        await transaction.CommitAsync(cancellationToken);
        return (times.ExpiresAt, times.ResendAt, target.CanDispatch);
    }

    public static async Task<string?> Consume(NpgsqlConnection connection, Guid id, PhoneChallengeTarget target, byte[]? submitted)
    {
        await using var lookup = Database.Command(connection, """
            SELECT code_mac, wrong_attempts, expires_at <= statement_timestamp(),
                delivery IN ('accepted','unknown') AND (purpose <> 'password_reset' OR provider_id IS NOT NULL)
            FROM phone_verification_challenges
            WHERE id=$1 AND phone=$2 AND purpose=$3 AND provider_id IS NOT DISTINCT FROM $4::uuid
                AND consumed_at IS NULL AND superseded_at IS NULL
                AND (purpose='password_reset' OR delivery IN ('accepted','unknown'))
            FOR UPDATE
            """, id, target.Phone, target.Purpose, target.ProviderId);
        bool matches;
        int wrongAttempts;
        await using (var reader = await lookup.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) return "otp_invalid";
            if (reader.GetBoolean(2)) return "otp_expired";
            wrongAttempts = reader.GetInt32(1);
            if (wrongAttempts >= 5) return "otp_attempts_exhausted";
            matches = reader.GetBoolean(3) && submitted is not null
                && CryptographicOperations.FixedTimeEquals(reader.GetFieldValue<byte[]>(0), submitted);
        }
        if (!matches)
        {
            await using var recordGuess = Database.Command(connection,
                "UPDATE phone_verification_challenges SET wrong_attempts=wrong_attempts+1 WHERE id=$1", id);
            await recordGuess.ExecuteNonQueryAsync();
            return wrongAttempts + 1 == 5 ? "otp_attempts_exhausted" : "otp_invalid";
        }
        await using var consume = Database.Command(connection,
            "UPDATE phone_verification_challenges SET consumed_at=statement_timestamp() WHERE id=$1", id);
        await consume.ExecuteNonQueryAsync();
        return null;
    }
}
