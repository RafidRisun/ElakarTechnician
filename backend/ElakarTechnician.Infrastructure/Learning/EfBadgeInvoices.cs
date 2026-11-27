using System.Globalization;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Learning;

internal sealed class EfBadgeInvoices(ElakarDbContext db) : IIssueBadgeInvoice, IBadgeInvoiceReader
{
    public async Task<BadgeInvoice> CreateOrResume(Guid owner, Guid attempt)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = (NpgsqlConnection)db.Database.GetDbConnection();
        string badge;
        // The invoice has separate unique keys for the attempt and the provider/badge.
        // Serialize retries for one attempt before resolving the provider/badge conflict.
        await using (var qualification = Database.Command(connection, """
            SELECT badge, qualifies_badge AND score >= quiz_pass_score(total)
            FROM quiz_attempts WHERE provider_id = $1 AND id = $2 FOR UPDATE
            """, owner, attempt))
        await using (var reader = await qualification.ExecuteReaderAsync())
        {
            if (!await reader.ReadAsync()) throw new ApiError(404, "not_found");
            if (!reader.GetBoolean(1)) throw new ApiError(409, "quiz_not_passed");
            badge = reader.GetString(0);
        }

        // Keep the original snapshot even if a later pass qualifies for the same badge.
        await using (var insert = Database.Command(connection, """
            INSERT INTO badge_invoices(provider_id, badge, attempt_id, provider_name, amount_bdt, recipient, support_phone)
            SELECT id, $2, $3, name, 200, '01671048227', '01671048227' FROM providers WHERE id = $1
            ON CONFLICT (provider_id, badge) DO NOTHING
            """, owner, badge, attempt))
            await insert.ExecuteNonQueryAsync();
        var invoice = await Read(Snapshots(owner).Where(item => item.Badge == badge), CancellationToken.None);
        await transaction.CommitAsync();
        return invoice;
    }

    public Task<BadgeInvoice> Get(Guid owner, long reference, CancellationToken cancellationToken) =>
        Read(Snapshots(owner).Where(item => item.Reference == reference), cancellationToken);

    private static async Task<BadgeInvoice> Read(IQueryable<InvoiceSnapshot> query, CancellationToken cancellationToken)
    {
        var invoice = await query.SingleOrDefaultAsync(cancellationToken);
        return invoice?.ToContract() ?? throw new ApiError(404, "not_found");
    }

    public async Task<List<BadgeInvoice>> List(Guid owner, CancellationToken cancellationToken)
    {
        var invoices = await Snapshots(owner).OrderByDescending(item => item.CreatedAt)
            .ThenByDescending(item => item.Reference).ToListAsync(cancellationToken);
        return invoices.Select(item => item.ToContract()).ToList();
    }

    private IQueryable<InvoiceSnapshot> Snapshots(Guid owner) =>
        from invoice in db.BadgeInvoices.AsNoTracking()
        where invoice.ProviderId == owner
        join attempt in db.QuizAttempts.AsNoTracking() on invoice.AttemptId equals attempt.Id
        join row in db.ManualBadges.AsNoTracking()
            on new { invoice.ProviderId, invoice.Badge } equals new { row.ProviderId, row.Badge } into badgeRows
        from badge in badgeRows.DefaultIfEmpty()
        select new InvoiceSnapshot
        {
            Reference = invoice.Reference,
            ProviderName = invoice.ProviderName,
            Badge = invoice.Badge,
            CourseRevision = attempt.CourseKey,
            AmountBdt = invoice.AmountBdt,
            Recipient = invoice.Recipient,
            SupportPhone = invoice.SupportPhone,
            CreatedAt = invoice.CreatedAt,
            Enabled = badge != null && badge.Enabled,
            Version = badge == null ? 0 : badge.Version,
        };

    private sealed class InvoiceSnapshot
    {
        public long Reference { get; init; }
        public required string ProviderName { get; init; }
        public required string Badge { get; init; }
        public required string CourseRevision { get; init; }
        public int AmountBdt { get; init; }
        public required string Recipient { get; init; }
        public required string SupportPhone { get; init; }
        public DateTime CreatedAt { get; init; }
        public bool Enabled { get; init; }
        public int Version { get; init; }

        public BadgeInvoice ToContract() =>
            new(Reference.ToString(CultureInfo.InvariantCulture), ProviderName, Badge, CourseRevision,
                AmountBdt, Recipient, SupportPhone, CreatedAt, Enabled, Version);
    }
}
