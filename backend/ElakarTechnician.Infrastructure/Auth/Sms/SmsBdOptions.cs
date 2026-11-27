namespace ElakarTechnician.Infrastructure.Auth.Sms;

// Do not make this a record: generated diagnostic text must not print the key.
public sealed class SmsBdOptions
{
    public bool Enabled { get; set; }
    public string? ApiKey { get; set; }
    public string? VerificationKey { get; set; }
}
