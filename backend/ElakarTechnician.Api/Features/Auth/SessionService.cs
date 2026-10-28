using System.Security.Cryptography;
using Npgsql;
namespace ElakarTechnician.Api;

// Owns provider sessions only. Random opaque tokens identify stored sessions;
// the database stores their SHA-256 hashes rather than usable raw tokens.
public sealed class SessionService(Database db)
{
    public const string CookieName = "elakar_session";
    public static string Hash(string value) => Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(value)));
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
        var id = await db.Scalar<Guid?>("SELECT provider_id FROM sessions WHERE token_hash=$1 AND expires_at>now()", Hash(token));
        if (id is not null)
        {
            context.Items["providerId"] = id.Value;
            context.Items["sessionHash"] = Hash(token);
        }
    }
    // Create a 30-day session. Native receives the secret for SecureStore; web
    // gets an HttpOnly cookie, keeping JavaScript out of the cookie's token value.
    public async Task<string?> Create(Guid id, HttpContext context)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        await db.Execute("DELETE FROM sessions WHERE expires_at<now()");
        await db.Execute("INSERT INTO sessions(token_hash,provider_id,expires_at) VALUES($1,$2,now()+interval '30 days')", Hash(token), id);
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
        if (context.Items["sessionHash"] is string hash) await db.Execute("DELETE FROM sessions WHERE token_hash=$1", hash);
        context.Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/api", Secure = context.Request.IsHttps, SameSite = SameSiteMode.Lax });
    }
}
