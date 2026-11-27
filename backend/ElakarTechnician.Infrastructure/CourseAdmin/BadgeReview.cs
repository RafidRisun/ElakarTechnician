using Npgsql;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.CourseAdmin;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Persistence;

namespace ElakarTechnician.Infrastructure.CourseAdmin;

internal sealed class BadgeReview(Database db) : IBadgeReviewOperations
{
    public async Task<ProviderReviewPage> List(ProviderReviewSearch search)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var command = Database.Command(connection, """
            SELECT p.id, p.name, p.phone, i.reference::text, i.badge, i.created_at
            FROM providers p LEFT JOIN LATERAL (
                SELECT reference, badge, created_at FROM badge_invoices WHERE provider_id = p.id
                ORDER BY created_at DESC, reference DESC LIMIT 1
            ) i ON true
            WHERE ($1 = '' OR p.phone = $2 OR p.id = (SELECT provider_id FROM badge_invoices WHERE reference = $5))
              AND ($3::uuid IS NULL OR p.id > $3)
            ORDER BY p.id LIMIT $4
            """, search.SearchText, search.Phone, search.After, search.Limit + 1, search.Reference);
        await using var reader = await command.ExecuteReaderAsync();
        List<ReviewProvider> items = [];
        while (await reader.ReadAsync())
        {
            if (items.Count == search.Limit) return new(items, items[^1].Id);
            var invoice = reader.IsDBNull(3) ? null : new LatestInvoice(reader.GetString(3), reader.GetString(4), reader.GetDateTime(5));
            items.Add(new(reader.GetGuid(0), reader.GetString(1), reader.GetString(2), invoice));
        }
        return new(items, null);
    }

    public async Task<ProviderReview> Detail(Guid id, bool manualReview)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        // One statement reads both badges, the learner's currently selected publications,
        // the historical qualifications, and the reviewed invoice from the same database snapshot.
        await using var command = Database.Command(connection, """
            SELECT p.name, p.phone, p.service, b.badge, pub.revision, pub.serialized_content,
                   coalesce(lp.completed, 0), (
                       SELECT count(*)::int FROM quiz_group_passes WHERE provider_id = p.id AND course_key = pub.revision
                   ), EXISTS (
                       SELECT FROM quiz_attempts WHERE provider_id = p.id AND badge = b.badge AND course_key = pub.revision
                           AND qualifies_badge AND score >= quiz_pass_score(total)
                   ), prior.id, prior.course_key, prior.created_at,
                   i.reference::text, i.provider_name, a.course_key, i.amount_bdt, i.recipient, i.support_phone, i.created_at,
                   coalesce(m.enabled, false), coalesce(m.version, 0)
            FROM providers p CROSS JOIN unnest($2::text[]) b(badge)
            LEFT JOIN LATERAL (
                SELECT s.revision, s.serialized_content FROM courses c JOIN course_publications s
                  ON (s.course_id, s.revision) = (c.id, c.published_revision)
                WHERE c.badge = b.badge AND c.service IN (p.service, 'all')
                ORDER BY (c.service = p.service) DESC LIMIT 1
            ) pub ON true
            LEFT JOIN lesson_progress lp ON lp.provider_id = p.id AND lp.course_key = pub.revision
            LEFT JOIN LATERAL (
                SELECT id, course_key, created_at FROM quiz_attempts
                WHERE provider_id = p.id AND badge = b.badge AND course_key IS DISTINCT FROM pub.revision
                    AND qualifies_badge AND score >= quiz_pass_score(total)
                ORDER BY created_at DESC, id DESC LIMIT 1
            ) prior ON true
            LEFT JOIN badge_invoices i ON i.provider_id = p.id AND i.badge = b.badge
            LEFT JOIN quiz_attempts a ON a.id = i.attempt_id
            LEFT JOIN manual_badges m ON m.provider_id = p.id AND m.badge = b.badge
            WHERE p.id = $1 ORDER BY b.badge
            """, id, Rules.Badges);
        await using var reader = await command.ExecuteReaderAsync();
        ProviderReview? provider = null;
        while (await reader.ReadAsync())
        {
            provider ??= new(id, reader.GetString(0), reader.GetString(1), reader.GetString(2), manualReview, []);
            var badge = reader.GetString(3);
            var prior = reader.IsDBNull(9) ? null : new EarlierQualification(reader.GetGuid(9), reader.GetString(10), reader.GetDateTime(11));
            var invoice = reader.IsDBNull(12) ? null : new BadgeInvoice(reader.GetString(12), reader.GetString(13), badge, reader.GetString(14),
                reader.GetInt32(15), reader.GetString(16), reader.GetString(17), reader.GetDateTime(18), reader.GetBoolean(19), reader.GetInt32(20));
            provider.Badges.Add(new(badge, ReadCurrent(reader), prior, invoice));
        }
        return provider ?? throw new ApiError(404, "provider_not_found");
    }

    public async Task<ManualBadgeState> Change(ManualBadgeChange change)
    {
        await using var connection = await db.Source.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        // The invoice provides the lock even before the first entitlement row exists.
        await using (var lockInvoice = Database.Command(connection, """
            SELECT a.qualifies_badge AND a.score >= quiz_pass_score(a.total)
            FROM badge_invoices i JOIN quiz_attempts a
              ON (a.id, a.provider_id, a.badge) = (i.attempt_id, i.provider_id, i.badge)
            WHERE i.reference = $1 AND i.provider_id = $2 AND i.badge = $3 FOR UPDATE OF i
            """, change.Reference, change.ProviderId, change.Badge))
        {
            var qualified = await lockInvoice.ExecuteScalarAsync();
            if (qualified is null) throw new ApiError(404, "invoice_not_found");
            if (qualified is false) throw new ApiError(409, "quiz_not_passed");
        }

        var current = new ManualBadgeState(false, 0);
        await using (var read = Database.Command(connection,
            "SELECT enabled, version FROM manual_badges WHERE provider_id = $1 AND badge = $2", change.ProviderId, change.Badge))
        await using (var reader = await read.ExecuteReaderAsync())
            if (await reader.ReadAsync()) current = new(reader.GetBoolean(0), reader.GetInt32(1));

        var next = ReviewProviderBadges.NextState(current, change);
        if (next == current) return current;

        await using (var save = Database.Command(connection, """
            INSERT INTO manual_badges(provider_id, badge, invoice_reference, enabled, version)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (provider_id, badge) DO UPDATE SET enabled = excluded.enabled, version = excluded.version
            """, change.ProviderId, change.Badge, change.Reference, next.Enabled, next.Version))
            await save.ExecuteNonQueryAsync();
        await using (var audit = Database.Command(connection, """
            INSERT INTO manual_badge_history(provider_id, badge, version, admin_id, invoice_reference, previous_enabled, enabled)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            """, change.ProviderId, change.Badge, next.Version, change.ActorId, change.Reference, current.Enabled, next.Enabled))
            await audit.ExecuteNonQueryAsync();
        await transaction.CommitAsync();
        return next;
    }

    private static CurrentModule? ReadCurrent(NpgsqlDataReader reader)
    {
        if (reader.IsDBNull(4)) return null;
        var course = CourseSerialization.Deserialize(reader.GetString(5));
        var completed = reader.GetBoolean(8);
        // The legacy single quiz resets lesson progress even after a pass.
        var groupsPassed = course.Quizzes is null && completed ? 1 : reader.GetInt32(7);
        return new(reader.GetString(4), course.Title, course.TitleBn, reader.GetInt32(6),
            course.Lessons.Length, groupsPassed, course.Quizzes?.Length ?? 1, completed);
    }
}
