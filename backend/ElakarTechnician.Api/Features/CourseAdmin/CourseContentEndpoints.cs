namespace ElakarTechnician.Api;

// Admin authoring HTTP boundary. Reads require an administrator; writes also
// require the bootstrap password to have been changed before reaching the editor.
public static class CourseContentEndpoints
{
    public static void Map(RouteGroupBuilder admin)
    {
        admin.MapGet("/courses", async (HttpContext ctx, CourseEditor catalog) =>
        {
            AdminSessionService.Current(ctx);
            return await catalog.List();
        });
        admin.MapGet("/courses/{id}", async (string id, HttpContext ctx, CourseEditor catalog) =>
        {
            AdminSessionService.Current(ctx);
            return await catalog.Detail(id);
        });
        admin.MapPost("/courses", async (AdminCreateCourseRequest request, HttpContext ctx, CourseEditor catalog) =>
        {
            AdminSessionService.RequireWrite(ctx);
            return Results.Json(await catalog.Create(request.Course), statusCode: 201);
        });
        admin.MapPut("/courses/{id}", async (string id, AdminSaveCourseRequest request, HttpContext ctx, CourseEditor catalog) =>
        {
            AdminSessionService.RequireWrite(ctx);
            return await catalog.Save(id, request.Course, request.Version);
        });
        admin.MapPost("/courses/{id}/publish", async (string id, AdminPublishRequest request, HttpContext ctx, CourseEditor catalog) =>
        {
            AdminSessionService.RequireWrite(ctx);
            return await catalog.Publish(id, request.Version);
        });
        // Uploaded lesson assets are separate immutable files. Forward request
        // cancellation so an abandoned upload can stop writing its new asset.
        admin.MapPost("/images", async (PhotoRequest request, HttpContext ctx, CourseImageStorage images) =>
        {
            AdminSessionService.RequireWrite(ctx);
            var image = await images.Save(request.Base64, ctx.RequestAborted);
            return new CourseImageResponse(image.Src, image.Width, image.Height);
        });
    }
}
