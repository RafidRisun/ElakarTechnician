using Microsoft.EntityFrameworkCore;
using ElakarTechnician.Infrastructure.Providers;

namespace ElakarTechnician.Infrastructure.Persistence;

internal static class IdentitySchema
{
    internal static void Configure(ModelBuilder model)
    {
        model.Entity<ProviderSessionRow>(entity =>
        {
            entity.ToTable("sessions");
            entity.HasKey(row => row.TokenHash).HasName("sessions_pkey");
            entity.Property(row => row.TokenHash).HasColumnName("token_hash");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.ExpiresAt).HasColumnName("expires_at");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("sessions_provider_id_fkey");
            entity.HasIndex(row => row.ExpiresAt, "sessions_expiry_idx");
            entity.HasIndex(row => row.ProviderId, "sessions_provider_idx");
        });

        model.Entity<PhoneVerificationChallengeRow>(entity =>
        {
            entity.ToTable("phone_verification_challenges", table =>
            {
                table.HasCheckConstraint("phone_verification_challenges_check", "(((purpose <> 'signup'::text) OR (provider_id IS NULL)))");
                table.HasCheckConstraint("phone_verification_challenges_check1", "(((delivery <> 'not_sent'::text) OR ((purpose = 'password_reset'::text) AND (provider_id IS NULL))))");
                table.HasCheckConstraint("phone_verification_challenges_code_mac_check", "((octet_length(code_mac) = 32))");
                table.HasCheckConstraint("phone_verification_challenges_delivery_check", "((delivery = ANY (ARRAY['pending'::text, 'accepted'::text, 'unknown'::text, 'rejected'::text, 'not_sent'::text])))");
                table.HasCheckConstraint("phone_verification_challenges_purpose_check", "((purpose = ANY (ARRAY['signup'::text, 'account'::text, 'password_reset'::text])))");
                table.HasCheckConstraint("phone_verification_challenges_wrong_attempts_check", "(((wrong_attempts >= 0) AND (wrong_attempts <= 5)))");
            });
            entity.HasKey(row => row.Id).HasName("phone_verification_challenges_pkey");
            entity.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
            entity.Property(row => row.Purpose).HasColumnName("purpose");
            entity.Property(row => row.Phone).HasColumnName("phone");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.CodeMac).HasColumnName("code_mac");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("statement_timestamp()");
            entity.Property(row => row.ExpiresAt).HasColumnName("expires_at").HasDefaultValueSql("(statement_timestamp() + '00:05:00'::interval)");
            entity.Property(row => row.WrongAttempts).HasColumnName("wrong_attempts").HasDefaultValueSql("0");
            entity.Property(row => row.Delivery).HasColumnName("delivery").HasDefaultValueSql("'pending'::text");
            entity.Property(row => row.ConsumedAt).HasColumnName("consumed_at");
            entity.Property(row => row.SupersededAt).HasColumnName("superseded_at");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("phone_verification_challenges_provider_id_fkey");
            entity.HasIndex(row => row.CreatedAt, "phone_verification_created_idx");
            entity.HasIndex(row => new { row.Phone, row.CreatedAt }, "phone_verification_phone_idx");
        });

        model.Entity<AdminUserRow>(entity =>
        {
            entity.ToTable("admin_users");
            entity.HasKey(row => row.Id).HasName("admin_users_pkey");
            entity.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
            entity.Property(row => row.Username).HasColumnName("username");
            entity.Property(row => row.PasswordHash).HasColumnName("password_hash");
            entity.Property(row => row.MustChangePassword).HasColumnName("must_change_password").HasDefaultValue(true);
            entity.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
            entity.HasAlternateKey(row => row.Username).HasName("admin_users_username_key");
        });

        model.Entity<AdminSessionRow>(entity =>
        {
            entity.ToTable("admin_sessions");
            entity.HasKey(row => row.TokenHash).HasName("admin_sessions_pkey");
            entity.Property(row => row.TokenHash).HasColumnName("token_hash");
            entity.Property(row => row.AdminId).HasColumnName("admin_id");
            entity.Property(row => row.ExpiresAt).HasColumnName("expires_at");
            entity.HasOne<AdminUserRow>().WithMany()
                .HasForeignKey(row => row.AdminId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("admin_sessions_admin_id_fkey");
            entity.HasIndex(row => row.ExpiresAt, "admin_sessions_expiry_idx");
        });
    }
}

internal sealed class ProviderSessionRow
{
    public required string TokenHash { get; set; }
    public Guid ProviderId { get; set; }
    public DateTime ExpiresAt { get; set; }
}

internal sealed class PhoneVerificationChallengeRow
{
    public Guid Id { get; set; }
    public required string Purpose { get; set; }
    public required string Phone { get; set; }
    public Guid? ProviderId { get; set; }
    public required byte[] CodeMac { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public int WrongAttempts { get; set; }
    public required string Delivery { get; set; }
    public DateTime? ConsumedAt { get; set; }
    public DateTime? SupersededAt { get; set; }
}

internal sealed class AdminUserRow
{
    public Guid Id { get; set; }
    public required string Username { get; set; }
    public required string PasswordHash { get; set; }
    public bool MustChangePassword { get; set; } = true;
    public DateTime CreatedAt { get; set; }
}

internal sealed class AdminSessionRow
{
    public required string TokenHash { get; set; }
    public Guid AdminId { get; set; }
    public DateTime ExpiresAt { get; set; }
}
