using ElakarTechnician.Application.Common;
using ElakarTechnician.Application.Courses;

namespace ElakarTechnician.Application.Learning;

public sealed record SafetyPilotView(Guid Id, string Revision, PilotTurn[] Turns, PilotVerdict[]? Grades, int? Score);

public sealed record SafetyPilotConversation(
    Guid Id, string Revision, string ModelId, PilotTarget[] Targets, PilotTurn[] Turns,
    PilotVerdict[]? Grades, DateTimeOffset? LeaseUntil, int StepCalls, DateOnly StartDay, int DailyStarts)
{
    public SafetyPilotView View() => new(Id, Revision, Turns, Grades, Grades?.Count(grade => grade.Credit));
}

public sealed record SavedSafetyPilot(Guid Version, SafetyPilotConversation Conversation);

public interface ISafetyPilotStore
{
    Task<SavedSafetyPilot?> Read(Guid provider, CancellationToken ct);
    Task<bool> Save(Guid provider, Guid? expected, SavedSafetyPilot next, CancellationToken ct);
}

public sealed class SafetyPilot(ICourseCatalog catalog, ISafetyPilotStore store, ISafetyPilotModel model)
{
    private const int Questions = 5;
    private const int MaxStepCalls = 3;
    private const int MaxDailyStarts = 5;

    public async Task<SafetyPilotView?> Read(Guid provider, CancellationToken ct)
    {
        var saved = await store.Read(provider, ct);
        if (saved is null) return null;
        var (course, _) = await Source();
        return saved.Conversation.Revision == course.Key ? saved.Conversation.View() : null;
    }

    public async Task<SafetyPilotView> Start(Guid provider, Guid? previousId, CancellationToken ct)
    {
        var (course, lesson) = await Source();
        var saved = await store.Read(provider, ct);
        var conversation = saved?.Conversation;
        var now = DateTimeOffset.UtcNow;
        var day = DateOnly.FromDateTime(now.UtcDateTime);
        if (conversation is { Turns.Length: 0 } && conversation.ModelId != model.ModelId && !(conversation.LeaseUntil > now))
            conversation = conversation with { ModelId = model.ModelId, LeaseUntil = null, StepCalls = 0 };
        var stale = conversation is not null && conversation.Revision != course.Key;
        var restart = conversation is not null && conversation.Id == previousId
            && (conversation.Grades is not null || Exhausted(conversation, now) || conversation.ModelId != model.ModelId);
        if (conversation is null || stale || restart)
        {
            var starts = conversation?.StartDay == day ? conversation.DailyStarts : 0;
            if (starts >= MaxDailyStarts) throw new ApiError(429, "pilot_daily_limit");
            conversation = new(Guid.NewGuid(), course.Key, model.ModelId, [], [], null, null, 0, day, starts + 1);
        }
        if (conversation.Turns is [] || conversation.Turns[^1].Answer is not null && conversation.Grades is null)
            return await Advance(provider, saved?.Version, conversation, lesson, now, ct);
        return conversation.View();
    }

    public async Task<SafetyPilotView> Answer(Guid provider, Guid id, int turn, string? answer, CancellationToken ct)
    {
        var saved = await store.Read(provider, ct);
        if (saved?.Conversation.Id != id) throw new ApiError(404, "not_found");
        var conversation = saved.Conversation;
        var (course, lesson) = await Source();
        if (course.Key != conversation.Revision) throw new ApiError(409, "content_changed");
        answer = answer?.Trim();
        if (answer is null or { Length: 0 or > 1500 } || turn is < 1 or > Questions)
            throw new ApiError(400, "invalid_request");

        var turns = conversation.Turns;
        if (turn > turns.Length) throw Conflict();
        var existing = turns[turn - 1];
        if (existing.Answer is not null && existing.Answer != answer) throw Conflict();
        if (turn < turns.Length || conversation.Grades is not null) return conversation.View();

        // The lease and submitted answer commit together before any model request.
        turns = turns.ToArray();
        turns[turn - 1] = existing with { Answer = answer };
        return await Advance(provider, saved.Version, conversation with { Turns = turns }, lesson, DateTimeOffset.UtcNow, ct);
    }

    private async Task<SafetyPilotView> Advance(Guid provider, Guid? expected, SafetyPilotConversation conversation,
        Lesson lesson, DateTimeOffset now, CancellationToken ct)
    {
        if (conversation.ModelId != model.ModelId) throw new ApiError(409, "pilot_exhausted");
        if (conversation.LeaseUntil > now) throw new ApiError(503, "pilot_retry");
        if (Exhausted(conversation, now)) throw new ApiError(409, "pilot_exhausted");
        model.EnsureAvailable();
        var lease = new SavedSafetyPilot(Guid.NewGuid(),
            conversation with { LeaseUntil = now.AddSeconds(60), StepCalls = conversation.StepCalls + 1 });
        if (!await store.Save(provider, expected, lease, ct)) throw new ApiError(503, "pilot_retry");

        SafetyPilotConversation next;
        try
        {
            if (conversation.Turns.Length == 0)
            {
                var opening = await model.Open(lesson, ct);
                next = conversation with { Targets = opening.Targets, Turns = [new(opening.Question, null)] };
            }
            else if (conversation.Turns.Length == Questions)
            {
                next = conversation with { Grades = await model.Grade(lesson, conversation.Targets, conversation.Turns, ct) };
            }
            else
            {
                var question = await model.Next(lesson, conversation.Targets, conversation.Turns, ct);
                next = conversation with { Turns = [.. conversation.Turns, new(question, null)] };
            }
        }
        catch (ApiError error)
        {
            var stepCalls = error.Code == "pilot_unavailable" ? conversation.StepCalls : lease.Conversation.StepCalls;
            await store.Save(provider, lease.Version,
                new(Guid.NewGuid(), lease.Conversation with { LeaseUntil = null, StepCalls = stepCalls }), ct);
            throw;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // A disconnected request releases its lease, keeping its answer and call count.
            using var release = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            await store.Save(provider, lease.Version,
                new(Guid.NewGuid(), lease.Conversation with { LeaseUntil = null }), release.Token);
            throw;
        }

        // Finish saving an inference that already returned, even if the client left.
        using var finish = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        if (!await store.Save(provider, lease.Version, new(Guid.NewGuid(), next with { LeaseUntil = null, StepCalls = 0 }), finish.Token))
            throw new ApiError(503, "pilot_retry");
        return next.View();
    }

    private async Task<(Course, Lesson)> Source()
    {
        var course = await catalog.Get("safety", "all");
        var lesson = course.Lessons.FirstOrDefault(item => item.Id == "safe-isolation");
        if (course.Id != "common-safety" || lesson is null) throw new ApiError(503, "pilot_unavailable");
        return (course, lesson);
    }

    private static bool Exhausted(SafetyPilotConversation conversation, DateTimeOffset now) =>
        conversation.StepCalls >= MaxStepCalls && !(conversation.LeaseUntil > now);

    private static ApiError Conflict() => new(409, "pilot_conflict");
}
