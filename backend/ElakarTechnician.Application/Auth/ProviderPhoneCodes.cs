using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Providers;

namespace ElakarTechnician.Application.Auth;

public sealed record PhoneChallengeResponse(Guid ChallengeId, DateTime ExpiresAt, DateTime ResendAt, string Delivery);

public interface IProviderPhoneVerification
{
    Task<PhoneChallengeResponse> SendSignup(string phone, CancellationToken cancellationToken);
    Task<PhoneChallengeResponse> SendAccount(Guid providerId, CancellationToken cancellationToken);
    Task<PhoneChallengeResponse> SendPasswordReset(string phone, CancellationToken cancellationToken);
    Task ConfirmAccount(Guid providerId, PhoneProof proof);
}

public sealed class ProviderPhoneCodes(IProviderPhoneVerification verification, IProfileReader profiles)
{
    public Task<PhoneChallengeResponse> SendSignup(string? phone, CancellationToken cancellationToken) =>
        verification.SendSignup(Destination(phone), cancellationToken);

    public Task<PhoneChallengeResponse> SendAccount(Guid providerId, CancellationToken cancellationToken) =>
        verification.SendAccount(providerId, cancellationToken);

    public Task<PhoneChallengeResponse> SendPasswordReset(string? phone, CancellationToken cancellationToken) =>
        verification.SendPasswordReset(Destination(phone), cancellationToken);

    public async Task<ProfileView> ConfirmAccount(Guid providerId, PhoneProof proof)
    {
        await verification.ConfirmAccount(providerId, proof);
        return await profiles.Read(providerId, CancellationToken.None);
    }

    public static string Destination(string? rawPhone)
    {
        var phone = Rules.Phone(rawPhone);
        if (!phone.All(char.IsAsciiDigit)) throw new ApiError(400, "invalid_phone");
        return phone;
    }
}
