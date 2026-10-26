using ElakarTechnician.Api;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.FileProviders;
using Npgsql;
using System.Threading.RateLimiting;

var validateOnly=args.Contains("--validate-content");
var createAdmin=Array.IndexOf(args,"--create-admin");
var credentialsFile=Array.IndexOf(args,"--credentials-file");
if(createAdmin>=0 && (createAdmin+1>=args.Length || credentialsFile<0 || credentialsFile+1>=args.Length))
    throw new InvalidOperationException("Usage: --create-admin <username> --credentials-file <absolute ignored local file>");
var builderArgs=args.Where((a,i)=>a!="--validate-content" && i!=createAdmin && (createAdmin<0 || i!=createAdmin+1) && i!=credentialsFile && (credentialsFile<0 || i!=credentialsFile+1)).ToArray();
var builder=WebApplication.CreateBuilder(builderArgs);
builder.Configuration.AddJsonFile("appsettings.Local.json",optional:true).AddEnvironmentVariables();
var contentPath=Path.GetFullPath(builder.Configuration["ContentPath"] ?? "Content/courses.json",builder.Environment.ContentRootPath);
if(validateOnly) { var archive=new CourseCatalog(contentPath);Console.WriteLine($"Valid content: {archive.Courses.Length} courses."); return; }
var connection=builder.Configuration.GetConnectionString("Database");
if(string.IsNullOrWhiteSpace(connection)) throw new InvalidOperationException("Set ConnectionStrings__Database or run scripts/start-local.ps1. See README.md.");
builder.Services.AddSingleton(NpgsqlDataSource.Create(connection));
builder.Services.AddSingleton<Database>();
builder.Services.AddSingleton<DatabaseCourseCatalog>();
builder.Services.AddSingleton<ICourseCatalog>(services=>services.GetRequiredService<DatabaseCourseCatalog>());
builder.Services.AddSingleton<SessionService>();
builder.Services.AddSingleton<AdminSessionService>();
builder.Services.AddSingleton<Geocoder>();
builder.Services.AddSingleton<PlaceSuggestions>();
builder.Services.AddHttpClient();
builder.Services.AddMemoryCache();
builder.Services.AddCors(options=>options.AddDefaultPolicy(policy=>policy
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddRateLimiter(options=>{
    options.RejectionStatusCode=429;
    options.AddPolicy("auth",context=>RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _=>new FixedWindowRateLimiterOptions { PermitLimit=30,Window=TimeSpan.FromMinutes(1),QueueLimit=0 }));
    options.AddPolicy("api",context=>RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _=>new FixedWindowRateLimiterOptions { PermitLimit=180,Window=TimeSpan.FromMinutes(1),QueueLimit=0 }));
});
builder.WebHost.ConfigureKestrel(o=>o.Limits.MaxRequestBodySize=5*1024*1024);
var app=builder.Build();
await app.Services.GetRequiredService<Database>().Migrate(Path.Combine(app.Environment.ContentRootPath,"Sql"));
await app.Services.GetRequiredService<DatabaseCourseCatalog>().Import(contentPath);
if(createAdmin>=0)
{
    await app.Services.GetRequiredService<AdminSessionService>().Bootstrap(args[createAdmin+1],args[credentialsFile+1]);
    Console.WriteLine($"Admin created. Initial credentials saved to {args[credentialsFile+1]}. Change the password at first login.");
    return;
}
app.Use(async(ctx,next)=>{
    try { await next(); }
    catch(OperationCanceledException) when(ctx.RequestAborted.IsCancellationRequested) { /* Superseded searches need no response. */ }
    catch(ApiError error) { ctx.Response.StatusCode=error.Status; await ctx.Response.WriteAsJsonAsync(new {code=error.Code}); }
    catch(CourseValidationException error) { ctx.Response.StatusCode=400; await ctx.Response.WriteAsJsonAsync(new {code="invalid_course",issues=error.Issues}); }
    catch(PostgresException error) when(error.SqlState=="23505") {
        ctx.Response.StatusCode=409; await ctx.Response.WriteAsJsonAsync(new {code="already_exists"});
    }
    catch(BadHttpRequestException) { ctx.Response.StatusCode=400; await ctx.Response.WriteAsJsonAsync(new {code="invalid_request"}); }
    catch(Exception error) {
        app.Logger.LogError(error,"Request failed for {Path}",ctx.Request.Path);
        if(!ctx.Response.HasStarted){ctx.Response.StatusCode=503;await ctx.Response.WriteAsJsonAsync(new {code="service_unavailable"});}
    }
});
app.UseCors();
app.UseRateLimiter();
app.Use(async(ctx,next)=>{
    // A custom header plus the origin allowlist prevents cookie-based CSRF.
    if(ctx.Request.Path.StartsWithSegments("/api") && ctx.Request.Method is not ("GET" or "HEAD" or "OPTIONS") &&
        ctx.Request.Headers["X-Elakar-Client"]!="native") {
        var origins=builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
        if(ctx.Request.Headers["X-Elakar-Client"]!="web" || !origins.Contains(ctx.Request.Headers.Origin.ToString()))
            throw new ApiError(403,"invalid_origin");
    }
    var service=ctx.RequestServices.GetRequiredService<SessionService>();
    await service.Authenticate(ctx);
    await ctx.RequestServices.GetRequiredService<AdminSessionService>().Authenticate(ctx);
    await next();
});
app.UseStaticFiles();
app.MapGet("/api/health",async(Database db,ICourseCatalog catalog)=>{
    await db.Scalar<int>("SELECT 1");
    return Results.Ok(new {status="ok",demo=builder.Configuration.GetValue<bool>("Demo:Enabled"),courseCount=(await catalog.All()).Length});
});
var api=app.MapGroup("/api").RequireRateLimiting("api");
api.MapGet("/config",()=>new {tileUrl=builder.Configuration["Maps:TileUrl"],demo=builder.Configuration.GetValue<bool>("Demo:Enabled")});
AuthEndpoints.Map(api,builder.Configuration);
AdminEndpoints.Map(api);
LearningEndpoints.Map(api,builder.Configuration);
api.MapGet("/providers",async(string service,double latitude,double longitude,int? page,Database db)=>{
    Rules.Coordinates(latitude,longitude);
    if(!Rules.Services.Contains(service)) throw new ApiError(400,"invalid_service");
    if(page is <0 or >100) throw new ApiError(400,"invalid_request");
    var items=await db.Search(service,latitude,longitude,page ?? 0);
    return new {items=items.Take(20),hasMore=items.Count>20,page=page ?? 0,radiusMeters=500};
});
api.MapGet("/geocode",async(string? q,double? latitude,double? longitude,string? language,Geocoder geocoder,CancellationToken ct)=>
    await geocoder.Lookup(q,latitude,longitude,language,ct));
api.MapGet("/places/suggest",async(string? q,string? language,PlaceSuggestions suggestions,CancellationToken ct)=>
    await suggestions.Lookup(q,language,ct));
app.Run();
public partial class Program {}
