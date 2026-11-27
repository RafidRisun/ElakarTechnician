namespace ElakarTechnician.Application.Auth;

// Accepted means the gateway accepted a submission, not that a handset received it.
// Unknown may already have spent credit: workflows must not blindly retry it.
public enum SmsSendStatus { Disabled, Accepted, Rejected, Unknown }
public sealed record SmsSendResult(SmsSendStatus Status, string? RequestId = null, int? ProviderErrorCode = null);

public interface ISmsSender
{
    Task<SmsSendResult> SendAsync(string phone, string message, CancellationToken cancellationToken = default);
}
