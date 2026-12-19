using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace ElakarTechnician.Infrastructure.Persistence.Migrations;

[DbContext(typeof(ElakarDbContext))]
[Migration("20261213140000_AddResumableBooks")]
public sealed class AddResumableBooks : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        CREATE TABLE ai_pdf_uploads (
            id uuid PRIMARY KEY,
            course_id text NOT NULL REFERENCES courses(id),
            admin_id uuid NOT NULL REFERENCES admin_users(id),
            draft_version int NOT NULL,
            name text NOT NULL,
            edition text NOT NULL,
            permission text NOT NULL,
            size_bytes bigint NOT NULL CHECK(size_bytes >= 8),
            checksum text NOT NULL,
            bytes_received bigint NOT NULL DEFAULT 0 CHECK(bytes_received BETWEEN 0 AND size_bytes),
            completed boolean NOT NULL DEFAULT false
        );
        CREATE INDEX ai_pdf_upload_owner ON ai_pdf_uploads(course_id,admin_id,draft_version,checksum);

        CREATE TABLE ai.import_documents (
            operation uuid NOT NULL REFERENCES ai.operations(id) ON DELETE CASCADE,
            document uuid NOT NULL,
            ordinal int NOT NULL,
            metadata jsonb NOT NULL,
            PRIMARY KEY(operation,document)
        );
        CREATE TABLE ai.book_pages (
            checksum text NOT NULL,
            version text NOT NULL,
            page int NOT NULL CHECK(page>0),
            data jsonb NOT NULL,
            PRIMARY KEY(checksum,version,page)
        );
        CREATE TABLE ai.import_steps (
            operation uuid NOT NULL REFERENCES ai.operations(id) ON DELETE CASCADE,
            step text NOT NULL,
            data jsonb NOT NULL,
            PRIMARY KEY(operation,step)
        );
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        DROP TABLE ai.import_steps, ai.book_pages, ai.import_documents, ai_pdf_uploads;
        """);
}
