namespace ElakarTechnician.Api;

// Accepted means the gateway accepted a submission, not that a handset received it.
// Unknown may already have spent credit: workflows must not blindly retry it.
public enum SmsSendStatus { Disabled, Accepted, Rejected, Unknown }
public sealed record SmsSendResult(SmsSendStatus Status, string? RequestId = null, int? ProviderErrorCode = null);

public interface ISmsSender
{
    Task<SmsSendResult> SendAsync(string phone, string message, CancellationToken cancellationToken = default);
}

// Do not make this a record: generated diagnostic text must not print the key.
public sealed class SmsBdOptions
{
    public bool Enabled { get; set; }
    public string? ApiKey { get; set; }
    public string? VerificationKey { get; set; }
}
