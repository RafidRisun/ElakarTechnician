namespace ElakarTechnician.Api;

// HTTP adapters for the administrator realm. Provider sign-in grants no access
// here; login/password changes use the stricter authentication request limit.
public static class AdminAuthEndpoints
{
    public static void Map(RouteGroupBuilder admin)
    {
        admin.MapPost("/login", async (AdminLoginRequest request, HttpContext ctx, AdminSessionService sessions) =>
            Results.Ok(await sessions.Login(request.Username, request.Password, ctx))).RequireRateLimiting("auth");
        admin.MapGet("/session", (HttpContext ctx) => AdminSessionService.Current(ctx));
        admin.MapPost("/logout", async (HttpContext ctx, AdminSessionService sessions) =>
        {
            await sessions.Logout(ctx);
            return Results.NoContent();
        });
        admin.MapPost("/password", async (AdminPasswordRequest request, HttpContext ctx, AdminSessionService sessions) =>
            Results.Ok(await sessions.Password(request.CurrentPassword, request.NewPassword, ctx))).RequireRateLimiting("auth");
    }
}
