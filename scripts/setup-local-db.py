"""Create an isolated PostgreSQL 18 + PostGIS demo cluster on Windows."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import urllib.request
import zipfile

root = Path(__file__).resolve().parents[1]
local = root / ".local"
runtime = local / "pgsql"
data = local / "pgdata"
port = "55432"
source = Path(os.environ.get("ELAKAR_POSTGRES_HOME", r"C:\Program Files\PostgreSQL\18"))
url = "https://download.osgeo.org/postgis/windows/pg18/postgis-bundle-pg18-3.6.2x64.zip"
local.mkdir(exist_ok=True)

def run(name, *args, check=True, capture=False):
    return subprocess.run([str(runtime / "bin" / (name + ".exe")), *args], check=check,
                          capture_output=capture, text=True, creationflags=subprocess.CREATE_NO_WINDOW)

if not (runtime / "share/extension/postgis.control").exists():
    if not (source / "bin/initdb.exe").exists():
        raise SystemExit("Install PostgreSQL 18 or set ELAKAR_POSTGRES_HOME. See README.md.")
    archive_path = local / "postgis-pg18.zip"
    if not archive_path.exists():
        print("Downloading official PostGIS binaries...", flush=True)
        urllib.request.urlretrieve(url, archive_path)
    expected = urllib.request.urlopen(url + ".md5", timeout=30).read().decode().split()[0]
    actual = hashlib.md5(archive_path.read_bytes()).hexdigest()
    if actual.lower() != expected.lower():
        raise SystemExit("PostGIS archive checksum mismatch. Remove .local/postgis-pg18.zip and retry.")
    for directory in ("bin", "lib", "share"):
        shutil.copytree(source / directory, runtime / directory, dirs_exist_ok=True)
    with zipfile.ZipFile(archive_path) as archive:
        for member in archive.infolist():
            relative = Path(*Path(member.filename).parts[1:])
            if not relative.parts or relative.parts[0] not in ("bin", "lib", "share"): continue
            target = (runtime / relative).resolve()
            if not target.is_relative_to(runtime.resolve()): raise SystemExit("Unsafe archive path")
            if member.is_dir(): target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(member) as src, target.open("wb") as dst: shutil.copyfileobj(src, dst)
password_file = local / "db-password.txt"
if not password_file.exists():
    if data.exists(): raise SystemExit("Database exists but its password file is missing. Restore the file; no changes made.")
    password_file.write_text(secrets.token_urlsafe(32), encoding="utf-8")
password = password_file.read_text().strip()
if not (data / "PG_VERSION").exists():
    run("initdb", "-D", str(data), "-U", "elakar", "--pwfile=" + str(password_file),
        "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C")
    with (data / "postgresql.conf").open("a") as settings:
        settings.write("\nlisten_addresses = '127.0.0.1'\nport = 55432\n")
if run("pg_ctl", "-D", str(data), "status", check=False, capture=True).returncode != 0:
    run("pg_ctl", "-D", str(data), "-l", str(local / "postgres.log"), "-w", "start")
os.environ["PGPASSWORD"] = password
exists = run("psql", "-h", "127.0.0.1", "-p", port, "-U", "elakar", "-d", "postgres",
             "-Atc", "SELECT 1 FROM pg_database WHERE datname='elakar'", capture=True)
if exists.stdout.strip() != "1":
    run("createdb", "-h", "127.0.0.1", "-p", port, "-U", "elakar", "elakar")
config_path = root / "backend/ElakarTechnician.Api/appsettings.Local.json"
if not config_path.exists():
    config_path.write_text(json.dumps({"ConnectionStrings": {"Database":
        "Host=127.0.0.1;Port=55432;Database=elakar;Username=elakar;Password=" + password}}, indent=2))
run("psql", "-h", "127.0.0.1", "-p", port, "-U", "elakar", "-d", "elakar", "-v", "ON_ERROR_STOP=1",
    "-c", "CREATE EXTENSION IF NOT EXISTS postgis; SELECT PostGIS_Version();")
print("Isolated project database is ready on 127.0.0.1:55432. Existing PostgreSQL services were not changed.")
