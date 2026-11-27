using System;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace ElakarTechnician.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:postgis", ",,");

            // The partial review index refers to this deterministic scoring function.
            migrationBuilder.Sql("""
                CREATE FUNCTION quiz_pass_score(question_count integer) RETURNS integer
                    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS 'SELECT question_count - question_count / 5';
                """);

            migrationBuilder.CreateTable(
                name: "admin_users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    username = table.Column<string>(type: "text", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: false),
                    must_change_password = table.Column<bool>(type: "boolean", nullable: false, defaultValueSql: "true"),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("admin_users_pkey", x => x.id);
                    table.UniqueConstraint("admin_users_username_key", x => x.username);
                });

            migrationBuilder.CreateTable(
                name: "course_catalog_imports",
                columns: table => new
                {
                    name = table.Column<string>(type: "text", nullable: false),
                    imported_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    course_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("course_catalog_imports_pkey", x => x.name);
                    table.CheckConstraint("course_catalog_imports_course_count_check", "((course_count >= 0))");
                });

            migrationBuilder.CreateTable(
                name: "courses",
                columns: table => new
                {
                    id = table.Column<string>(type: "text", nullable: false),
                    schema_version = table.Column<int>(type: "integer", nullable: false),
                    content_id = table.Column<string>(type: "text", nullable: true),
                    badge = table.Column<string>(type: "text", nullable: false),
                    service = table.Column<string>(type: "text", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    title_bn = table.Column<string>(type: "text", nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false, defaultValueSql: "1"),
                    published_revision = table.Column<string>(type: "text", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("courses_pkey", x => x.id);
                    table.UniqueConstraint("courses_badge_service_key", x => new { x.badge, x.service });
                    table.CheckConstraint("courses_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                    table.CheckConstraint("courses_schema_version_check", "((schema_version = ANY (ARRAY[1, 2])))");
                    table.CheckConstraint("courses_service_check", "((service = ANY (ARRAY['all'::text, 'Electrician'::text, 'Fridge Mechanic'::text, 'AC Mechanic'::text, 'TV Mechanic'::text])))");
                    table.CheckConstraint("courses_version_check", "((version > 0))");
                });

            migrationBuilder.CreateTable(
                name: "providers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    phone = table.Column<string>(type: "text", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    service = table.Column<string>(type: "text", nullable: false),
                    area = table.Column<string>(type: "text", nullable: false),
                    location = table.Column<Point>(type: "geography(Point,4326)", nullable: false),
                    photo_url = table.Column<string>(type: "text", nullable: true),
                    demo_verified = table.Column<bool>(type: "boolean", nullable: false, defaultValueSql: "false"),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    present_address = table.Column<string>(type: "text", nullable: true),
                    permanent_address = table.Column<string>(type: "text", nullable: true),
                    workshop_address = table.Column<string>(type: "text", nullable: true),
                    gender = table.Column<string>(type: "text", nullable: true),
                    date_of_birth = table.Column<DateOnly>(type: "date", nullable: true),
                    phone_verified_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("providers_pkey", x => x.id);
                    table.UniqueConstraint("providers_phone_key", x => x.phone);
                    table.CheckConstraint("providers_area_check", "(((length(area) >= 2) AND (length(area) <= 160)))");
                    table.CheckConstraint("providers_gender_check", "(((gender IS NULL) OR (gender = ANY (ARRAY['male'::text, 'female'::text, 'other'::text]))))");
                    table.CheckConstraint("providers_name_check", "(((length(name) >= 2) AND (length(name) <= 100)))");
                    table.CheckConstraint("providers_permanent_address_check", "(((permanent_address IS NULL) OR ((length(permanent_address) >= 2) AND (length(permanent_address) <= 500))))");
                    table.CheckConstraint("providers_present_address_check", "(((present_address IS NULL) OR ((length(present_address) >= 2) AND (length(present_address) <= 500))))");
                    table.CheckConstraint("providers_service_check", "((service = ANY (ARRAY['Electrician'::text, 'Fridge Mechanic'::text, 'AC Mechanic'::text, 'TV Mechanic'::text])))");
                    table.CheckConstraint("providers_workshop_address_check", "(((workshop_address IS NULL) OR ((length(workshop_address) >= 2) AND (length(workshop_address) <= 500))))");
                });

            migrationBuilder.CreateTable(
                name: "admin_sessions",
                columns: table => new
                {
                    token_hash = table.Column<string>(type: "text", nullable: false),
                    admin_id = table.Column<Guid>(type: "uuid", nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("admin_sessions_pkey", x => x.token_hash);
                    table.ForeignKey(
                        name: "admin_sessions_admin_id_fkey",
                        column: x => x.admin_id,
                        principalTable: "admin_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "course_lessons",
                columns: table => new
                {
                    course_id = table.Column<string>(type: "text", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    id = table.Column<string>(type: "text", nullable: true),
                    title = table.Column<string>(type: "text", nullable: false),
                    title_bn = table.Column<string>(type: "text", nullable: false),
                    body = table.Column<string>(type: "text", nullable: true),
                    body_bn = table.Column<string>(type: "text", nullable: true),
                    blocks = table.Column<string>(type: "json", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("course_lessons_pkey", x => new { x.course_id, x.position });
                    table.CheckConstraint("course_lessons_position_check", "((\"position\" >= 0))");
                    table.ForeignKey(
                        name: "course_lessons_course_id_fkey",
                        column: x => x.course_id,
                        principalTable: "courses",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "course_publications",
                columns: table => new
                {
                    course_id = table.Column<string>(type: "text", nullable: false),
                    revision = table.Column<string>(type: "text", nullable: false),
                    serialized_content = table.Column<string>(type: "text", nullable: false),
                    published_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("course_publications_pkey", x => new { x.course_id, x.revision });
                    table.ForeignKey(
                        name: "course_publications_course_id_fkey",
                        column: x => x.course_id,
                        principalTable: "courses",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "course_quiz_groups",
                columns: table => new
                {
                    course_id = table.Column<string>(type: "text", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    id = table.Column<string>(type: "text", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    title_bn = table.Column<string>(type: "text", nullable: false),
                    lesson_ids = table.Column<string[]>(type: "text[]", nullable: false),
                    attempt_size = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("course_quiz_groups_pkey", x => new { x.course_id, x.position });
                    table.UniqueConstraint("course_quiz_groups_course_id_id_key", x => new { x.course_id, x.id });
                    table.CheckConstraint("course_quiz_groups_attempt_size_check", "((attempt_size > 0))");
                    table.CheckConstraint("course_quiz_groups_position_check", "((\"position\" >= 0))");
                    table.ForeignKey(
                        name: "course_quiz_groups_course_id_fkey",
                        column: x => x.course_id,
                        principalTable: "courses",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "lesson_progress",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    course_key = table.Column<string>(type: "text", nullable: false),
                    completed = table.Column<int>(type: "integer", nullable: false, defaultValueSql: "0")
                },
                constraints: table =>
                {
                    table.PrimaryKey("lesson_progress_pkey", x => new { x.provider_id, x.course_key });
                    table.CheckConstraint("lesson_progress_completed_check", "((completed >= 0))");
                    table.ForeignKey(
                        name: "lesson_progress_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "phone_verification_challenges",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    purpose = table.Column<string>(type: "text", nullable: false),
                    phone = table.Column<string>(type: "text", nullable: false),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: true),
                    code_mac = table.Column<byte[]>(type: "bytea", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "statement_timestamp()"),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "(statement_timestamp() + '00:05:00'::interval)"),
                    wrong_attempts = table.Column<int>(type: "integer", nullable: false, defaultValueSql: "0"),
                    delivery = table.Column<string>(type: "text", nullable: false, defaultValueSql: "'pending'::text"),
                    consumed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    superseded_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("phone_verification_challenges_pkey", x => x.id);
                    table.CheckConstraint("phone_verification_challenges_check", "(((purpose <> 'signup'::text) OR (provider_id IS NULL)))");
                    table.CheckConstraint("phone_verification_challenges_check1", "(((delivery <> 'not_sent'::text) OR ((purpose = 'password_reset'::text) AND (provider_id IS NULL))))");
                    table.CheckConstraint("phone_verification_challenges_code_mac_check", "((octet_length(code_mac) = 32))");
                    table.CheckConstraint("phone_verification_challenges_delivery_check", "((delivery = ANY (ARRAY['pending'::text, 'accepted'::text, 'unknown'::text, 'rejected'::text, 'not_sent'::text])))");
                    table.CheckConstraint("phone_verification_challenges_purpose_check", "((purpose = ANY (ARRAY['signup'::text, 'account'::text, 'password_reset'::text])))");
                    table.CheckConstraint("phone_verification_challenges_wrong_attempts_check", "(((wrong_attempts >= 0) AND (wrong_attempts <= 5)))");
                    table.ForeignKey(
                        name: "phone_verification_challenges_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "quiz_attempts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge = table.Column<string>(type: "text", nullable: false),
                    course_key = table.Column<string>(type: "text", nullable: false),
                    score = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    paid_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    total = table.Column<int>(type: "integer", nullable: false, defaultValueSql: "10"),
                    quiz_id = table.Column<string>(type: "text", nullable: true),
                    qualifies_badge = table.Column<bool>(type: "boolean", nullable: false, defaultValueSql: "true")
                },
                constraints: table =>
                {
                    table.PrimaryKey("quiz_attempts_pkey", x => x.id);
                    table.CheckConstraint("quiz_attempts_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                    table.CheckConstraint("quiz_attempts_score_check", "((score >= 0))");
                    table.CheckConstraint("quiz_attempts_score_total_check", "((score <= total))");
                    table.CheckConstraint("quiz_attempts_total_check", "((total > 0))");
                    table.ForeignKey(
                        name: "quiz_attempts_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "sessions",
                columns: table => new
                {
                    token_hash = table.Column<string>(type: "text", nullable: false),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("sessions_pkey", x => x.token_hash);
                    table.ForeignKey(
                        name: "sessions_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "course_quiz_questions",
                columns: table => new
                {
                    course_id = table.Column<string>(type: "text", nullable: false),
                    quiz_position = table.Column<int>(type: "integer", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    question_text = table.Column<string>(type: "text", nullable: false),
                    question_bn = table.Column<string>(type: "text", nullable: false),
                    options = table.Column<string[]>(type: "text[]", nullable: false),
                    options_bn = table.Column<string[]>(type: "text[]", nullable: false),
                    answer = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("course_quiz_questions_pkey", x => new { x.course_id, x.quiz_position, x.position });
                    table.CheckConstraint("course_quiz_questions_answer_check", "(((answer >= '-1'::integer) AND (answer <= 3)))");
                    table.CheckConstraint("course_quiz_questions_position_check", "((\"position\" >= 0))");
                    table.ForeignKey(
                        name: "course_quiz_questions_course_id_quiz_position_fkey",
                        columns: x => new { x.course_id, x.quiz_position },
                        principalTable: "course_quiz_groups",
                        principalColumns: new[] { "course_id", "position" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "badge_invoices",
                columns: table => new
                {
                    reference = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:IdentitySequenceOptions", "'100001', '1', '', '', 'False', '1'")
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge = table.Column<string>(type: "text", nullable: false),
                    attempt_id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider_name = table.Column<string>(type: "text", nullable: false),
                    amount_bdt = table.Column<int>(type: "integer", nullable: false),
                    recipient = table.Column<string>(type: "text", nullable: false),
                    support_phone = table.Column<string>(type: "text", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("badge_invoices_pkey", x => x.reference);
                    table.UniqueConstraint("badge_invoices_attempt_id_key", x => x.attempt_id);
                    table.UniqueConstraint("badge_invoices_provider_id_badge_key", x => new { x.provider_id, x.badge });
                    table.UniqueConstraint("badge_invoices_reference_provider_id_badge_key", x => new { x.reference, x.provider_id, x.badge });
                    table.CheckConstraint("badge_invoices_amount_bdt_check", "((amount_bdt > 0))");
                    table.CheckConstraint("badge_invoices_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                    table.ForeignKey(
                        name: "badge_invoices_attempt_id_fkey",
                        column: x => x.attempt_id,
                        principalTable: "quiz_attempts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "badge_invoices_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "earned_badges",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge = table.Column<string>(type: "text", nullable: false),
                    attempt_id = table.Column<Guid>(type: "uuid", nullable: false),
                    earned_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("earned_badges_pkey", x => new { x.provider_id, x.badge });
                    table.UniqueConstraint("earned_badges_attempt_id_key", x => x.attempt_id);
                    table.CheckConstraint("earned_badges_badge_check", "((badge = ANY (ARRAY['fundamental'::text, 'safety'::text])))");
                    table.ForeignKey(
                        name: "earned_badges_attempt_id_fkey",
                        column: x => x.attempt_id,
                        principalTable: "quiz_attempts",
                        principalColumn: "id");
                    table.ForeignKey(
                        name: "earned_badges_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "quiz_draws",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    course_key = table.Column<string>(type: "text", nullable: false),
                    quiz_id = table.Column<string>(type: "text", nullable: false),
                    question_positions = table.Column<int[]>(type: "integer[]", nullable: false),
                    attempt_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("quiz_draws_pkey", x => x.id);
                    table.CheckConstraint("quiz_draws_question_positions_check", "((cardinality(question_positions) > 0))");
                    table.ForeignKey(
                        name: "quiz_draws_attempt_id_fkey",
                        column: x => x.attempt_id,
                        principalTable: "quiz_attempts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "quiz_draws_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "quiz_group_passes",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    course_key = table.Column<string>(type: "text", nullable: false),
                    quiz_id = table.Column<string>(type: "text", nullable: false),
                    attempt_id = table.Column<Guid>(type: "uuid", nullable: false),
                    passed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("quiz_group_passes_pkey", x => new { x.provider_id, x.course_key, x.quiz_id });
                    table.UniqueConstraint("quiz_group_passes_attempt_id_key", x => x.attempt_id);
                    table.ForeignKey(
                        name: "quiz_group_passes_attempt_id_fkey",
                        column: x => x.attempt_id,
                        principalTable: "quiz_attempts",
                        principalColumn: "id");
                    table.ForeignKey(
                        name: "quiz_group_passes_provider_id_fkey",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "manual_badge_history",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge = table.Column<string>(type: "text", nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    admin_id = table.Column<Guid>(type: "uuid", nullable: false),
                    invoice_reference = table.Column<long>(type: "bigint", nullable: false),
                    previous_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    enabled = table.Column<bool>(type: "boolean", nullable: false),
                    changed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "clock_timestamp()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("manual_badge_history_pkey", x => new { x.provider_id, x.badge, x.version });
                    table.CheckConstraint("manual_badge_history_check", "((enabled <> previous_enabled))");
                    table.CheckConstraint("manual_badge_history_version_check", "((version > 0))");
                    table.ForeignKey(
                        name: "manual_badge_history_admin_id_fkey",
                        column: x => x.admin_id,
                        principalTable: "admin_users",
                        principalColumn: "id");
                    table.ForeignKey(
                        name: "manual_badge_history_invoice_reference_provider_id_badge_fkey",
                        columns: x => new { x.invoice_reference, x.provider_id, x.badge },
                        principalTable: "badge_invoices",
                        principalColumns: new[] { "reference", "provider_id", "badge" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "manual_badges",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge = table.Column<string>(type: "text", nullable: false),
                    invoice_reference = table.Column<long>(type: "bigint", nullable: false),
                    enabled = table.Column<bool>(type: "boolean", nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("manual_badges_pkey", x => new { x.provider_id, x.badge });
                    table.CheckConstraint("manual_badges_version_check", "((version > 0))");
                    table.ForeignKey(
                        name: "manual_badges_invoice_reference_provider_id_badge_fkey",
                        columns: x => new { x.invoice_reference, x.provider_id, x.badge },
                        principalTable: "badge_invoices",
                        principalColumns: new[] { "reference", "provider_id", "badge" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "admin_sessions_expiry_idx",
                table: "admin_sessions",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "phone_verification_created_idx",
                table: "phone_verification_challenges",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "phone_verification_phone_idx",
                table: "phone_verification_challenges",
                columns: new[] { "phone", "created_at" });

            migrationBuilder.CreateIndex(
                name: "providers_location_idx",
                table: "providers",
                column: "location")
                .Annotation("Npgsql:IndexMethod", "gist");

            migrationBuilder.CreateIndex(
                name: "providers_service_idx",
                table: "providers",
                column: "service",
                filter: "demo_verified");

            migrationBuilder.CreateIndex(
                name: "providers_verified_location_idx",
                table: "providers",
                column: "location",
                filter: "(phone_verified_at IS NOT NULL)")
                .Annotation("Npgsql:IndexMethod", "gist");

            migrationBuilder.CreateIndex(
                name: "quiz_attempts_review_pass_idx",
                table: "quiz_attempts",
                columns: new[] { "provider_id", "badge", "created_at", "id" },
                descending: new[] { false, false, true, true },
                filter: "(qualifies_badge AND (score >= quiz_pass_score(total)))")
                .Annotation("Npgsql:IndexInclude", new[] { "course_key" });

            // A nullable unique column cannot be an EF alternate key. Preserve
            // the original database constraint while EF models index uniqueness.
            migrationBuilder.AddUniqueConstraint(
                name: "quiz_draws_attempt_id_key",
                table: "quiz_draws",
                column: "attempt_id");

            migrationBuilder.CreateIndex(
                name: "quiz_draws_open_group",
                table: "quiz_draws",
                columns: new[] { "provider_id", "course_key", "quiz_id" },
                unique: true,
                filter: "(attempt_id IS NULL)");

            migrationBuilder.CreateIndex(
                name: "sessions_expiry_idx",
                table: "sessions",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "sessions_provider_idx",
                table: "sessions",
                column: "provider_id");

            migrationBuilder.Sql("""
                CREATE FUNCTION prevent_provider_phone_change() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    RAISE EXCEPTION 'The registered phone is permanent' USING ERRCODE = '23514';
                END;
                $$;
                CREATE TRIGGER provider_phone_is_permanent BEFORE UPDATE OF phone ON providers
                    FOR EACH ROW WHEN (NEW.phone IS DISTINCT FROM OLD.phone)
                    EXECUTE FUNCTION prevent_provider_phone_change();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "admin_sessions");

            migrationBuilder.DropTable(
                name: "course_catalog_imports");

            migrationBuilder.DropTable(
                name: "course_lessons");

            migrationBuilder.DropTable(
                name: "course_publications");

            migrationBuilder.DropTable(
                name: "course_quiz_questions");

            migrationBuilder.DropTable(
                name: "earned_badges");

            migrationBuilder.DropTable(
                name: "lesson_progress");

            migrationBuilder.DropTable(
                name: "manual_badge_history");

            migrationBuilder.DropTable(
                name: "manual_badges");

            migrationBuilder.DropTable(
                name: "phone_verification_challenges");

            migrationBuilder.DropTable(
                name: "quiz_draws");

            migrationBuilder.DropTable(
                name: "quiz_group_passes");

            migrationBuilder.DropTable(
                name: "sessions");

            migrationBuilder.DropTable(
                name: "course_quiz_groups");

            migrationBuilder.DropTable(
                name: "admin_users");

            migrationBuilder.DropTable(
                name: "badge_invoices");

            migrationBuilder.DropTable(
                name: "courses");

            migrationBuilder.DropTable(
                name: "quiz_attempts");

            migrationBuilder.DropTable(
                name: "providers");

            migrationBuilder.Sql("DROP FUNCTION prevent_provider_phone_change(); DROP FUNCTION quiz_pass_score(integer);");
        }
    }
}
