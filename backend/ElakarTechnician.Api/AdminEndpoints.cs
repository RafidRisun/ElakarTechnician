using System.Text.Json.Serialization;

namespace ElakarTechnician.Api;

public sealed record AdminLoginRequest(string Username,string Password);
public sealed record AdminPasswordRequest(string CurrentPassword,string NewPassword);
public sealed record AdminCreateCourseRequest(Course Course);
public sealed record AdminSaveCourseRequest(Course Course,[property:JsonRequired]int Version);
public sealed record AdminPublishRequest([property:JsonRequired]int Version);

public static class AdminEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        var admin=api.MapGroup("/admin");
        admin.MapPost("/login",async(AdminLoginRequest request,HttpContext ctx,AdminSessionService sessions)=>
            Results.Ok(await sessions.Login(request.Username,request.Password,ctx))).RequireRateLimiting("auth");
        admin.MapGet("/session",(HttpContext ctx)=>AdminSessionService.Current(ctx));
        admin.MapPost("/logout",async(HttpContext ctx,AdminSessionService sessions)=>{
            await sessions.Logout(ctx);return Results.NoContent();
        });
        admin.MapPost("/password",async(AdminPasswordRequest request,HttpContext ctx,AdminSessionService sessions)=>
            Results.Ok(await sessions.Password(request.CurrentPassword,request.NewPassword,ctx))).RequireRateLimiting("auth");
        admin.MapGet("/courses",async(HttpContext ctx,DatabaseCourseCatalog catalog)=>{
            AdminSessionService.Current(ctx);return await catalog.List();
        });
        admin.MapGet("/courses/{id}",async(string id,HttpContext ctx,DatabaseCourseCatalog catalog)=>{
            AdminSessionService.Current(ctx);return await catalog.Detail(id);
        });
        admin.MapPost("/courses",async(AdminCreateCourseRequest request,HttpContext ctx,DatabaseCourseCatalog catalog)=>{
            AdminSessionService.RequireWrite(ctx);
            return Results.Json(await catalog.Create(request.Course),statusCode:201);
        });
        admin.MapPut("/courses/{id}",async(string id,AdminSaveCourseRequest request,HttpContext ctx,DatabaseCourseCatalog catalog)=>{
            AdminSessionService.RequireWrite(ctx);return await catalog.Save(id,request.Course,request.Version);
        });
        admin.MapPost("/courses/{id}/publish",async(string id,AdminPublishRequest request,HttpContext ctx,DatabaseCourseCatalog catalog)=>{
            AdminSessionService.RequireWrite(ctx);return await catalog.Publish(id,request.Version);
        });
        admin.MapPost("/images",async(PhotoRequest request,HttpContext ctx,IWebHostEnvironment environment)=>{
            AdminSessionService.RequireWrite(ctx);
            var image=PngImage.Decode(request.Base64);
            var folder=Path.Combine(environment.WebRootPath,"course-assets");
            Directory.CreateDirectory(folder);
            var filename="admin-"+Guid.NewGuid().ToString("N")+".png";
            await using(var file=new FileStream(Path.Combine(folder,filename),FileMode.CreateNew,FileAccess.Write,FileShare.None))
                await file.WriteAsync(image.Bytes,ctx.RequestAborted);
            return new{src="/course-assets/"+filename,image.Width,image.Height};
        });
    }
}
