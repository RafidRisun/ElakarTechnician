using ElakarTechnician.Application.Courses;

namespace ElakarTechnician.Application.Learning;

public sealed record PilotText(string En, string Bn);
public sealed record PilotTarget(string Criterion, string Evidence);
public sealed record PilotOpening(PilotTarget[] Targets, PilotText Question);
public sealed record PilotTurn(PilotText Question, string? Answer);
public sealed record PilotVerdict(bool Credit, string Quote, PilotText Reason);

public interface ISafetyPilotModel
{
    string ModelId { get; }
    void EnsureAvailable();
    Task<PilotOpening> Open(Lesson lesson, CancellationToken ct);
    Task<PilotText> Next(Lesson lesson, PilotTarget[] targets, PilotTurn[] turns, CancellationToken ct);
    Task<PilotVerdict[]> Grade(Lesson lesson, PilotTarget[] targets, PilotTurn[] turns, CancellationToken ct);
}
