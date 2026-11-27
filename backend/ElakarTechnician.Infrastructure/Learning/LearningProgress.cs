using ElakarTechnician.Application.Learning;
using ElakarTechnician.Domain.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ElakarTechnician.Infrastructure.Learning;

// Connection parameters deliberately retain the caller's progress lock and transaction.
// Transaction-local progress helpers and explicit learner projections. They
// never open another connection or commit the caller's learning transaction.
internal static class LearningProgress
{
    // This fixed server-owned column list is reused in SQL and ReadAttempt.
    // Interpolated SQL uses this constant; client values remain separate parameters.
    internal static string AttemptColumns(bool manual) => manual
        ? """
          q.id,q.badge,q.score,(q.qualifies_badge AND q.score >= quiz_pass_score(q.total) AND
            EXISTS(SELECT 1 FROM manual_badges b WHERE b.provider_id=q.provider_id AND b.badge=q.badge AND b.enabled)),
          q.total,q.quiz_id,q.qualifies_badge
          """
        : "q.id,q.badge,q.score,q.paid_at IS NOT NULL,q.total,q.quiz_id,q.qualifies_badge";
    internal static LearningAttempt ReadAttempt(NpgsqlDataReader reader) =>
        new(reader.GetGuid(0), reader.GetString(1), reader.GetInt32(2),
            QuizScoring.HasPassed(reader.GetInt32(2), reader.GetInt32(4)),
            reader.GetBoolean(3), 200, reader.GetInt32(4), reader.IsDBNull(5) ? null : reader.GetString(5), reader.GetBoolean(6));
    // Create a revision-scoped row if necessary, then lock it until the caller
    // commits/rolls back. Lesson updates and quiz submissions share this same lock.
    internal static async Task<int> LockProgress(NpgsqlConnection connection, Guid providerId, string courseKey)
    {
        await using (var create = Database.Command(connection, "INSERT INTO lesson_progress(provider_id,course_key) VALUES($1,$2) ON CONFLICT DO NOTHING", providerId, courseKey))
            await create.ExecuteNonQueryAsync();
        await using var read = Database.Command(connection, "SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2 FOR UPDATE", providerId, courseKey);
        return (int)(await read.ExecuteScalarAsync())!;
    }

    internal static async Task<HashSet<string>> ReadPassedQuizIds(
        ElakarDbContext db, Guid providerId, string courseKey, CancellationToken cancellationToken = default)
    {
        var passed = await db.QuizGroupPasses.AsNoTracking()
            .Where(row => row.ProviderId == providerId && row.CourseKey == courseKey)
            .Select(row => row.QuizId)
            .ToListAsync(cancellationToken);
        return passed.ToHashSet();
    }
}
