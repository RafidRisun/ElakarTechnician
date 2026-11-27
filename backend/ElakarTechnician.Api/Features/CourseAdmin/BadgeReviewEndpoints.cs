using System.Globalization;
using System.Text.Json.Serialization;

namespace ElakarTechnician.Api;

public sealed record BadgeReviewRequest(string Reference, [property: JsonRequired] bool Enabled, [property: JsonRequired] int Version);
public sealed record ManualBadgeState(bool Enabled, int Version);

internal static class BadgeReviewEndpoints
{
    public static void Map(RouteGroupBuilder admin)
    {
        admin.MapGet("/providers", (HttpContext ctx, BadgeReview review, string? q, Guid? after, int? limit) =>
        {
            AdminSessionService.Current(ctx);
            return review.List(q, after, limit ?? 25);
        });
        admin.MapGet("/providers/{id:guid}", (Guid id, HttpContext ctx, BadgeReview review, IConfiguration config) =>
        {
            AdminSessionService.Current(ctx);
            return review.Detail(id, BadgePaymentMode.IsManual(config));
        });
        admin.MapPut("/providers/{id:guid}/badges/{badge}", async (Guid id, string badge, BadgeReviewRequest request,
            HttpContext ctx, Database db, IConfiguration config) =>
        {
            var actor = AdminSessionService.RequireWrite(ctx);
            if (!BadgePaymentMode.IsManual(config)) throw new ApiError(403, "manual_review_disabled");
            Rules.Badge(badge);
            if (request.Version < 0 || !long.TryParse(request.Reference, NumberStyles.None, CultureInfo.InvariantCulture, out var reference) || reference <= 0)
                throw new ApiError(400, "invalid_review");
            await using var connection = await db.Source.OpenConnectionAsync();
            await using var tx = await connection.BeginTransactionAsync();
            // Lock the invoice even on the first change, when there is no entitlement row to lock yet.
            await using (var lockInvoice = Database.Command(connection, """
                SELECT a.qualifies_badge AND a.score >= quiz_pass_score(a.total)
                FROM badge_invoices i JOIN quiz_attempts a
                  ON (a.id, a.provider_id, a.badge) = (i.attempt_id, i.provider_id, i.badge)
                WHERE i.reference = $1 AND i.provider_id = $2 AND i.badge = $3 FOR UPDATE OF i
                """, reference, id, badge))
            {
                var qualified = await lockInvoice.ExecuteScalarAsync();
                if (qualified is null) throw new ApiError(404, "invoice_not_found");
                if (qualified is false) throw new ApiError(409, "quiz_not_passed");
            }

            var current = new ManualBadgeState(false, 0);
            await using (var read = Database.Command(connection, "SELECT enabled, version FROM manual_badges WHERE provider_id = $1 AND badge = $2", id, badge))
            await using (var reader = await read.ExecuteReaderAsync())
                if (await reader.ReadAsync()) current = new(reader.GetBoolean(0), reader.GetInt32(1));

            if (current.Enabled == request.Enabled) return current;
            if (current.Version != request.Version) throw new ApiError(409, "badge_conflict");

            var next = new ManualBadgeState(request.Enabled, current.Version + 1);
            await using (var save = Database.Command(connection, """
                INSERT INTO manual_badges(provider_id, badge, invoice_reference, enabled, version)
                VALUES ($1, $2, $3, $4, $5)
                ON CONFLICT (provider_id, badge) DO UPDATE SET enabled = excluded.enabled, version = excluded.version
                """, id, badge, reference, next.Enabled, next.Version))
                await save.ExecuteNonQueryAsync();
            await using (var audit = Database.Command(connection, """
                INSERT INTO manual_badge_history(provider_id, badge, version, admin_id, invoice_reference, previous_enabled, enabled)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                """, id, badge, next.Version, actor.Id, reference, current.Enabled, next.Enabled))
                await audit.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            return next;
        });
    }
}
