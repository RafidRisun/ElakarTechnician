using ElakarTechnician.Api;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Infrastructure.Courses;

// Application entry point: handle local maintenance commands, prepare storage,
// then assemble the HTTP pipeline and route each feature to its endpoints.
var command = StartupCommand.Parse(args);
var builder = WebApplication.CreateBuilder(command.BuilderArguments);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true).AddEnvironmentVariables();
var contentPath = Path.GetFullPath(builder.Configuration["ContentPath"] ?? "Content/courses.json", builder.Environment.ContentRootPath);
// Content validation exits before database services are registered, so it can
// check the supplied archive without opening a database connection.
if (command.ValidateContent)
{
    var archive = new CourseCatalog(contentPath);
    Console.WriteLine($"Valid content: {archive.Courses.Length} courses.");
    return;
}

builder.AddApplicationServices();
var app = builder.Build();
await using (var startupScope = app.Services.CreateAsyncScope())
{
    var schema = startupScope.ServiceProvider.GetRequiredService<DatabaseSchema>();
    if (command.MigrateDatabase || builder.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
        await schema.Migrate(Path.Combine(app.Environment.ContentRootPath, "Sql"));
    if (command.MigrateDatabase) return;
    await schema.EnsureReady();

    if (command.AdminUsername is not null)
    {
        await startupScope.ServiceProvider.GetRequiredService<IAdminBootstrap>().Bootstrap(command.AdminUsername, command.CredentialsFile!);
        Console.WriteLine($"Admin created. Initial credentials saved to {command.CredentialsFile}. Change the password at first login.");
        return;
    }
}

// Middleware runs in this order on the way in. Error handling wraps the later
// steps; origin/session checks therefore also receive the shared JSON error format.
app.UseMiddleware<ApiErrorMiddleware>();
var proxy = builder.Configuration["Proxy:Address"];
if (builder.Configuration.GetValue<bool>("Proxy:Loopback") || !string.IsNullOrEmpty(proxy))
{
    // The TLS edge overwrites untrusted headers. In Docker the immediate
    // caller is the private nginx container. Trust exactly that one hop.
    var options = new ForwardedHeadersOptions
    {
        ForwardLimit = 1,
        ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor |
                           Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto
    };
    if (!string.IsNullOrEmpty(proxy))
    {
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
        options.KnownProxies.Add(System.Net.IPAddress.Parse(proxy));
    }
    app.UseForwardedHeaders(options);
}
if (!string.IsNullOrEmpty(proxy))
{
    app.Use(async (context, next) =>
    {
        // Health probes run over private HTTP. Never issue a session cookie
        // when the production proxy chain loses the original HTTPS scheme.
        if (!context.Request.IsHttps && context.Request.Path != "/api/health")
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }
        await next(context);
    });
}
app.UseCors();
app.UseRateLimiter();
app.UseMiddleware<SessionMiddleware>();
app.UseMiddleware<PublishedCourseMedia>();
app.UseStaticFiles();
app.MapControllers();
app.Run();

public partial class Program { }
