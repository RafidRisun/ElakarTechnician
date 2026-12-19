"""Compare a clean EF installation with an adopted legacy database."""
import json
import os
from pathlib import Path
import subprocess
import uuid
from concurrent.futures import ThreadPoolExecutor

root = Path(__file__).resolve().parents[1]
api = root / "backend/ElakarTechnician.Api"
inventory = root / "backend/ElakarTechnician.Infrastructure/Persistence/BaselineSchema.sql"
dll = Path(os.environ.get("ELAKAR_TEST_API_DLL", str(api / "bin/Debug/net10.0/ElakarTechnician.Api.dll")))
psql = os.environ.get("ELAKAR_TEST_PSQL") or (root / ".local/pgsql/bin/psql.exe" if os.name == "nt" else "psql")
password = os.environ.get("ELAKAR_TEST_DB_PASSWORD") or (root / ".local/db-password.txt").read_text().strip()
port = os.environ.get("ELAKAR_TEST_DB_PORT", "55432")
env = {**os.environ, "PGPASSWORD": password}
legacy_files = sorted((api / "Sql").glob("*.sql"))
check_count = 0


def sql(database, *, statement=None, file=None):
    command = [str(psql), "-h", "127.0.0.1", "-p", port, "-U", "elakar", "-v", "ON_ERROR_STOP=1",
               "-q", "-A", "-t", "-d", database]
    if file:
        command += ["-f", str(file)]
    else:
        command += ["-c", statement]
    return subprocess.run(command, env=env, capture_output=True, text=True, check=True).stdout.strip()


def check(value, message):
    global check_count
    if not value:
        raise AssertionError(message)
    check_count += 1
    print("PASS " + message, flush=True)


def provision_legacy(database, files):
    sql(database, statement="CREATE TABLE schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())")
    for file in files:
        sql(database, file=file)
        sql(database, statement=f"INSERT INTO schema_migrations(name) VALUES ('{file.name}')")


def upgrade(database):
    settings = {**env, "ConnectionStrings__Database": f"Host=127.0.0.1;Port={port};Database={database};Username=elakar;Password={password}",
                "Sms__Enabled": "false", "Demo__Enabled": "true"}
    return subprocess.run(["dotnet", str(dll), "--migrate-database"], cwd=api, env=settings,
                          capture_output=True, text=True, timeout=60)


def require_upgrade(database):
    result = upgrade(database)
    if result.returncode:
        raise AssertionError(result.stderr[-3000:])


def history(database):
    return sql(database, statement='SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY "MigrationId"')


created = []
try:
    suffix = uuid.uuid4().hex[:12]
    clean, legacy, drifted, unknown = [f"elakar_ef_{kind}_{suffix}" for kind in ("clean", "legacy", "drift", "unknown")]
    for database in (clean, legacy, drifted, unknown):
        sql("postgres", statement=f"CREATE DATABASE {database}")
        created.append(database)

    require_upgrade(clean)
    clean_history = history(clean)
    migrations = clean_history.splitlines()
    check(migrations[0].endswith("_InitialCreate") and any(name.endswith("_AddSafetyPilot") for name in migrations),
          "empty database receives both the EF baseline and safety practice storage")
    check(sql(clean, statement="""SELECT format_type(atttypid, atttypmod) FROM pg_attribute
        WHERE attrelid='ai.lesson_vectors'::regclass AND attname='embedding'""") == "vector(768)",
          "lesson retrieval uses native pgvector with exactly 768 dimensions")
    check(sql(clean, statement="SELECT to_regclass('public.schema_migrations') IS NULL") == "t",
          "clean installation uses EF migration history")

    provision_legacy(legacy, legacy_files)
    sql(legacy, statement="""
        INSERT INTO providers (id, phone, name, password_hash, service, area, location)
        VALUES ('00000000-0000-0000-0000-000000000001', '01700000000', 'Migration Fixture',
                'test-only', 'Electrician', 'Dhaka', ST_SetSRID(ST_MakePoint(90.41,23.81),4326)::geography);
        INSERT INTO sessions (token_hash, provider_id, expires_at)
        VALUES ('fixture', '00000000-0000-0000-0000-000000000001', now() + interval '1 day');
        INSERT INTO quiz_attempts (id, provider_id, badge, course_key, score)
        VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001',
                'safety', 'fixture-revision', 8);
        INSERT INTO badge_invoices (provider_id, badge, attempt_id, provider_name, amount_bdt, recipient, support_phone)
        VALUES ('00000000-0000-0000-0000-000000000001', 'safety', '00000000-0000-0000-0000-000000000002',
                'Migration Fixture', 200, '01700000000', '01700000000');
        INSERT INTO manual_badges(provider_id,badge,invoice_reference,enabled,version)
        SELECT provider_id,badge,reference,true,1 FROM badge_invoices;
        SELECT nextval('badge_invoices_reference_seq');
        INSERT INTO courses(id, schema_version, badge, service, title, title_bn, published_revision)
        VALUES ('retired-safety', 2, 'safety', 'all', 'Retired fixture', 'Retired fixture', 'fixture-revision');
        INSERT INTO course_publications(course_id, revision, serialized_content)
        VALUES ('retired-safety', 'fixture-revision', '{}');
        """)
    invariant = json.loads(sql(legacy, file=inventory))
    installed = json.loads(sql(clean, file=inventory))
    check(invariant["postgis"] == installed["postgis"] and all(
        all(item in (installed[part] or []) for item in (items or [])
            if "courses_schema_version_check" not in json.dumps(item))
        for part, items in invariant.items() if part != "postgis"
    ), "the latest EF schema retains every legacy table, column, function, index, default and trigger")
    with ThreadPoolExecutor(max_workers=2) as attempts:
        list(attempts.map(require_upgrade, [legacy, legacy]))
    check(history(legacy) == clean_history, "concurrent adoption records exactly the same EF migration history")
    check(sql(legacy, statement="SELECT count(*) FROM providers JOIN sessions ON providers.id = sessions.provider_id") == "1",
          "adoption retains existing accounts and sessions")
    invoice = sql(legacy, statement="SELECT reference FROM badge_invoices WHERE badge='safety'")
    next_reference = sql(legacy, statement="SELECT nextval('badge_invoices_reference_seq')")
    check((invoice, next_reference) == ("100001", "100003"),
          "adoption preserves the existing invoice and advances its sequence without a collision")
    check(sql(legacy, statement="SELECT enabled FROM manual_badges WHERE badge='safety' AND version=1") == "t",
          "retiring content preserves the previously enabled badge")
    check(sql(legacy, statement="""
        SELECT c.published_revision IS NULL AND c.version=2 AND EXISTS(
            SELECT FROM course_publications p WHERE p.course_id=c.id AND p.revision='fixture-revision'
        ) AND EXISTS(SELECT FROM quiz_attempts WHERE course_key='fixture-revision' AND score=8)
        FROM courses c WHERE id='retired-safety'
        """) == "t", "upgrade retires the old active pointer and preserves its historical snapshot and pass")
    check(sql(clean, statement="""
        SELECT to_regclass('ai.operations') IS NOT NULL AND to_regclass('public.ai_quiz_sessions') IS NOT NULL
            AND to_regclass('ai.book_pages') IS NOT NULL AND to_regclass('public.ai_pdf_uploads') IS NOT NULL
        """) == "t", "clean upgrade creates private and public learning persistence")
    check(json.loads(sql(legacy, file=inventory)) == installed,
          "adoption upgrades the application to the same complete schema as a clean install")

    provision_legacy(drifted, legacy_files[:-1])
    sql(drifted, statement="ALTER TABLE providers ADD COLUMN unexpected text")
    failed = upgrade(drifted)
    check(failed.returncode != 0 and "does not match the verified EF baseline" in failed.stderr,
          "adoption rejects an unexpected column")
    leftover = sql(drifted, statement="""
        SELECT to_regclass('public."__EFMigrationsHistory"') IS NULL
           AND NOT EXISTS (SELECT FROM schema_migrations WHERE name = '010_password_recovery.sql')
           AND NOT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'provider_phone_is_permanent')
        """)
    check(leftover == "t", "failed adoption rolls back newly applied legacy DDL and both history changes")

    sql(drifted, statement="ALTER TABLE providers DROP COLUMN unexpected; ALTER TABLE providers ENABLE ROW LEVEL SECURITY")
    failed = upgrade(drifted)
    check(failed.returncode != 0 and "does not match the verified EF baseline" in failed.stderr,
          "adoption rejects row-level security drift")

    sql(unknown, statement="CREATE TABLE unrelated(id integer)")
    failed = upgrade(unknown)
    check(failed.returncode != 0 and "unrecognized schema" in failed.stderr,
          "a populated database without migration records is rejected")
    print(f"{check_count} EF migration checks passed", flush=True)
finally:
    for database in created:
        sql("postgres", statement=f"DROP DATABASE {database} WITH (FORCE)")
