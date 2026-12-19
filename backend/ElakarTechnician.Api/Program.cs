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
if (!string.IsNullOrEmpty(builder.Configuration["Proxy:EdgeToken"]))
    app.UseMiddleware<WebGatewayMiddleware>();
else if (builder.Configuration.GetValue<bool>("Proxy:Loopback"))
{
    app.UseForwardedHeaders(new ForwardedHeadersOptions
    {
        ForwardLimit = 1,
        ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor |
                           Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto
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
