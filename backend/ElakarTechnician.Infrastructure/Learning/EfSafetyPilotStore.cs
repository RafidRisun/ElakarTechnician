using System.Text.Json;
using ElakarTechnician.Application.Learning;
using ElakarTechnician.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.Learning;

internal sealed class EfSafetyPilotStore(ElakarDbContext db) : ISafetyPilotStore
{
    public async Task<SavedSafetyPilot?> Read(Guid provider, CancellationToken ct)
    {
        var row = await db.Set<SafetyPilotRow>().AsNoTracking()
            .SingleOrDefaultAsync(session => session.ProviderId == provider, ct);
        return row is null ? null : new(row.Version, JsonSerializer.Deserialize<SafetyPilotConversation>(row.Conversation)!);
    }

    public async Task<bool> Save(Guid provider, Guid? expected, SavedSafetyPilot next, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(next.Conversation);
        if (expected is null)
        {
            var inserted = await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO safety_pilot_sessions (provider_id, version, conversation)
                VALUES ({provider}, {next.Version}, CAST({json} AS jsonb))
                ON CONFLICT (provider_id) DO NOTHING
                """, ct);
            return inserted == 1;
        }

        var updated = await db.Set<SafetyPilotRow>()
            .Where(row => row.ProviderId == provider && row.Version == expected)
            .ExecuteUpdateAsync(update => update
                .SetProperty(row => row.Version, next.Version)
                .SetProperty(row => row.Conversation, json), ct);
        return updated == 1;
    }
}
