using System.Text.Json;
using System.Text.RegularExpressions;
using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Application.Providers;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using static ElakarTechnician.Application.Learning.LearningRules;
using static ElakarTechnician.Infrastructure.Learning.LearningProgress;

namespace ElakarTechnician.Infrastructure.Learning;

internal sealed partial class AiQuizzes(
    ElakarDbContext db, Database database, IProfileReader profiles, ICourseCatalog catalog, AiLearningClient service,
    IConfiguration configuration, LearningOptions options) : IAiQuizzes
{
    private sealed record ModelVersion(string Model, string PromptVersion);
    private sealed record Generated(AiQuestion[] Questions, ModelVersion Version);
    private sealed record Graded(AiGrade[] Grades, ModelVersion Version);
    private sealed record State(Guid Generate, Guid Grade, AiQuestion[]? Questions, Reply[] Replies, AiGrade[]? Grades, ModelVersion? Version = null);
    private sealed record Reply(Guid Request, string Text);
    private sealed record Session(Guid Id, State State, Guid? Attempt, bool Leased);
    private sealed record Target(Course Course, CourseQuiz Quiz, string Revision, int LessonIndex)
    {
        internal string Id => Course.Id!;
        internal JsonElement[] Blocks => Course.Lessons[LessonIndex].Blocks!;
    }

    private bool Enabled => configuration.GetValue<bool>("AiLearning:AssessmentsEnabled") && service.Configured;

    public async Task<AiQuizView?> Read(Guid provider, string badge, string quiz, string revision, CancellationToken token)
    {
        var target = await Resolve(provider, badge, quiz, revision, token);
        var session = await Find(provider, target, null, token);
        return session is null ? null : await View(provider, session, token);
    }

    public async Task<AiQuizView> Start(Guid provider, string badge, string quiz, AiQuizRequest request, CancellationToken token)
    {
        if (request.RequestId == Guid.Empty) throw new ApiError(400, "invalid_request");
        var target = await Resolve(provider, badge, quiz, request.Revision, token);
        Guid id;
        await using (var transaction = await db.Database.BeginTransactionAsync(token))
        {
            await LockPublication(target, token);
            await using var ownerLock = Database.Command(Connection, "SELECT id FROM providers WHERE id=$1 FOR UPDATE", provider);
            await ownerLock.ExecuteScalarAsync(token);
            var completed = await LockProgress(Connection, provider, target.Revision);
            var current = await Find(provider, target, request.RequestId, token, startRequest: true);
            if (current?.Attempt is not null) return await View(provider, current, token);
            RequireEnabled();
            var passed = await ReadPassedQuizIds(db, provider, target.Revision, token);
            RequireQuizReady(target.Course, target.Quiz, completed, passed);
            if (current is null)
            {
                if (await db.Database.SqlQueryRaw<int>("""
                    SELECT count(*)::int AS "Value" FROM ai_quiz_sessions WHERE provider_id={0}
                    AND created_at > now()-interval '1 hour'
                    """, provider).SingleAsync(token) >= 10)
                    throw new ApiError(429, "ai_busy");
                id = Guid.NewGuid();
                var state = new State(Guid.NewGuid(), Guid.NewGuid(), null, [], null);
                await using var insert = Database.Command(Connection, """
                    INSERT INTO ai_quiz_sessions(id,provider_id,course_id,revision,quiz_id,started_request,state)
                    VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)
                    """, id, provider, target.Id, target.Revision, quiz, request.RequestId, Serialize(state));
                await insert.ExecuteNonQueryAsync(token);
            }
            else id = current.Id;
            await transaction.CommitAsync(token);
        }
        return await Advance(provider, target, id, token);
    }

    public async Task<AiQuizView> Answer(Guid provider, string badge, string quiz, Guid id, AiReplyRequest request, CancellationToken token)
    {
        var target = await Resolve(provider, badge, quiz, request.Revision, token);
        var reply = request.Reply?.Trim();
        if (request.RequestId == Guid.Empty || string.IsNullOrWhiteSpace(reply) || reply.Length > 1500)
            throw new ApiError(400, "ai_reply_required");
        if (ContactDetails().IsMatch(reply)) throw new ApiError(400, "ai_private_reply");

        await using (var transaction = await db.Database.BeginTransactionAsync(token))
        {
            await LockPublication(target, token);
            var session = await RequireSession(provider, target, id, token, locked: true);
            var state = session.State;
            if (HasMathematicalQuestion(state)) throw new ApiError(409, "ai_turn_changed");
            var replay = Array.FindIndex(state.Replies, item => item.Request == request.RequestId);
            if (replay >= 0)
            {
                if (replay != request.Position || state.Replies[replay].Text != reply)
                    throw new ApiError(409, "ai_turn_changed");
            }
            else
            {
                RequireEnabled();
                if (session.Attempt is not null || state.Questions is null || request.Position != state.Replies.Length || request.Position >= 5)
                    throw new ApiError(409, "ai_turn_changed");
                await using var update = Database.Command(Connection, "UPDATE ai_quiz_sessions SET state=$2::jsonb WHERE id=$1",
                    id, Serialize(state with { Replies = [.. state.Replies, new(request.RequestId, reply)] }));
                await update.ExecuteNonQueryAsync(token);
            }
            await transaction.CommitAsync(token);
        }
        return await Advance(provider, target, id, token);
    }

    public async Task<AiQuizView> Resume(Guid provider, string badge, string quiz, Guid session, string revision, CancellationToken token) =>
        await Advance(provider, await Resolve(provider, badge, quiz, revision, token), session, token);

    private async Task<AiQuizView> Advance(Guid provider, Target target, Guid id, CancellationToken token)
    {
        Session session;
        var lease = Guid.NewGuid();
        await using (var transaction = await db.Database.BeginTransactionAsync(token))
        {
            await LockPublication(target, token);
            session = await RequireSession(provider, target, id, token, locked: true);
            var replace = HasMathematicalQuestion(session.State);
            if (session.Attempt is not null || session.Leased || !replace && session.State.Questions is not null && session.State.Replies.Length < 5)
                return await View(provider, session, token);
            RequireEnabled();
            if (replace) session = session with { State = new(Guid.NewGuid(), Guid.NewGuid(), null, [], null) };
            await using var claim = Database.Command(Connection, """
                UPDATE ai_quiz_sessions SET lease=$2,lease_until=now()+interval '2 minutes',state=$3::jsonb WHERE id=$1
                """, id, lease, Serialize(session.State));
            await claim.ExecuteNonQueryAsync(token);
            await transaction.CommitAsync(token);
        }

        try
        {
            var state = session.State;
            var generating = state.Questions is null;
            var evidence = target.Blocks.Select((block, index) => new { index, block }).ToArray();
            var result = generating
                ? await service.Send("generate", state.Generate, new
                {
                    gradeOperation = state.Grade, badge = target.Id, revision = target.Revision, lesson = target.Quiz.LessonIds[0], evidence,
                    title = target.Course.Lessons[target.LessonIndex].Title,
                    titleBn = target.Course.Lessons[target.LessonIndex].TitleBn,
                }, token)
                : await service.Send("grade", state.Grade, new
                {
                    questions = state.Questions,
                    version = state.Version,
                    replies = state.Replies.Select(reply => reply.Text),
                    evidence = evidence.Where(item => state.Questions!.Any(question => question.Evidence.Contains(item.index))),
                }, token);
            if (result is not { State: "ready", Result: JsonElement data })
                throw new ApiError(result.State == "failed" ? 503 : 409, result.State == "failed" ? "ai_unavailable" : "ai_pending");

            AiGrade[]? grades = null;
            try
            {
                if (generating)
                {
                    var generated = data.Deserialize<Generated>(AiLearningClient.Json);
                    if (generated?.Version is not { Model.Length: > 0 and <= 120, PromptVersion.Length: > 0 and <= 40 })
                        throw new ApiError(503, "ai_unavailable");
                    ValidateQuestions(generated.Questions, evidence.Length);
                    state = state with { Questions = generated.Questions, Version = generated.Version };
                }
                else
                {
                    var evaluated = data.Deserialize<Graded>(AiLearningClient.Json);
                    grades = evaluated?.Grades;
                    if (evaluated?.Version != state.Version || grades is not { Length: 5 } || grades.Where((grade, index) =>
                        grade is null || !ValidText(grade.Reason, 800) || !state.Questions![index].Evidence.Contains(grade.Block)).Any())
                        throw new ApiError(503, "ai_unavailable");
                    state = state with { Grades = grades };
                }
            }
            catch (JsonException) { throw new ApiError(503, "ai_unavailable"); }

            await using var transaction = await db.Database.BeginTransactionAsync(token);
            await LockPublication(target, token);
            var completed = grades is null ? 0 : await LockProgress(Connection, provider, target.Revision);
            await using var ownsLease = Database.Command(Connection, """
                SELECT lease FROM ai_quiz_sessions WHERE id=$1 AND lease_until>now() FOR UPDATE
                """, id);
            if ((Guid?)await ownsLease.ExecuteScalarAsync(token) != lease)
                throw new ApiError(409, "ai_pending");

            LearningAttempt? attempt = null;
            if (grades is not null)
            {
                var passes = await ReadPassedQuizIds(db, provider, target.Revision, token);
                RequireQuizReady(target.Course, target.Quiz, completed, passes);
                var score = grades.Count(grade => grade.Credit);
                var passed = score >= 4;
                var qualifies = passed && passes.Count == 4;
                var attemptId = Guid.NewGuid();
                await using var insert = Database.Command(Connection, """
                    INSERT INTO quiz_attempts(id,provider_id,badge,course_key,score,total,quiz_id,qualifies_badge)
                    VALUES($1,$2,$3,$4,$5,5,$6,$7)
                    """, attemptId, provider, target.Course.Badge, target.Revision, score, target.Quiz.Id, qualifies);
                await insert.ExecuteNonQueryAsync(token);
                await using var progress = passed
                    ? Database.Command(Connection, """
                        INSERT INTO quiz_group_passes(provider_id,course_key,quiz_id,attempt_id) VALUES($1,$2,$3,$4)
                        """, provider, target.Revision, target.Quiz.Id, attemptId)
                    : Database.Command(Connection, """
                        UPDATE lesson_progress SET completed=$3 WHERE provider_id=$1 AND course_key=$2
                        """, provider, target.Revision, target.LessonIndex);
                await progress.ExecuteNonQueryAsync(token);
                attempt = new(attemptId, target.Course.Badge, score, passed, false, 200, 5, target.Quiz.Id, qualifies);
            }

            await using var finish = Database.Command(Connection, """
                UPDATE ai_quiz_sessions SET state=$2::jsonb,lease=NULL,lease_until=NULL,attempt_id=$3::uuid WHERE id=$1
                """, id, Serialize(state), attempt?.Id);
            await finish.ExecuteNonQueryAsync(token);
            await transaction.CommitAsync(token);
            return Project(id, state, attempt);
        }
        finally
        {
            await using var connection = await database.Source.OpenConnectionAsync();
            await using var release = Database.Command(connection, "UPDATE ai_quiz_sessions SET lease=NULL,lease_until=NULL WHERE id=$1 AND lease=$2", id, lease);
            await release.ExecuteNonQueryAsync(CancellationToken.None);
        }
    }

    private async Task<Target> Resolve(Guid provider, string badge, string quiz, string revision, CancellationToken token)
    {
        var profile = await profiles.Read(provider, token);
        var course = await catalog.Get(badge, profile.Service);
        RequireRevision(course, revision);
        var group = course.Quizzes?.FirstOrDefault(item => item.Id == quiz);
        if (course.SchemaVersion != Course.AiSchema || group is null) throw new ApiError(404, "not_found");
        return new(course, group, revision, FindLesson(course, group.LessonIds[0]));
    }

    private NpgsqlConnection Connection => (NpgsqlConnection)db.Database.GetDbConnection();

    private async Task LockPublication(Target target, CancellationToken token)
    {
        await using var check = Database.Command(Connection, "SELECT published_revision FROM courses WHERE id=$1 FOR SHARE", target.Id);
        if ((string?)await check.ExecuteScalarAsync(token) != target.Revision)
            throw new ApiError(409, "content_changed");
    }

    private async Task<Session> RequireSession(Guid provider, Target target, Guid id, CancellationToken token, bool locked = false) =>
        await Find(provider, target, id, token, locked) ?? throw new ApiError(404, "not_found");

    private async Task<Session?> Find(Guid provider, Target target, Guid? id, CancellationToken token, bool locked = false, bool startRequest = false)
    {
        var opened = Connection.State == System.Data.ConnectionState.Open;
        if (!opened) await db.Database.OpenConnectionAsync(token);
        try
        {
            var filter = startRequest ? "(started_request=$4 OR attempt_id IS NULL)" : "(id=$4 OR $4::uuid IS NULL)";
            var order = startRequest ? "(started_request=$4) DESC, created_at DESC" : "created_at DESC";
            var lockClause = locked ? "FOR UPDATE" : "";
            await using var command = Database.Command(Connection, $"""
                SELECT id,state::text,attempt_id,COALESCE(lease_until>now(),false) FROM ai_quiz_sessions
                WHERE provider_id=$1 AND revision=$2 AND quiz_id=$3 AND {filter}
                ORDER BY {order} LIMIT 1 {lockClause}
                """, provider, target.Revision, target.Quiz.Id, id);
            await using var reader = await command.ExecuteReaderAsync(token);
            return await reader.ReadAsync(token) ? new(reader.GetGuid(0),
                JsonSerializer.Deserialize<State>(reader.GetString(1), AiLearningClient.Json)!,
                reader.IsDBNull(2) ? null : reader.GetGuid(2), reader.GetBoolean(3)) : null;
        }
        finally { if (!opened) await db.Database.CloseConnectionAsync(); }
    }

    private async Task<AiQuizView> View(Guid provider, Session session, CancellationToken token)
    {
        LearningAttempt? attempt = null;
        if (session.Attempt is Guid id)
        {
            var opened = Connection.State == System.Data.ConnectionState.Open;
            if (!opened) await db.Database.OpenConnectionAsync(token);
            try
            {
                await using var command = Database.Command(Connection,
                    $"SELECT {AttemptColumns(options.ManualPayment)} FROM quiz_attempts q WHERE q.id=$1 AND q.provider_id=$2", id, provider);
                await using var reader = await command.ExecuteReaderAsync(token);
                if (await reader.ReadAsync(token)) attempt = ReadAttempt(reader);
            }
            finally { if (!opened) await db.Database.CloseConnectionAsync(); }
        }
        return Project(session.Id, session.State, attempt);
    }

    private AiQuizView Project(Guid id, State state, LearningAttempt? attempt)
    {
        if (HasMathematicalQuestion(state)) return new(id, [], null, attempt, attempt is null ? "generating" : "result", Enabled);
        var visible = (state.Questions ?? []).Take(state.Replies.Length + 1)
            .Select((question, index) => new AiTurn(question.Text, state.Replies.ElementAtOrDefault(index)?.Text)).ToArray();
        var stage = attempt is not null ? "result" : state.Questions is null ? "generating" : state.Replies.Length == 5 ? "grading" : "answer";
        return new(id, visible, state.Grades?.All(grade => ValidText(grade.Reason, 800)) == true ? state.Grades : null, attempt, stage, Enabled);
    }

    private void RequireEnabled()
    {
        if (!Enabled) throw new ApiError(503, "ai_unavailable");
    }

    private static string Serialize(State state) => JsonSerializer.Serialize(state, AiLearningClient.Json);

    private static bool ValidText(AiText? value, int max) =>
        value is not null && !string.IsNullOrWhiteSpace(value.En) && value.En.Length <= max &&
        !string.IsNullOrWhiteSpace(value.Bn) && value.Bn.Length <= max && !ConceptualLearning.ContainsMath(value.En) && !ConceptualLearning.ContainsMath(value.Bn);

    private static bool HasMathematicalQuestion(State state) => state.Questions?.Any(HasMathematics) == true;

    private static bool HasMathematics(AiQuestion question) => ConceptualLearning.ContainsMath(question.Text.En) ||
        ConceptualLearning.ContainsMath(question.Text.Bn) || ConceptualLearning.ContainsMath(question.Rubric) ||
        ConceptualLearning.ContainsMath(question.Objective);

    private static void ValidateQuestions(AiQuestion[]? questions, int blocks)
    {
        static string Normalize(string value) => string.Concat(value.Normalize().Where(character => !char.IsPunctuation(character) && !char.IsWhiteSpace(character))).ToLowerInvariant();
        if (questions is not { Length: 5 } ||
            questions.Any(q => q is null || !ValidText(q.Text, 700) || string.IsNullOrWhiteSpace(q.Rubric) ||
                q.Rubric.Length > 1600 || HasMathematics(q) || string.IsNullOrWhiteSpace(q.Objective) || q.Objective.Length > 240 ||
                q.Evidence is not { Length: > 0 and <= 12 } || q.Evidence.Any(index => index < 0 || index >= blocks)) ||
            questions.Select(q => Normalize(q.Text.En)).Distinct().Count() != 5 ||
            questions.Select(q => Normalize(q.Text.Bn)).Distinct().Count() != 5 ||
            questions.Select(q => Normalize(q.Objective)).Distinct().Count() != 5)
            throw new ApiError(503, "ai_unavailable");
    }

    [GeneratedRegex(@"(?i)https?://|[^\s@]+@[^\s@]+\.\w{2,}|(?:\p{Nd}[\s().+-]*){8,}")]
    private static partial Regex ContactDetails();
}
