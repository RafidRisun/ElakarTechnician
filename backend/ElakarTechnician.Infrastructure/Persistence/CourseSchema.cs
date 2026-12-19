using Microsoft.EntityFrameworkCore;

namespace ElakarTechnician.Infrastructure.Persistence;

internal static class CourseSchema
{
    internal static void Configure(ModelBuilder model)
    {
        model.Entity<CourseRow>(entity =>
        {
            entity.ToTable("courses", table =>
            {
                table.HasCheckConstraint("courses_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                table.HasCheckConstraint("courses_schema_version_check", "((schema_version = ANY (ARRAY[1, 2, 3])))");
                table.HasCheckConstraint("courses_service_check", "((service = ANY (ARRAY['all'::text, 'Electrician'::text, 'Fridge Mechanic'::text, 'AC Mechanic'::text, 'TV Mechanic'::text])))");
                table.HasCheckConstraint("courses_version_check", "((version > 0))");
            });
            entity.HasKey(row => row.Id).HasName("courses_pkey");
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.SchemaVersion).HasColumnName("schema_version");
            entity.Property(row => row.ContentId).HasColumnName("content_id");
            entity.Property(row => row.Badge).HasColumnName("badge");
            entity.Property(row => row.Service).HasColumnName("service");
            entity.Property(row => row.Title).HasColumnName("title");
            entity.Property(row => row.TitleBn).HasColumnName("title_bn");
            entity.Property(row => row.Version).HasColumnName("version").HasDefaultValueSql("1");
            entity.Property(row => row.PublishedRevision).HasColumnName("published_revision");
            entity.Property(row => row.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()");
            entity.HasAlternateKey(row => new { row.Badge, row.Service }).HasName("courses_badge_service_key");
        });

        model.Entity<CourseLessonRow>(entity =>
        {
            entity.ToTable("course_lessons", table =>
            {
                table.HasCheckConstraint("course_lessons_position_check", "((\"position\" >= 0))");
            });
            entity.HasKey(row => new { row.CourseId, row.Position }).HasName("course_lessons_pkey");
            entity.Property(row => row.CourseId).HasColumnName("course_id");
            entity.Property(row => row.Position).HasColumnName("position");
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Title).HasColumnName("title");
            entity.Property(row => row.TitleBn).HasColumnName("title_bn");
            entity.Property(row => row.Body).HasColumnName("body");
            entity.Property(row => row.BodyBn).HasColumnName("body_bn");
            entity.Property(row => row.Blocks).HasColumnName("blocks").HasColumnType("json");
            entity.HasOne<CourseRow>().WithMany()
                .HasForeignKey(row => row.CourseId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("course_lessons_course_id_fkey");
        });

        model.Entity<CourseQuizGroupRow>(entity =>
        {
            entity.ToTable("course_quiz_groups", table =>
            {
                table.HasCheckConstraint("course_quiz_groups_attempt_size_check", "((attempt_size > 0))");
                table.HasCheckConstraint("course_quiz_groups_position_check", "((\"position\" >= 0))");
            });
            entity.HasKey(row => new { row.CourseId, row.Position }).HasName("course_quiz_groups_pkey");
            entity.Property(row => row.CourseId).HasColumnName("course_id");
            entity.Property(row => row.Position).HasColumnName("position");
            entity.Property(row => row.Id).HasColumnName("id");
            entity.Property(row => row.Title).HasColumnName("title");
            entity.Property(row => row.TitleBn).HasColumnName("title_bn");
            entity.Property(row => row.LessonIds).HasColumnName("lesson_ids");
            entity.Property(row => row.AttemptSize).HasColumnName("attempt_size");
            entity.HasAlternateKey(row => new { row.CourseId, row.Id }).HasName("course_quiz_groups_course_id_id_key");
            entity.HasOne<CourseRow>().WithMany()
                .HasForeignKey(row => row.CourseId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("course_quiz_groups_course_id_fkey");
        });

        model.Entity<CourseQuizQuestionRow>(entity =>
        {
            entity.ToTable("course_quiz_questions", table =>
            {
                table.HasCheckConstraint("course_quiz_questions_answer_check", "(((answer >= '-1'::integer) AND (answer <= 3)))");
                table.HasCheckConstraint("course_quiz_questions_position_check", "((\"position\" >= 0))");
            });
            entity.HasKey(row => new { row.CourseId, row.QuizPosition, row.Position }).HasName("course_quiz_questions_pkey");
            entity.Property(row => row.CourseId).HasColumnName("course_id");
            entity.Property(row => row.QuizPosition).HasColumnName("quiz_position");
            entity.Property(row => row.Position).HasColumnName("position");
            entity.Property(row => row.QuestionText).HasColumnName("question_text");
            entity.Property(row => row.QuestionBn).HasColumnName("question_bn");
            entity.Property(row => row.Options).HasColumnName("options");
            entity.Property(row => row.OptionsBn).HasColumnName("options_bn");
            entity.Property(row => row.Answer).HasColumnName("answer");
            entity.HasOne<CourseQuizGroupRow>().WithMany()
                .HasForeignKey(row => new { row.CourseId, row.QuizPosition })
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("course_quiz_questions_course_id_quiz_position_fkey");
        });

        model.Entity<CoursePublicationRow>(entity =>
        {
            entity.ToTable("course_publications");
            entity.HasKey(row => new { row.CourseId, row.Revision }).HasName("course_publications_pkey");
            entity.Property(row => row.CourseId).HasColumnName("course_id");
            entity.Property(row => row.Revision).HasColumnName("revision");
            entity.Property(row => row.SerializedContent).HasColumnName("serialized_content");
            entity.Property(row => row.PublishedAt).HasColumnName("published_at").HasDefaultValueSql("now()");
            entity.HasOne<CourseRow>().WithMany()
                .HasForeignKey(row => row.CourseId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("course_publications_course_id_fkey");
        });

        model.Entity<CourseCatalogImportRow>(entity =>
        {
            entity.ToTable("course_catalog_imports", table =>
            {
                table.HasCheckConstraint("course_catalog_imports_course_count_check", "((course_count >= 0))");
            });
            entity.HasKey(row => row.Name).HasName("course_catalog_imports_pkey");
            entity.Property(row => row.Name).HasColumnName("name");
            entity.Property(row => row.ImportedAt).HasColumnName("imported_at").HasDefaultValueSql("now()");
            entity.Property(row => row.CourseCount).HasColumnName("course_count");
        });
    }
}

internal sealed class CourseRow
{
    public required string Id { get; set; }
    public int SchemaVersion { get; set; }
    public string? ContentId { get; set; }
    public required string Badge { get; set; }
    public required string Service { get; set; }
    public required string Title { get; set; }
    public required string TitleBn { get; set; }
    public int Version { get; set; }
    public string? PublishedRevision { get; set; }
    public DateTime UpdatedAt { get; set; }
}

internal sealed class CourseLessonRow
{
    public required string CourseId { get; set; }
    public int Position { get; set; }
    public string? Id { get; set; }
    public required string Title { get; set; }
    public required string TitleBn { get; set; }
    public string? Body { get; set; }
    public string? BodyBn { get; set; }
    public string? Blocks { get; set; }
}

internal sealed class CourseQuizGroupRow
{
    public required string CourseId { get; set; }
    public int Position { get; set; }
    public required string Id { get; set; }
    public required string Title { get; set; }
    public required string TitleBn { get; set; }
    public required string[] LessonIds { get; set; }
    public int? AttemptSize { get; set; }
}

internal sealed class CourseQuizQuestionRow
{
    public required string CourseId { get; set; }
    public int QuizPosition { get; set; }
    public int Position { get; set; }
    public required string QuestionText { get; set; }
    public required string QuestionBn { get; set; }
    public required string[] Options { get; set; }
    public required string[] OptionsBn { get; set; }
    public int Answer { get; set; }
}

internal sealed class CoursePublicationRow
{
    public required string CourseId { get; set; }
    public required string Revision { get; set; }
    public required string SerializedContent { get; set; }
    public DateTime PublishedAt { get; set; }
}

internal sealed class CourseCatalogImportRow
{
    public required string Name { get; set; }
    public DateTime ImportedAt { get; set; }
    public int CourseCount { get; set; }
}
