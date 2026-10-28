namespace ElakarTechnician.Api;

// Maps provider account HTTP routes to the authentication workflow. Request
// binding and status codes live here; validation and persistence live in the services.
public static class AuthEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        // Registration returns Created; both password entry routes use the stricter
        // authentication rate limit configured at startup.
        api.MapPost("/auth/register", async (RegisterRequest request, HttpContext context, AuthWorkflows auth) =>
            Results.Json(await auth.Register(request, context), statusCode: 201)).RequireRateLimiting("auth");
        api.MapPost("/auth/login", async (LoginRequest request, HttpContext context, AuthWorkflows auth) =>
            Results.Ok(await auth.Login(request, context))).RequireRateLimiting("auth");
        api.MapPost("/auth/logout", async (HttpContext context, SessionService sessions) =>
        {
            await sessions.Revoke(context);
            return Results.NoContent();
        });
    }
}
