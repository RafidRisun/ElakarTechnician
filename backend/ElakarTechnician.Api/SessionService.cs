using System.Security.Cryptography;
using Npgsql;
namespace ElakarTechnician.Api;

public sealed class SessionService(Database db)
{
    public const string CookieName="elakar_session";
    public static string Hash(string value)=>Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(value)));
    public static Guid Current(HttpContext context)=>context.Items["providerId"] is Guid id ? id : throw new ApiError(401,"session_expired");
    public async Task Authenticate(HttpContext context)
    {
        var bearer=context.Request.Headers.Authorization.ToString();
        var token=bearer.StartsWith("Bearer ",StringComparison.Ordinal) ? bearer[7..] : context.Request.Cookies[CookieName];
        if(string.IsNullOrEmpty(token) || token.Length>256)return;
        var id=await db.Scalar<Guid?>("SELECT provider_id FROM sessions WHERE token_hash=$1 AND expires_at>now()",Hash(token));
        if(id is not null){ context.Items["providerId"]=id.Value;context.Items["sessionHash"]=Hash(token);}
    }
    public async Task<string?> Create(Guid id,HttpContext context)
    {
        var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        await db.Execute("DELETE FROM sessions WHERE expires_at<now()");
        await db.Execute("INSERT INTO sessions(token_hash,provider_id,expires_at) VALUES($1,$2,now()+interval '30 days')",Hash(token),id);
        if(context.Request.Headers["X-Elakar-Client"]=="native")return token;
        context.Response.Cookies.Append(CookieName,token,new CookieOptions {
            HttpOnly=true,Secure=context.Request.IsHttps,SameSite=SameSiteMode.Lax,Path="/api",MaxAge=TimeSpan.FromDays(30)
        });
        return null;
    }
    public async Task Revoke(HttpContext context)
    {
        if(context.Items["sessionHash"] is string hash)await db.Execute("DELETE FROM sessions WHERE token_hash=$1",hash);
        context.Response.Cookies.Delete(CookieName,new CookieOptions {Path="/api",Secure=context.Request.IsHttps,SameSite=SameSiteMode.Lax});
    }
}
