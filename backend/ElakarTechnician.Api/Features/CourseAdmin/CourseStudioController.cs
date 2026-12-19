using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/admin")]
[EnableRateLimiting("api")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CourseStudioController(CourseStudio studio, IAiCourseImports imports, IAiPdfUploads uploads) : ControllerBase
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

    [HttpPost("courses/{id}/pdf-uploads")]
    public Task<AiPdfUpload> RegisterUpload(string id, AiPdfRegistration file, CancellationToken token) =>
        uploads.Register(id, AdminSessionService.RequireWrite(HttpContext).Id, file, token);

    [HttpGet("courses/{id}/pdf-uploads")]
    public Task<AiPdfUpload[]> ListUploads(string id, int version, CancellationToken token) =>
        uploads.List(id, AdminSessionService.RequireWrite(HttpContext).Id, version, token);

    [HttpPut("courses/{id}/pdf-uploads/{file:guid}")]
    [RequestSizeLimit(1024 * 1024)]
    [EnableRateLimiting("pdf-upload")]
    public Task<AiPdfUpload> WriteUpload(string id, Guid file, [FromQuery] long offset, CancellationToken token) =>
        uploads.Write(id, AdminSessionService.RequireWrite(HttpContext).Id, file, offset, Request.ContentLength ?? 0, Request.Body, token);

    [HttpPost("courses/{id}/pdf-uploads/{file:guid}/complete")]
    public Task<AiPdfUpload> CompleteUpload(string id, Guid file, CancellationToken token) =>
        uploads.Complete(id, AdminSessionService.RequireWrite(HttpContext).Id, file, token);

    [HttpPost("courses/{id}/pdf-imports")]
    public Task<AiImportStatus> Import(string id, AiImportRequest request, CancellationToken token) =>
        imports.Queue(id, AdminSessionService.RequireWrite(HttpContext).Id, request, token);

    [HttpGet("courses/{id}/pdf-imports/{operation:guid}/documents/{document:guid}/pages")]
    public Task<System.Text.Json.JsonElement> ImportPages(string id, Guid operation, Guid document, int after, CancellationToken token)
    {
        AdminSessionService.Current(HttpContext);
        return imports.Pages(id, operation, document, after, token);
    }

    [HttpGet("courses/{id}/pdf-imports")]
    public async Task<IActionResult> LatestImport(string id, CancellationToken token)
    {
        AdminSessionService.Current(HttpContext);
        return Ok(new { import = await imports.Latest(id, token), available = await imports.Available(token) });
    }

    [HttpGet("courses/{id}/pdf-imports/{operation:guid}")]
    public Task<AiImportStatus> ImportStatus(string id, Guid operation, CancellationToken token)
    {
        AdminSessionService.Current(HttpContext);
        return imports.Read(id, operation, token);
    }

    [HttpPost("courses/{id}/pdf-imports/{operation:guid}/apply")]
    public Task<AdminCourseDetail> ApplyImport(string id, Guid operation, AiApplyImport request, CancellationToken token)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return imports.Apply(id, operation, request.Version, request.Lesson, token);
    }

    public sealed record AiApplyImport(int Version, int? Lesson);

    [HttpGet("images/{file}")]
    public IActionResult PreviewImage(string file)
    {
        AdminSessionService.Current(HttpContext);
        return studio.ReadImage(file) is { } image ? File(image, "image/png") : NotFound();
    }

    [HttpPost("images")]
    public Task<StoredCourseImage> UploadImage(PhotoRequest request, CancellationToken cancellationToken)
    {
        AdminSessionService.RequireWrite(HttpContext);
        return studio.UploadImage(request.Base64, cancellationToken);
    }
}
