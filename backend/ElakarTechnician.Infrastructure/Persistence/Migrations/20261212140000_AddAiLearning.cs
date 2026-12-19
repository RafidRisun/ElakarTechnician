using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace ElakarTechnician.Infrastructure.Persistence.Migrations;

[DbContext(typeof(ElakarDbContext))]
[Migration("20261212140000_AddAiLearning")]
public sealed class AddAiLearning : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        ALTER TABLE courses DROP CONSTRAINT courses_schema_version_check;
        ALTER TABLE courses ADD CONSTRAINT courses_schema_version_check CHECK (schema_version IN (1,2,3));
        UPDATE courses SET published_revision=NULL, version=version+1 WHERE published_revision IS NOT NULL;

        CREATE TABLE ai_learning_work (
            id uuid PRIMARY KEY,
            course_id text NOT NULL REFERENCES courses(id),
            draft_version int NOT NULL,
            kind text NOT NULL CHECK (kind IN ('import','index')),
            payload jsonb NOT NULL,
            result jsonb,
            state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','working','ready','failed')),
            next_poll timestamptz NOT NULL DEFAULT now(),
            created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX ai_learning_work_poll ON ai_learning_work(next_poll) WHERE state IN ('queued','working');

        CREATE TABLE ai_quiz_sessions (
            id uuid PRIMARY KEY,
            provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
            course_id text NOT NULL,
            revision text NOT NULL,
            quiz_id text NOT NULL,
            started_request uuid NOT NULL,
            state jsonb NOT NULL,
            lease uuid,
            lease_until timestamptz,
            attempt_id uuid UNIQUE REFERENCES quiz_attempts(id),
            created_at timestamptz NOT NULL DEFAULT now(),
            FOREIGN KEY(course_id,revision) REFERENCES course_publications(course_id,revision),
            UNIQUE(provider_id,revision,quiz_id,started_request)
        );
        CREATE UNIQUE INDEX ai_quiz_one_open ON ai_quiz_sessions(provider_id,revision,quiz_id) WHERE attempt_id IS NULL;
        CREATE INDEX ai_quiz_provider_created ON ai_quiz_sessions(provider_id,created_at);

        CREATE SCHEMA ai;
        REVOKE ALL ON SCHEMA ai FROM PUBLIC;
        CREATE TABLE ai.operations (
            id uuid PRIMARY KEY,
            kind text NOT NULL CHECK (kind IN ('import','index','generate','grade')),
            state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','working','ready','failed')),
            payload jsonb NOT NULL,
            payload_hash text NOT NULL,
            result jsonb,
            lease uuid,
            lease_until timestamptz,
            attempts int NOT NULL DEFAULT 0,
            created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX ai_operation_pending ON ai.operations(created_at) WHERE state IN ('queued','working');

        CREATE TABLE ai.extractions (
            checksum text PRIMARY KEY,
            pages jsonb NOT NULL
        );
        CREATE TABLE ai.lesson_vectors (
            badge text NOT NULL,
            revision text NOT NULL,
            lesson text NOT NULL,
            block int NOT NULL,
            language text NOT NULL,
            sources jsonb NOT NULL,
            model text NOT NULL,
            content_hash text NOT NULL,
            embedding real[] NOT NULL CHECK (cardinality(embedding)=768),
            PRIMARY KEY(badge,revision,lesson,block,language,model)
        );
        CREATE TABLE ai.model_calls (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            operation uuid NOT NULL REFERENCES ai.operations(id),
            called_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE ai.grade_reservations (
            id uuid PRIMARY KEY,
            created_at timestamptz NOT NULL DEFAULT now()
        );
        """);

    protected override void Down(MigrationBuilder migrationBuilder) =>
        throw new NotSupportedException("Restore a pre-upgrade backup to reverse catalog retirement.");
}
