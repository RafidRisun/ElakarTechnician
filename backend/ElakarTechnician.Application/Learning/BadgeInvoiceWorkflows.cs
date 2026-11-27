using ElakarTechnician.Application.Common;

namespace ElakarTechnician.Application.Learning;

public sealed class BadgeInvoiceWorkflows(IIssueBadgeInvoice issuer, IBadgeInvoiceReader reader, LearningOptions options)
{
    public Task<BadgeInvoice> CreateOrResume(Guid providerId, Guid attempt)
    {
        RequireManualMode();
        return issuer.CreateOrResume(providerId, attempt);
    }

    public Task<BadgeInvoice> Get(Guid providerId, long reference, CancellationToken cancellationToken)
    {
        RequireManualMode();
        return reader.Get(providerId, reference, cancellationToken);
    }

    public Task<List<BadgeInvoice>> List(Guid providerId, CancellationToken cancellationToken)
    {
        RequireManualMode();
        return reader.List(providerId, cancellationToken);
    }

    private void RequireManualMode()
    {
        if (!options.ManualPayment)
            throw new ApiError(403, "manual_payment_disabled");
    }
}
