using Npgsql;
namespace ElakarTechnician.Api;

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
    // At 80% at most one answer in five can be wrong. This matches PostgreSQL's quiz_pass_score.
    internal static int PassScore(int questionCount) => questionCount - questionCount / 5;
    internal static LearningAttempt ReadAttempt(NpgsqlDataReader reader) => new(reader.GetGuid(0), reader.GetString(1), reader.GetInt32(2), reader.GetInt32(2) >= PassScore(reader.GetInt32(4)), reader.GetBoolean(3), 200, reader.GetInt32(4), reader.IsDBNull(5) ? null : reader.GetString(5), reader.GetBoolean(6));
    internal static PublicQuestion ToPublicQuestion(Question question) => new(question.QuestionText, question.QuestionBn, question.Options, question.OptionsBn);
    // Schema 2 writes must refer to the exact content shown to the learner.
    // A changed publication yields 409 rather than applying stale progress or answers.
    internal static void RequireRevision(Course course, string? revision)
    {
        if (course.SchemaVersion == 2 && revision != course.Key) throw new ApiError(409, "content_changed");
    }
    // Create a revision-scoped row if necessary, then lock it until the caller
    // commits/rolls back. Lesson updates and quiz submissions share this same lock.
    internal static async Task<int> LockProgress(NpgsqlConnection connection, Guid providerId, Course course)
    {
        await using (var create = Database.Command(connection, "INSERT INTO lesson_progress(provider_id,course_key) VALUES($1,$2) ON CONFLICT DO NOTHING", providerId, course.Key))
            await create.ExecuteNonQueryAsync();
        await using var read = Database.Command(connection, "SELECT completed FROM lesson_progress WHERE provider_id=$1 AND course_key=$2 FOR UPDATE", providerId, course.Key);
        return (int)(await read.ExecuteScalarAsync())!;
    }
    internal static async Task<HashSet<string>> ReadPassedQuizIds(NpgsqlConnection connection, Guid providerId, Course course)
    {
        await using var command = Database.Command(connection, "SELECT quiz_id FROM quiz_group_passes WHERE provider_id=$1 AND course_key=$2", providerId, course.Key);
        await using var reader = await command.ExecuteReaderAsync();
        HashSet<string> result = [];
        while (await reader.ReadAsync()) result.Add(reader.GetString(0));
        return result;
    }
}
