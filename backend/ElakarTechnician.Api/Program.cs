using ElakarTechnician.Api;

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
// Migrations and the import-once catalog step finish before any request is served.
// The importer leaves later database edits intact on subsequent starts.
await app.Services.GetRequiredService<DatabaseMigrator>().Migrate(Path.Combine(app.Environment.ContentRootPath, "Sql"));
var bundledCatalog = Path.GetFullPath("Content/courses.json", builder.Environment.ContentRootPath);
await app.Services.GetRequiredService<ArchiveCatalogImporter>().Import(contentPath, contentPath == bundledCatalog);
if (command.AdminUsername is not null)
{
    await app.Services.GetRequiredService<AdminSessionService>().Bootstrap(command.AdminUsername, command.CredentialsFile!);
    Console.WriteLine($"Admin created. Initial credentials saved to {command.CredentialsFile}. Change the password at first login.");
    return;
}

// Middleware runs in this order on the way in. Error handling wraps the later
// steps; origin/session checks therefore also receive the shared JSON error format.
app.UseMiddleware<ApiErrorMiddleware>();
app.UseCors();
app.UseRateLimiter();
app.UseMiddleware<SessionMiddleware>();
app.UseStaticFiles();
// Health checks exercise the database and published catalog, rather than only
// proving that the HTTP process is running.
app.MapGet("/api/health", async (Database db, ICourseCatalog catalog) =>
{
    await db.Scalar<int>("SELECT 1");
    return Results.Ok(new HealthResponse("ok", builder.Configuration.GetValue<bool>("Demo:Enabled"), (await catalog.All()).Length));
});
// The common route group supplies the API prefix and per-client request limit.
// Feature modules own their route contracts and account checks.
var api = app.MapGroup("/api").RequireRateLimiting("api");
api.MapGet("/config", () => new ApiConfigResponse(builder.Configuration["Maps:TileUrl"],
    builder.Configuration.GetValue<bool>("Demo:Enabled"), BadgePaymentMode.IsManual(builder.Configuration) ? "manual" : "demo",
    PhoneVerificationMode.Name(builder.Configuration)));
AuthEndpoints.Map(api);
ProviderEndpoints.Map(api);
LearningEndpoints.Map(api);
AdminEndpoints.Map(api);
MapEndpoints.Map(api);
app.Run();

public partial class Program { }
