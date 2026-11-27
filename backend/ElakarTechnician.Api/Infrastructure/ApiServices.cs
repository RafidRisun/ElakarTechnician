using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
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
            throw new InvalidOperationException("Set ConnectionStrings__Database or run scripts/start-local.ps1. See README.md.");
        // The data source owns PostgreSQL connection pooling. Singleton workflows
        // open short-lived connections per operation instead of sharing one connection.
        builder.Services.AddSingleton(NpgsqlDataSource.Create(connection));
        builder.Services.AddSingleton<Database>();
        builder.Services.AddSingleton<DatabaseMigrator>();
        builder.Services.AddSingleton<ArchiveCatalogImporter>();
        builder.Services.AddSingleton<DatabaseCourseCatalog>();
        builder.Services.AddSingleton<ICourseCatalog>(services => services.GetRequiredService<DatabaseCourseCatalog>());
        builder.Services.AddSingleton<SessionService>();
        builder.Services.AddSingleton<AdminSessionService>();
        builder.Services.AddSingleton<AuthWorkflows>();
        builder.Services.AddSingleton<PhoneCodeDelivery>();
        builder.Services.AddHostedService(services => services.GetRequiredService<PhoneCodeDelivery>());
        builder.Services.AddSingleton<PhoneVerification>();
        builder.Services.AddSingleton<ProviderQueries>();
        builder.Services.AddSingleton<ProviderWorkflows>();
        builder.Services.AddSingleton<ProfilePhotoStorage>();
        builder.Services.AddSingleton<CourseImageStorage>();
        builder.Services.AddSingleton<LearningQueries>();
        builder.Services.AddSingleton<BadgeInvoices>();
        builder.Services.AddSingleton<LearningWorkflows>();
        builder.Services.AddSingleton<CourseEditor>();
        builder.Services.AddSingleton<BadgeReview>();
        // These services must be shared within this process: their semaphores and
        // next-request times coordinate all calls to each external place service.
        builder.Services.AddSingleton<Geocoder>();
        builder.Services.AddSingleton<PlaceSuggestions>();
        builder.Services.AddHttpClient();
        builder.Services.AddSms(builder.Configuration);
        builder.Services.AddOptions<SmsBdOptions>()
            .Validate(options => !options.Enabled || PhoneVerification.ValidKey(options.VerificationKey),
                "Set the private backend Sms__VerificationKey to 32 random bytes encoded as Base64 before enabling SMS.")
            .ValidateOnStart();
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
