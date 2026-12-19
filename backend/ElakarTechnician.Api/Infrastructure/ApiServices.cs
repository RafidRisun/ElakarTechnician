using ElakarTechnician.Application.Providers;
using ElakarTechnician.Application.Maps;
using ElakarTechnician.Infrastructure.Files;
using ElakarTechnician.Infrastructure.Persistence;
using ElakarTechnician.Infrastructure.Providers;
using ElakarTechnician.Infrastructure.Learning;
using ElakarTechnician.Infrastructure.Maps;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

namespace ElakarTechnician.Api;

// Registers the shared objects that endpoint handlers request through dependency
// injection, along with cross-cutting HTTP limits and browser-origin policy.
public static class ApiServices
{
    public static void AddApplicationServices(this WebApplicationBuilder builder)
    {
        var connection = builder.Configuration.GetConnectionString("Database");
        if (string.IsNullOrWhiteSpace(connection))
            throw new InvalidOperationException("Start the app with Docker Compose or set ConnectionStrings__Database. See README.md.");
        builder.Services.AddElakarPersistence(connection);
        builder.Services.AddScoped(_ => new ProviderReadMode(
            BadgePaymentMode.IsManual(builder.Configuration), PhoneVerificationMode.IsSms(builder.Configuration)));
        builder.Services.AddScoped(_ => new ApiConfigResponse(builder.Configuration["Maps:TileUrl"],
            builder.Configuration.GetValue<bool>("Demo:Enabled"),
            BadgePaymentMode.IsManual(builder.Configuration) ? "manual" : "demo",
            PhoneVerificationMode.Name(builder.Configuration)));
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddScoped<UpdateProfile>();
        builder.Services.AddScoped<UpdateProfilePhoto>();
        builder.Services.AddScoped<FindNearbyProviders>();
        builder.Services.AddSingleton<IProfilePhotoFiles>(_ => new ProfilePhotoStorage(builder.Environment.WebRootPath));
        builder.Services.AddControllers(options => options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true)
            .ConfigureApiBehaviorOptions(options =>
            {
                options.SuppressMapClientErrors = true;
                options.InvalidModelStateResponseFactory = _ => new BadRequestResult();
            });
        builder.Services.AddSingleton<Database>();
        builder.AddProviderIdentity();
        builder.Services.AddCourseAdminFeature(builder.Environment.WebRootPath);
        builder.Services.AddLearningFeature(builder.Configuration);
        builder.Services.AddAiLearning(builder.Environment.WebRootPath);
        // These services must be shared within this process: their semaphores and
        // next-request times coordinate all calls to each external place service.
        builder.Services.AddSingleton<IGeocoder, Geocoder>();
        builder.Services.AddSingleton<IPlaceSuggestions, PlaceSuggestions>();
        builder.Services.AddHttpClient();
        builder.Services.AddMemoryCache();
        // Credentialed browser requests are allowed only from configured origins.
        // SessionMiddleware separately checks write origins before changing data.
        builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
            .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
            .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
        // Limits are partitioned by remote IP. Authentication has a smaller budget
        // than ordinary API requests, and a full window rejects instead of queueing.
        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
            options.AddPolicy("pdf-upload", context => RateLimitPartition.GetConcurrencyLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new ConcurrencyLimiterOptions { PermitLimit = 4, QueueLimit = 0 }));
            options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
            options.AddPolicy("api", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 180, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
        });
        builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 5 * 1024 * 1024);
    }
}
