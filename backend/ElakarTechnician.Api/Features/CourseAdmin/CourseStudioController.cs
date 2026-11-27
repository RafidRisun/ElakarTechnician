using ElakarTechnician.Application.CourseAdmin;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/admin")]
[EnableRateLimiting("api")]
public sealed class CourseStudioController(CourseStudio studio) : ControllerBase
{
    [HttpGet("courses")]
    public Task<AdminCourseSummary[]> List()
    {
        AdminSessionService.Current(HttpContext);
        return studio.List();
    }

    [HttpGet("courses/{id}")]
    public Task<AdminCourseDetail> Detail(string id)
    {
        AdminSessionService.Current(HttpContext);
        return studio.Detail(id);
    }

    [HttpPost("courses")]
    public async Task<IActionResult> Create(AdminCreateCourseRequest request)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return StatusCode(201, await studio.Create(request.Course));
    }

    [HttpPut("courses/{id}")]
    public Task<AdminCourseDetail> Save(string id, AdminSaveCourseRequest request)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return studio.Save(id, request.Course, request.Version);
    }

    [HttpPost("courses/{id}/publish")]
    public Task<AdminCourseDetail> Publish(string id, AdminPublishRequest request)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return studio.Publish(id, request.Version);
    }

    [HttpPost("images")]
    public Task<StoredCourseImage> UploadImage(PhotoRequest request, CancellationToken cancellationToken)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return studio.UploadImage(request.Base64, cancellationToken);
    }
}
