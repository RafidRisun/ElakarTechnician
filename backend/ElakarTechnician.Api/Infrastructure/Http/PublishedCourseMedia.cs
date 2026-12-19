using ElakarTechnician.Application.CourseAdmin;

namespace ElakarTechnician.Api;

// Uploaded figures stay private until an active publication references their asset.
public sealed class PublishedCourseMedia(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, ICourseImageStorage images)
    {
        if (context.Request.Path.StartsWithSegments("/course-assets", out var rest) &&
            rest.Value is { } path && path.StartsWith("/admin-", StringComparison.OrdinalIgnoreCase))
        {
            if (!await images.IsPublished(path[1..]))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }
        }
        await next(context);
    }
}
