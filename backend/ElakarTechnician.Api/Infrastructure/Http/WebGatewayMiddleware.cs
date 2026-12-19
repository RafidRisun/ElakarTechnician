using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace ElakarTechnician.Api;

// Only the web deployment enables this gateway. The host nginx overwrites
// the transport scheme. Authenticate Vercel before using its client address.
public sealed class WebGatewayMiddleware
{
    private readonly RequestDelegate next;
    private readonly byte[] token;

    public WebGatewayMiddleware(RequestDelegate next, IConfiguration configuration)
    {
        this.next = next;
        var value = configuration["Proxy:EdgeToken"]!;
        if (value.Length != 64 || !value.All(Uri.IsHexDigit))
            throw new InvalidOperationException("Set a 32-byte hex token for the Vercel gateway.");
        token = Encoding.ASCII.GetBytes(value);
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var request = context.Request;
        if (request.Path == "/api/health" && HttpMethods.IsGet(request.Method))
        {
            await next(context);
            return;
        }
        var headers = request.Headers;
        if (headers["X-Forwarded-Proto"] != "https")
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }
        var value = headers["X-Elakar-Edge-Token"].ToString();
        headers.Remove("X-Elakar-Edge-Token");
        if (value.Length != token.Length ||
            !CryptographicOperations.FixedTimeEquals(token, Encoding.ASCII.GetBytes(value)) ||
            !IPAddress.TryParse(headers["X-Elakar-Client-IP"].ToString(), out var address))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }

        request.Scheme = "https";
        context.Connection.RemoteIpAddress = address;
        if (request.Path.StartsWithSegments("/api"))
            context.Response.Headers.CacheControl = "private, no-store";
        await next(context);
    }
}
