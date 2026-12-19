using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace ElakarTechnician.Infrastructure.Persistence.Migrations;

[DbContext(typeof(ElakarDbContext))]
[Migration("20261219140000_EnableLessonRetrieval")]
public sealed class EnableLessonRetrieval : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        -- The production database owner installs vector before the restricted API starts.
        CREATE EXTENSION IF NOT EXISTS vector;
        ALTER TABLE ai.lesson_vectors
            DROP CONSTRAINT lesson_vectors_embedding_check,
            DROP CONSTRAINT lesson_vectors_pkey,
            ADD COLUMN part integer NOT NULL DEFAULT 0,
            ALTER COLUMN embedding TYPE vector(768) USING embedding::vector(768);

        -- Each search covers just one lesson. Use the leading key for exact, filtered ranking.
        ALTER TABLE ai.lesson_vectors ADD PRIMARY KEY (badge,revision,lesson,model,block,language,part);
        ALTER TABLE ai_learning_work ADD COLUMN dispatch_failures integer NOT NULL DEFAULT 0;

        -- Rebuild derived data from the approved snapshot only, even for older
        -- installations that published with embedding generation disabled.
        CREATE VIEW current_lesson_indexes AS
        SELECT c.id AS course_id, c.version AS draft_version,
            jsonb_build_object('badge', c.id, 'revision', c.published_revision,
                'lessons', (SELECT jsonb_agg(jsonb_build_object(
                    'id', lesson->'Id', 'title', lesson->'Title', 'titleBn', lesson->'TitleBn',
                    'blocks', lesson->'Blocks') ORDER BY ordinal)
                    FROM jsonb_array_elements(p.serialized_content::jsonb->'Lessons')
                        WITH ORDINALITY AS items(lesson,ordinal))) AS payload
        FROM courses c JOIN course_publications p
            ON p.course_id=c.id AND p.revision=c.published_revision
        WHERE c.schema_version=3;

        INSERT INTO ai_learning_work (id,course_id,draft_version,kind,payload)
            SELECT gen_random_uuid(),course_id,draft_version,'index',payload FROM current_lesson_indexes;
        """);

    protected override void Down(MigrationBuilder migrationBuilder) =>
        throw new NotSupportedException("Restore the backup taken before upgrading the vector store.");
}
