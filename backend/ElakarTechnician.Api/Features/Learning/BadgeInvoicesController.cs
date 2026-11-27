using ElakarTechnician.Application.Learning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ElakarTechnician.Api;

[ApiController]
[Route("api")]
[EnableRateLimiting("api")]
public sealed class BadgeInvoicesController(BadgeInvoiceWorkflows invoices) : ControllerBase
{
    private Guid Owner => SessionService.Current(HttpContext);

    [HttpPost("attempts/{attempt:guid}/invoice")]
    public Task<BadgeInvoice> CreateOrResume(Guid attempt) => invoices.CreateOrResume(Owner, attempt);

    [HttpGet("me/invoices/{reference:long}")]
    public Task<BadgeInvoice> Get(long reference, CancellationToken cancellationToken) =>
        invoices.Get(Owner, reference, cancellationToken);

    [HttpGet("me/invoices")]
    public Task<List<BadgeInvoice>> List(CancellationToken cancellationToken) => invoices.List(Owner, cancellationToken);
}
