using ElakarTechnician.Application.CourseAdmin;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api/admin/providers")]
[EnableRateLimiting("api")]
public sealed class BadgeReviewController(ReviewProviderBadges review) : ControllerBase
{
    [HttpGet]
    public Task<ProviderReviewPage> List(string? q, Guid? after, int? limit)
    {
        AdminSessionService.Current(HttpContext);
        return review.List(q, after, limit ?? 25);
    }

    [HttpGet("{id:guid}")]
    public Task<ProviderReview> Detail(Guid id)
    {
        AdminSessionService.Current(HttpContext);
        return review.Detail(id);
    }

    [HttpPut("{id:guid}/badges/{badge}")]
    public Task<ManualBadgeState> Change(Guid id, string badge, BadgeReviewRequest request)
    {
        var actor = AdminSessionService.RequireWrite(HttpContext);
        return review.Change(actor.Id, id, badge, request.Reference, request.Enabled, request.Version);
    }
}
