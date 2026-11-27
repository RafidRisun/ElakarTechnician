using Microsoft.EntityFrameworkCore;
using ElakarTechnician.Infrastructure.Providers;

namespace ElakarTechnician.Infrastructure.Persistence;

internal static class LearningSchema
{
    internal static void Configure(ModelBuilder model)
    {
        model.Entity<LessonProgressRow>(entity =>
        {
            entity.ToTable("lesson_progress", table =>
            {
                table.HasCheckConstraint("lesson_progress_completed_check", "((completed >= 0))");
            });
            entity.HasKey(row => new { row.ProviderId, row.CourseKey }).HasName("lesson_progress_pkey");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.CourseKey).HasColumnName("course_key");
            entity.Property(row => row.Completed).HasColumnName("completed").HasDefaultValueSql("0");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("lesson_progress_provider_id_fkey");
        });

        model.Entity<QuizAttemptRow>(entity =>
        {
            entity.ToTable("quiz_attempts", table =>
            {
                table.HasCheckConstraint("quiz_attempts_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                table.HasCheckConstraint("quiz_attempts_score_check", "((score >= 0))");
                table.HasCheckConstraint("quiz_attempts_score_total_check", "((score <= total))");
                table.HasCheckConstraint("quiz_attempts_total_check", "((total > 0))");
            });
            entity.HasKey(row => row.Id).HasName("quiz_attempts_pkey");
            entity.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.CourseKey).HasColumnName("course_key");
            entity.Property(row => row.Score).HasColumnName("score");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
            entity.Property(row => row.PaidAt).HasColumnName("paid_at");
            entity.Property(row => row.Total).HasColumnName("total").HasDefaultValueSql("10");
            entity.Property(row => row.QuizId).HasColumnName("quiz_id");
            entity.Property(row => row.QualifiesBadge).HasColumnName("qualifies_badge").HasDefaultValue(true);
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("quiz_attempts_provider_id_fkey");
            entity.HasIndex(row => new { row.ProviderId, row.Badge, row.CreatedAt, row.Id }, "quiz_attempts_review_pass_idx").IsDescending(false, false, true, true)
                .IncludeProperties(row => row.CourseKey)
                .HasFilter("(qualifies_badge AND (score >= quiz_pass_score(total)))");
        });

        model.Entity<QuizGroupPassRow>(entity =>
        {
            entity.ToTable("quiz_group_passes");
            entity.HasKey(row => new { row.ProviderId, row.CourseKey, row.QuizId }).HasName("quiz_group_passes_pkey");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.CourseKey).HasColumnName("course_key");
            entity.Property(row => row.QuizId).HasColumnName("quiz_id");
            entity.Property(row => row.AttemptId).HasColumnName("attempt_id");
            entity.Property(row => row.PassedAt).HasColumnName("passed_at").HasDefaultValueSql("now()");
            entity.HasAlternateKey(row => row.AttemptId).HasName("quiz_group_passes_attempt_id_key");
            entity.HasOne<QuizAttemptRow>().WithMany()
                .HasForeignKey(row => row.AttemptId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("quiz_group_passes_attempt_id_fkey");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("quiz_group_passes_provider_id_fkey");
        });

        model.Entity<QuizDrawRow>(entity =>
        {
            entity.ToTable("quiz_draws", table =>
            {
                table.HasCheckConstraint("quiz_draws_question_positions_check", "((cardinality(question_positions) > 0))");
            });
            entity.HasKey(row => row.Id).HasName("quiz_draws_pkey");
            entity.Property(row => row.Id).HasColumnName("id").ValueGeneratedNever();
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.CourseKey).HasColumnName("course_key");
            entity.Property(row => row.QuizId).HasColumnName("quiz_id");
            entity.Property(row => row.QuestionPositions).HasColumnName("question_positions");
            entity.Property(row => row.AttemptId).HasColumnName("attempt_id");
            // The baseline promotes this unique index to the legacy nullable unique constraint.
            entity.HasIndex(row => row.AttemptId, "quiz_draws_attempt_id_key").IsUnique();
            entity.HasOne<QuizAttemptRow>().WithMany()
                .HasForeignKey(row => row.AttemptId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("quiz_draws_attempt_id_fkey");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("quiz_draws_provider_id_fkey");
            entity.HasIndex(row => new { row.ProviderId, row.CourseKey, row.QuizId }, "quiz_draws_open_group").IsUnique()
                .HasFilter("(attempt_id IS NULL)");
        });

        model.Entity<BadgeInvoiceRow>(entity =>
        {
            entity.ToTable("badge_invoices", table =>
            {
                table.HasCheckConstraint("badge_invoices_amount_bdt_check", "((amount_bdt > 0))");
                table.HasCheckConstraint("badge_invoices_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
            });
            entity.HasKey(row => row.Reference).HasName("badge_invoices_pkey");
            entity.Property(row => row.Reference).HasColumnName("reference").UseIdentityAlwaysColumn().HasIdentityOptions(startValue: 100001);
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.AttemptId).HasColumnName("attempt_id");
            entity.Property(row => row.ProviderName).HasColumnName("provider_name");
            entity.Property(row => row.AmountBdt).HasColumnName("amount_bdt");
            entity.Property(row => row.Recipient).HasColumnName("recipient");
            entity.Property(row => row.SupportPhone).HasColumnName("support_phone");
            entity.Property(row => row.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()");
            entity.HasAlternateKey(row => row.AttemptId).HasName("badge_invoices_attempt_id_key");
            entity.HasAlternateKey(row => new { row.ProviderId, row.Badge }).HasName("badge_invoices_provider_id_badge_key");
            entity.HasAlternateKey(row => new { row.Reference, row.ProviderId, row.Badge }).HasName("badge_invoices_reference_provider_id_badge_key");
            entity.HasOne<QuizAttemptRow>().WithMany()
                .HasForeignKey(row => row.AttemptId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("badge_invoices_attempt_id_fkey");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("badge_invoices_provider_id_fkey");
        });

        model.Entity<EarnedBadgeRow>(entity =>
        {
            entity.ToTable("earned_badges", table =>
            {
                table.HasCheckConstraint("earned_badges_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
            });
            entity.HasKey(row => new { row.ProviderId, row.Badge }).HasName("earned_badges_pkey");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.AttemptId).HasColumnName("attempt_id");
            entity.Property(row => row.EarnedAt).HasColumnName("earned_at").HasDefaultValueSql("now()");
            entity.HasAlternateKey(row => row.AttemptId).HasName("earned_badges_attempt_id_key");
            entity.HasOne<QuizAttemptRow>().WithMany()
                .HasForeignKey(row => row.AttemptId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("earned_badges_attempt_id_fkey");
            entity.HasOne<ProviderRow>().WithMany()
                .HasForeignKey(row => row.ProviderId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("earned_badges_provider_id_fkey");
        });

        model.Entity<ManualBadgeRow>(entity =>
        {
            entity.ToTable("manual_badges", table =>
            {
                table.HasCheckConstraint("manual_badges_version_check", "((version > 0))");
            });
            entity.HasKey(row => new { row.ProviderId, row.Badge }).HasName("manual_badges_pkey");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.InvoiceReference).HasColumnName("invoice_reference");
            entity.Property(row => row.Enabled).HasColumnName("enabled");
            entity.Property(row => row.Version).HasColumnName("version");
            entity.HasOne<BadgeInvoiceRow>().WithMany()
                .HasForeignKey(row => new { row.InvoiceReference, row.ProviderId, row.Badge })
                .HasPrincipalKey(row => new { row.Reference, row.ProviderId, row.Badge })
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("manual_badges_invoice_reference_provider_id_badge_fkey");
        });

        model.Entity<ManualBadgeHistoryRow>(entity =>
        {
            entity.ToTable("manual_badge_history", table =>
            {
                table.HasCheckConstraint("manual_badge_history_check", "((enabled <> previous_enabled))");
                table.HasCheckConstraint("manual_badge_history_version_check", "((version > 0))");
            });
            entity.HasKey(row => new { row.ProviderId, row.Badge, row.Version }).HasName("manual_badge_history_pkey");
            entity.Property(row => row.ProviderId).HasColumnName("provider_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.Version).HasColumnName("version");
            entity.Property(row => row.AdminId).HasColumnName("admin_id");
            entity.Property(row => row.InvoiceReference).HasColumnName("invoice_reference");
            entity.Property(row => row.PreviousEnabled).HasColumnName("previous_enabled");
            entity.Property(row => row.Enabled).HasColumnName("enabled");
            entity.Property(row => row.ChangedAt).HasColumnName("changed_at").HasDefaultValueSql("clock_timestamp()");
            entity.HasOne<AdminUserRow>().WithMany()
                .HasForeignKey(row => row.AdminId)
                .OnDelete(DeleteBehavior.NoAction)
                .HasConstraintName("manual_badge_history_admin_id_fkey");
            entity.HasOne<BadgeInvoiceRow>().WithMany()
                .HasForeignKey(row => new { row.InvoiceReference, row.ProviderId, row.Badge })
                .HasPrincipalKey(row => new { row.Reference, row.ProviderId, row.Badge })
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("manual_badge_history_invoice_reference_provider_id_badge_fkey");
        });
    }
}

internal sealed class LessonProgressRow
{
    public Guid ProviderId { get; set; }
    public required string CourseKey { get; set; }
    public int Completed { get; set; }
}

internal sealed class QuizAttemptRow
{
    public Guid Id { get; set; }
    public Guid ProviderId { get; set; }
    public required string Badge { get; set; }
    public required string CourseKey { get; set; }
    public int Score { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public int Total { get; set; }
    public string? QuizId { get; set; }
    public bool QualifiesBadge { get; set; } = true;
}

internal sealed class QuizGroupPassRow
{
    public Guid ProviderId { get; set; }
    public required string CourseKey { get; set; }
    public required string QuizId { get; set; }
    public Guid AttemptId { get; set; }
    public DateTime PassedAt { get; set; }
}

internal sealed class QuizDrawRow
{
    public Guid Id { get; set; }
    public Guid ProviderId { get; set; }
    public required string CourseKey { get; set; }
    public required string QuizId { get; set; }
    public required int[] QuestionPositions { get; set; }
    public Guid? AttemptId { get; set; }
}

internal sealed class BadgeInvoiceRow
{
    public long Reference { get; set; }
    public Guid ProviderId { get; set; }
    public required string Badge { get; set; }
    public Guid AttemptId { get; set; }
    public required string ProviderName { get; set; }
    public int AmountBdt { get; set; }
    public required string Recipient { get; set; }
    public required string SupportPhone { get; set; }
    public DateTime CreatedAt { get; set; }
}

internal sealed class EarnedBadgeRow
{
    public Guid ProviderId { get; set; }
    public required string Badge { get; set; }
    public Guid AttemptId { get; set; }
    public DateTime EarnedAt { get; set; }
}

internal sealed class ManualBadgeRow
{
    public Guid ProviderId { get; set; }
    public required string Badge { get; set; }
    public long InvoiceReference { get; set; }
    public bool Enabled { get; set; }
    public int Version { get; set; }
}

internal sealed class ManualBadgeHistoryRow
{
    public Guid ProviderId { get; set; }
    public required string Badge { get; set; }
    public int Version { get; set; }
    public Guid AdminId { get; set; }
    public long InvoiceReference { get; set; }
    public bool PreviousEnabled { get; set; }
    public bool Enabled { get; set; }
    public DateTime ChangedAt { get; set; }
}
