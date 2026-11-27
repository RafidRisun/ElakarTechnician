using ElakarTechnician.Application.Common;
using ElakarTechnician.Domain.CourseAdmin;

namespace ElakarTechnician.Application.CourseAdmin;

public sealed record AdminUser(Guid Id, string Username, bool MustChangePassword);
public sealed record AdminIdentity(AdminUser User, string SessionHash);
public sealed record AdminSignIn(AdminUser User, string Token);

public interface IAdminAccountOperations
{
    Task<AdminIdentity?> FindSession(string token);
    Task<AdminSignIn> SignIn(string username, string password);
    Task<AdminSignIn> ChangePassword(AdminIdentity identity, string currentPassword, string newPassword);
    Task RevokeSession(string sessionHash);
}

public interface IAdminBootstrap
{
    Task Bootstrap(string username, string output);
}

public sealed class AdminAccess(IAdminAccountOperations accounts)
{
    public Task<AdminIdentity?> Authenticate(string? token)
    {
        return string.IsNullOrEmpty(token) || token.Length > 256
            ? Task.FromResult<AdminIdentity?>(null)
            : accounts.FindSession(token);
    }

    public Task<AdminSignIn> SignIn(string? rawUsername, string? password)
    {
        var username = AdminRules.NormalizeUsername(rawUsername);
        if (password is null || password.Length > 128 || username.Length > 64)
            throw new ApiError(401, "invalid_credentials");
        return accounts.SignIn(username, password);
    }

    public Task<AdminSignIn> ChangePassword(AdminIdentity identity, string? currentPassword, string? newPassword)
    {
        Rules.Password(newPassword);
        if (currentPassword is null || currentPassword.Length > 128 || currentPassword == newPassword)
            throw new ApiError(400, "invalid_password");
        return accounts.ChangePassword(identity, currentPassword, newPassword!);
    }

    public Task SignOut(AdminIdentity identity) => accounts.RevokeSession(identity.SessionHash);

    public static AdminUser RequireWrite(AdminIdentity identity)
    {
        if (identity.User.MustChangePassword)
            throw new ApiError(403, "password_change_required");
        return identity.User;
    }
}
