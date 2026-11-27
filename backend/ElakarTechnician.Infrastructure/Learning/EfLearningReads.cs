using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Domain.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using static ElakarTechnician.Infrastructure.Learning.LearningProgress;

namespace ElakarTechnician.Infrastructure.Learning;

internal sealed class EfLearningReads(
    ElakarDbContext db, Database sql, LearningOptions options) : ILearningProgressReader, ILearningAttemptReader
{
    public async Task<LearningProgressSnapshot> Read(Guid providerId, string courseKey, CancellationToken cancellationToken)
    {
        var completed = await db.LessonProgress.AsNoTracking()
            .Where(row => row.ProviderId == providerId && row.CourseKey == courseKey)
            .Select(row => row.Completed)
            .SingleOrDefaultAsync(cancellationToken);
        var passed = await ReadPassedQuizIds(db, providerId, courseKey, cancellationToken);
        return new(completed, passed);
    }

    // An older qualifying pass remains resumable across publication changes.
    // PostgreSQL can select the latest one per badge directly with DISTINCT ON.
    public async Task<List<LearningAttempt>> GetPendingBadges(Guid providerId, CancellationToken cancellationToken)
    {
        await using var connection = await sql.Source.OpenConnectionAsync(cancellationToken);
        var pending = options.ManualPayment
            ? "NOT EXISTS(SELECT 1 FROM badge_invoices i WHERE i.provider_id=q.provider_id AND i.badge=q.badge)"
            : "paid_at IS NULL AND NOT EXISTS(SELECT 1 FROM earned_badges b WHERE b.provider_id=q.provider_id AND b.badge=q.badge)";
        await using var command = Database.Command(connection, $"""
            SELECT DISTINCT ON (badge) {AttemptColumns(options.ManualPayment)} FROM quiz_attempts q
            WHERE provider_id=$1 AND score >= quiz_pass_score(total) AND qualifies_badge AND {pending}
            ORDER BY badge,created_at DESC,id DESC
            """, providerId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        List<LearningAttempt> items = [];
        while (await reader.ReadAsync(cancellationToken)) items.Add(ReadAttempt(reader));
        return items;
    }

    public async Task<LearningAttempt> GetAttempt(Guid providerId, Guid attempt, CancellationToken cancellationToken)
    {
        var row = await db.QuizAttempts.AsNoTracking()
            .Where(item => item.Id == attempt && item.ProviderId == providerId)
            .Select(item => new
            {
                item.Id, item.Badge, item.Score, item.Total, item.QuizId, item.QualifiesBadge, item.PaidAt,
                HasManualBadge = options.ManualPayment && db.ManualBadges.Any(badge =>
                    badge.ProviderId == item.ProviderId && badge.Badge == item.Badge && badge.Enabled),
            })
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new ApiError(404, "not_found");
        var passed = QuizScoring.HasPassed(row.Score, row.Total);
        var paid = options.ManualPayment ? row.HasManualBadge && row.QualifiesBadge && passed : row.PaidAt.HasValue;
        return new(row.Id, row.Badge, row.Score, passed, paid, 200, row.Total, row.QuizId, row.QualifiesBadge);
    }
}
