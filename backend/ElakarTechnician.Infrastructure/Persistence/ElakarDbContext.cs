using ElakarTechnician.Infrastructure.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;

namespace ElakarTechnician.Infrastructure.Persistence;

public sealed class ElakarDbContext(DbContextOptions<ElakarDbContext> options) : DbContext(options)
{
    internal DbSet<ProviderRow> Providers => Set<ProviderRow>();
    internal DbSet<ProviderSessionRow> Sessions => Set<ProviderSessionRow>();
    internal DbSet<PhoneVerificationChallengeRow> PhoneVerificationChallenges => Set<PhoneVerificationChallengeRow>();
    internal DbSet<AdminUserRow> AdminUsers => Set<AdminUserRow>();
    internal DbSet<AdminSessionRow> AdminSessions => Set<AdminSessionRow>();
    internal DbSet<CourseRow> Courses => Set<CourseRow>();
    internal DbSet<CourseLessonRow> CourseLessons => Set<CourseLessonRow>();
    internal DbSet<CourseQuizGroupRow> CourseQuizGroups => Set<CourseQuizGroupRow>();
    internal DbSet<CourseQuizQuestionRow> CourseQuizQuestions => Set<CourseQuizQuestionRow>();
    internal DbSet<CoursePublicationRow> CoursePublications => Set<CoursePublicationRow>();
    internal DbSet<CourseCatalogImportRow> CourseCatalogImports => Set<CourseCatalogImportRow>();
    internal DbSet<LessonProgressRow> LessonProgress => Set<LessonProgressRow>();
    internal DbSet<QuizAttemptRow> QuizAttempts => Set<QuizAttemptRow>();
    internal DbSet<QuizGroupPassRow> QuizGroupPasses => Set<QuizGroupPassRow>();
    internal DbSet<QuizDrawRow> QuizDraws => Set<QuizDrawRow>();
    internal DbSet<BadgeInvoiceRow> BadgeInvoices => Set<BadgeInvoiceRow>();
    internal DbSet<EarnedBadgeRow> EarnedBadges => Set<EarnedBadgeRow>();
    internal DbSet<ManualBadgeRow> ManualBadges => Set<ManualBadgeRow>();
    internal DbSet<ManualBadgeHistoryRow> ManualBadgeHistory => Set<ManualBadgeHistoryRow>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Each production index has an explicit mapping, including its filter/order.
        configurationBuilder.Conventions.Remove(typeof(ForeignKeyIndexConvention));
    }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.HasPostgresExtension("postgis");
        model.ApplyConfiguration(new ProviderMapping());
        IdentitySchema.Configure(model);
        CourseSchema.Configure(model);
        LearningSchema.Configure(model);
        SafetyPilotRow.Configure(model);
    }
}
