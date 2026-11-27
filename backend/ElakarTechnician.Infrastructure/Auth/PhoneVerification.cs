using System.Globalization;
using System.Security.Cryptography;
using ElakarTechnician.Application.Auth;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Infrastructure.Auth.Sms;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Auth;

internal sealed class PhoneVerification(Database db, ElakarDbContext context, PhoneCodeDelivery delivery,
    IOptions<SmsBdOptions> options, IConfiguration config, ProviderIdentityMode mode) : IProviderPhoneVerification
{
    public static bool ValidKey(string? encoded) =>
        encoded is { Length: 44 } && Convert.TryFromBase64String(encoded, stackalloc byte[32], out var bytes) && bytes == 32;

    private byte[] RequireKey()
    {
        var settings = options.Value;
        if (!mode.RequiresSms || !ValidKey(settings.VerificationKey))
            throw new ApiError(503, "otp_unavailable");
        return Convert.FromBase64String(settings.VerificationKey!);
    }

    // The provider row owns the destination on authenticated flows. All gateways,
    // code checks and budgets use the same canonical ASCII Bangladesh number.
    private async Task<string> AccountPhone(Guid providerId, CancellationToken cancellationToken) =>
        await context.Providers.AsNoTracking().Where(row => row.Id == providerId).Select(row => row.Phone)
            .SingleOrDefaultAsync(cancellationToken) ?? throw new ApiError(401, "session_expired");

    public Task<PhoneChallengeResponse> SendSignup(string phone, CancellationToken cancellationToken) =>
        Send(new(PhoneChallengeTarget.Signup, phone, null), cancellationToken);

    public async Task<PhoneChallengeResponse> SendAccount(Guid providerId, CancellationToken cancellationToken) =>
        await Send(new(PhoneChallengeTarget.Account,
            ProviderPhoneCodes.Destination(await AccountPhone(providerId, cancellationToken)), providerId), cancellationToken);

    public Task<PhoneChallengeResponse> SendPasswordReset(string phone, CancellationToken cancellationToken) =>
        Send(new(PhoneChallengeTarget.PasswordReset, phone, null), cancellationToken);

    private async Task<PhoneChallengeResponse> Send(PhoneChallengeTarget target, CancellationToken cancellationToken)
    {
        // Stopping the gateway blocks new spending immediately. A live-mode
        // user can still finish with an unexpired code while its key is present.
        if (!config.GetValue<bool>("Sms:Enabled") || !options.Value.Enabled)
            throw new ApiError(503, "otp_unavailable");
        var key = RequireKey();
        var id = Guid.NewGuid();
        var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        var reserved = await PhoneVerificationChallenges.Reserve(db, id, target, key, code, cancellationToken);
        // Recovery accepts a conditional request. Its public metadata is the
        // same even when there is no verified recipient or the gateway rejects it.
        if (target.IsReset)
        {
            if (reserved.Dispatch) delivery.QueueReset(id, target.Phone, code);
            return new(id, reserved.ExpiresAt, reserved.ResendAt, "accepted");
        }

        var result = await delivery.SendVerification(id, target.Phone, code, cancellationToken);
        if (result == SmsSendStatus.Disabled) throw new ApiError(503, "otp_unavailable");
        if (result == SmsSendStatus.Rejected) throw new ApiError(503, "otp_delivery_rejected");
        return new(id, reserved.ExpiresAt, reserved.ResendAt, result == SmsSendStatus.Accepted ? "accepted" : "unknown");
    }

    public Task ConfirmSignup(string phone, Guid? challengeId, string? code, Func<NpgsqlConnection, Task> insertProvider) =>
        Confirm(new(PhoneChallengeTarget.Signup, ProviderPhoneCodes.Destination(phone), null), challengeId, code,
            (connection, _) => insertProvider(connection));

    public async Task ConfirmAccount(Guid providerId, PhoneProof request)
    {
        var phone = ProviderPhoneCodes.Destination(await AccountPhone(providerId, CancellationToken.None));
        await Confirm(new(PhoneChallengeTarget.Account, phone, providerId), request.ChallengeId, request.Code, async (connection, _) =>
        {
            await using var update = Database.Command(connection,
                "UPDATE providers SET phone_verified_at=statement_timestamp() WHERE id=$1", providerId);
            await update.ExecuteNonQueryAsync();
        });
    }

    public Task ConfirmPasswordReset(string phone, Guid? challengeId, string? code, Func<NpgsqlConnection, Guid, Task> changePassword) =>
        Confirm(new(PhoneChallengeTarget.PasswordReset, ProviderPhoneCodes.Destination(phone), null), challengeId, code,
            (connection, target) => changePassword(connection, target.ProviderId!.Value));

    private async Task Confirm(PhoneChallengeTarget target, Guid? challengeId, string? code, Func<NpgsqlConnection, PhoneChallengeTarget, Task> onVerified)
    {
        if (challengeId is null || string.IsNullOrWhiteSpace(code)) throw new ApiError(400, "otp_required");
        var key = RequireKey();
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await PhoneVerificationChallenges.LockPhone(connection, target.Phone);
        if (target.Purpose != PhoneChallengeTarget.Signup)
            target = await PhoneVerificationChallenges.ResolveRecipient(connection, target);
        var submitted = code.Length == 6 && code.All(char.IsAsciiDigit) ? target.CodeMac(key, challengeId.Value, code) : null;
        var error = await PhoneVerificationChallenges.Consume(connection, challengeId.Value, target, submitted);
        if (error is null) await onVerified(connection, target);
        // Even an incorrect guess changes state. An error while creating/updating
        // the account rolls back both writes and leaves the valid code usable.
        await transaction.CommitAsync();
        if (error is not null) throw new ApiError(400, error);
    }
}
