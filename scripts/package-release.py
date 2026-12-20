"""Assemble a fresh release from explicit inputs. No source PDFs, sessions or settings."""
import hashlib
from pathlib import Path
import sys
import tarfile


root = Path(__file__).resolve().parents[1]
build = Path(sys.argv[1]).resolve()
if build.parent != root / ".local" or not build.name.startswith("release"):
    raise SystemExit("Expected a project-local release directory.")
inputs = {}
for part in ("api", "web"):
    for file in (build / part).rglob("*"):
        if file.is_file():
            name = file.relative_to(build).as_posix()
            if (file.is_symlink() or not file.resolve().is_relative_to(build)
                    or file.suffix.lower() in (".env", ".pem", ".pfx", ".pdf", ".key", ".dump")
                    or "appsettings.local" in name.lower() or "/uploads/" in name
                    or "/course-assets/admin-" in name or ".env." in name):
                raise SystemExit("Unexpected private content in build output.")
            if file.name not in {"appsettings.Development.json", "appsettings.Example.json",
                                 "ElakarTechnician.Api.exe"} and file.suffix.lower() != ".pdb":
                inputs[name] = file
for required in ("api/ElakarTechnician.Api.dll", "api/appsettings.json", "web/admin/index.html", "web/quiz.html"):
    if required not in inputs:
        raise SystemExit(f"Missing {required}")
learning = root / "backend/ai-learning"
for name in ("requirements.txt", "service.py", "pyproject.toml"):
    inputs["learning/" + name] = learning / name
for module in (learning / "elakar_learning").rglob("*.py"):
    if module.is_symlink() or not module.resolve().is_relative_to(learning / "elakar_learning"):
        raise SystemExit("Unexpected link in the learning package.")
    inputs["learning/" + module.relative_to(learning).as_posix()] = module
if "learning/elakar_learning/__main__.py" not in inputs:
    raise SystemExit("Missing learning package entry point.")
for name in ("api.env.example", "learning.env.example", "elakar-api.service", "elakar-learning@.service",
             "nginx.conf", "nginx-pdf-uploads.conf", "grant-learning.sql"):
    inputs["deployment/" + name] = root / "backend/deployment" / name
inputs["README.md"] = root / "docs/release.md"
inputs["ubuntu-docker.md"] = root / "docs/ubuntu-docker.md"
archive = build.with_suffix(".tar.gz")
with tarfile.open(archive, "w:gz") as package:
    for name, path in sorted(inputs.items()):
        package.add(path, arcname=name, recursive=False)
with tarfile.open(archive, "r:gz") as package:
    if set(package.getnames()) != set(inputs):
        raise SystemExit("Archive file list mismatch.")
with archive.open("rb") as stream:
    checksum = hashlib.file_digest(stream, "sha256").hexdigest()
archive.with_suffix(".sha256").write_text(f"{checksum}  {archive.name}\n", encoding="ascii")
print(f"Packaged {len(inputs)} files in {archive} (SHA256 {checksum}).")
