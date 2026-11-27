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
        api.MapPost("/auth/phone-verification/send", (SendPhoneCodeRequest request, HttpContext context, PhoneVerification verification) =>
            verification.SendSignup(request.Phone, context.RequestAborted)).RequireRateLimiting("auth");
        api.MapPost("/auth/password-reset/send", (SendPhoneCodeRequest request, HttpContext context, PhoneVerification verification) =>
            verification.SendPasswordReset(request.Phone, context.RequestAborted)).RequireRateLimiting("auth");
        api.MapPost("/auth/password-reset/confirm", async (ResetPasswordRequest request, AuthWorkflows auth) =>
        {
            await auth.ResetPassword(request);
            return Results.NoContent();
        }).RequireRateLimiting("auth");
        api.MapPost("/me/phone-verification/send", (HttpContext context, PhoneVerification verification) =>
            verification.SendAccount(SessionService.Current(context), context.RequestAborted)).RequireRateLimiting("auth");
        api.MapPost("/me/phone-verification/confirm", async (ConfirmPhoneRequest request, HttpContext context, PhoneVerification verification, ProviderQueries providers) =>
        {
            var providerId = SessionService.Current(context);
            await verification.ConfirmAccount(providerId, request);
            return await providers.GetProfile(providerId);
        }).RequireRateLimiting("auth");
        api.MapPost("/auth/logout", async (HttpContext context, SessionService sessions) =>
        {
            await sessions.Revoke(context);
            return Results.NoContent();
        });
    }
}
