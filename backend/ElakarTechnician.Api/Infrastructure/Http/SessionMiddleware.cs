namespace ElakarTechnician.Api;

// Checks write origins, then resolves provider and administrator credentials
// into separate request-local identities before endpoint handlers run.
public sealed class SessionMiddleware(RequestDelegate next, IConfiguration configuration)
{
    public async Task InvokeAsync(HttpContext context, SessionService providers, AdminSessionService admins)
    {
        RequireAllowedWriteOrigin(context);
        // Authentication only attaches a known identity. Protected endpoints still
        // call Current or RequireWrite to reject guests in the appropriate account realm.
        await providers.Authenticate(context);
        await admins.Authenticate(context);
        await next(context);
    }

    private void RequireAllowedWriteOrigin(HttpContext context)
    {
        // A custom header plus the origin allowlist prevents cookie-based CSRF.
        // Read requests do not change state. Native clients send bearer credentials
        // and bypass the browser-origin rule using their explicit client header.
        if (!context.Request.Path.StartsWithSegments("/api") || context.Request.Method is "GET" or "HEAD" or "OPTIONS"
            || context.Request.Headers["X-Elakar-Client"] == "native") return;
        var origins = configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
        if (context.Request.Headers["X-Elakar-Client"] != "web" || !origins.Contains(context.Request.Headers.Origin.ToString()))
            throw new ApiError(403, "invalid_origin");
    }
}
