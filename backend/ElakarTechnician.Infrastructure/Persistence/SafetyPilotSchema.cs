using ElakarTechnician.Infrastructure.Providers;
using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.Persistence;

// The pilot keeps only each provider's latest practice conversation.
internal sealed class SafetyPilotRow
{
    public Guid ProviderId { get; set; }
    public Guid Version { get; set; }
    public required string Conversation { get; set; }

    internal static void Configure(ModelBuilder model)
    {
        model.Entity<SafetyPilotRow>(entity =>
        {
            entity.ToTable("safety_pilot_sessions");
            entity.HasKey(row => row.ProviderId);
            entity.Property(row => row.ProviderId).HasColumnName("provider_id").ValueGeneratedNever();
            entity.Property(row => row.Version).HasColumnName("version");
            entity.Property(row => row.Conversation).HasColumnName("conversation").HasColumnType("jsonb");
            entity.HasOne<ProviderRow>().WithMany().HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
