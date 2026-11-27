using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;

namespace ElakarTechnician.Api;

// Maps the administrator session to HTTP cookies, bearer headers and request identity.
public sealed class AdminSessionService(AdminAccess access)
{
    private const string IdentityKey = "adminIdentity";
    public const string CookieName = "elakar_admin_session";

    public async Task Authenticate(HttpContext context)
    {
        if (!context.Request.Path.StartsWithSegments("/api/admin")) return;

        var authorization = context.Request.Headers.Authorization.ToString();
        var token = authorization.StartsWith("Bearer ", StringComparison.Ordinal)
            ? authorization[7..]
            : context.Request.Cookies[CookieName];
        if (await access.Authenticate(token) is { } identity)
            context.Items[IdentityKey] = identity;
    }

    public static AdminUser Current(HttpContext context) => Identity(context).User;

    public static AdminUser RequireWrite(HttpContext context) => AdminAccess.RequireWrite(Identity(context));

    public async Task<AdminSessionResponse> Login(string? username, string? password, HttpContext context) =>
        Respond(context, await access.SignIn(username, password));

    public async Task<AdminSessionResponse> Password(string? currentPassword, string? newPassword, HttpContext context) =>
        Respond(context, await access.ChangePassword(Identity(context), currentPassword, newPassword));

    public async Task Logout(HttpContext context)
    {
        await access.SignOut(Identity(context));
        context.Response.Cookies.Delete(CookieName, Cookie(context));
    }

    private static AdminIdentity Identity(HttpContext context) =>
        context.Items[IdentityKey] as AdminIdentity ?? throw new ApiError(401, "admin_session_expired");

    private static AdminSessionResponse Respond(HttpContext context, AdminSignIn session)
    {
        var native = context.Request.Headers["X-Elakar-Client"] == "native";
        if (!native)
        {
            var cookie = Cookie(context);
            cookie.HttpOnly = true;
            cookie.MaxAge = TimeSpan.FromHours(12);
            context.Response.Cookies.Append(CookieName, session.Token, cookie);
        }
        return new(session.User.Id, session.User.Username, session.User.MustChangePassword, native ? session.Token : null);
    }

    private static CookieOptions Cookie(HttpContext context) => new()
    {
        Secure = context.Request.IsHttps,
        SameSite = SameSiteMode.Lax,
        Path = "/api/admin",
    };
}
