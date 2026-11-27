using ElakarTechnician.Application.Auth;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Domain.Auth;
namespace ElakarTechnician.Api;

// Reads provider credentials from HTTP and attaches the authenticated identity
// to the current request. Session persistence is behind the Application port.
public sealed class SessionService(IProviderSessions sessions)
{
    public const string CookieName = "elakar_session";
    // Protected provider routes take the account ID from middleware, never from
    // a client-supplied provider ID in a request body or URL.
    public static Guid Current(HttpContext context) => context.Items["providerId"] is Guid id ? id : throw new ApiError(401, "session_expired");
    // Prefer an explicit bearer token, otherwise use the browser cookie. A valid
    // unexpired lookup attaches the identity and hash to this request only.
    public async Task Authenticate(HttpContext context)
    {
        var bearer = context.Request.Headers.Authorization.ToString();
        var token = bearer.StartsWith("Bearer ", StringComparison.Ordinal) ? bearer[7..] : context.Request.Cookies[CookieName];
        if (string.IsNullOrEmpty(token) || token.Length > 256) return;
        var hash = SessionToken.Hash(token);
        var id = await sessions.FindActive(hash, context.RequestAborted);
        if (id is not null)
        {
            context.Items["providerId"] = id.Value;
            context.Items["sessionHash"] = hash;
        }
    }
    // Expose the token only after the transaction commits.
    public static string? Deliver(string token, HttpContext context)
    {
        if (context.Request.Headers["X-Elakar-Client"] == "native") return token;
        context.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = context.Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api",
            MaxAge = TimeSpan.FromDays(30)
        });
        return null;
    }
    // Logout deletes only the requesting session and clears the provider cookie.
    // Other sessions for this provider are not selected by this operation.
    public async Task Revoke(HttpContext context)
    {
        if (context.Items["sessionHash"] is string hash) await sessions.Revoke(hash);
        context.Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/api", Secure = context.Request.IsHttps, SameSite = SameSiteMode.Lax });
    }
}
