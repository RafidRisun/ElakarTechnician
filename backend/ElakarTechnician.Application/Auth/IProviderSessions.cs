namespace ElakarTechnician.Application.Auth;

public interface IProviderSessions
{
    Task<Guid?> FindActive(string tokenHash, CancellationToken cancellationToken);
    Task Revoke(string tokenHash);
}
