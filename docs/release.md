# Elakar Technician release guide

**Web release.** Follow [Vercel, production Docker Compose and rollback](ubuntu-docker.md) for the current deployment. It includes key placement, private database roles, TLS, backups and acceptance. The older systemd packaging instructions below apply only to installations maintained outside Docker.

## Start locally with Docker Desktop

1. Follow the [Docker Desktop guide](docker-desktop.md) to start the app. Use [First admin](docker-desktop.md#first-admin) on a new database. A fresh installation has no active publications.
2. For PDF processing and assessments, configure [the optional learning services](docker-desktop.md#pdf-learning-and-quizzes) with your private [Google AI Studio key](https://aistudio.google.com/apikey). Only the Python containers should receive this key. Local readiness checks cannot establish key validity, model availability or quota.
3. Sign in at [Course Studio](http://localhost:8082/admin) using the configured web port and change the initial password when prompted.
4. In Course Studio select or create the badge draft and assign its trade. For Common Safety use the shared safety badge. Select all source PDFs for that badge together, enter the edition and permissions, approve processing, then start the import. Keep the Docker project running. Reselect the original files to resume an interrupted upload. Once uploaded, processing continues if the browser closes. A stopped worker can resume from saved page and synthesis checkpoints.
5. Inspect the extracted pages, flagged OCR or Vision conflicts, citations and both languages. Apply the draft, check the five lessons and publish. Repeat for the other badges. Earlier publications were retired. Existing awards, payments and historical passes remain. A new badge is invisible to learners until published.

The service uses local Bengali and English OCR first. It sends selected rendered pages and concept text to Gemini. Use material cleared for that processing, translation and publication. Never include private records. Each badge has five conceptual lessons and a short-answer quiz after each lesson. Each new attempt generates five questions together. Answers are graded together after the last reply. Partial understanding earns credit, direct contradictions do not. Each quiz needs four points. Five passes unlock the BDT 200 payment step. The administrator checks payment before activating the badge.

The local application defaults to five generation calls a minute and 50 per UTC day. These are configurable application budgets, not a Google quota guarantee. Set `AI_MINUTE_CALL_LIMIT` and `AI_DAILY_CALL_LIMIT` to fit the project, accounting for other use and separate embedding quotas. Imports leave capacity for assessments. Scans can take multiple days. Quota waits resume automatically. Keep enough private disk space for source files, page text, temporary images and backups. Restart both Python processes after changing settings.

For a new PC, follow [Data and recovery](docker-desktop.md#data-and-recovery). Preserve the database, private books, uploaded files and protected configuration together.

## Legacy systemd release package

Run `npm run release:package` in the source checkout. It produces a timestamped archive and checksum under `.local`. Only published .NET files, the same-origin web export, the Python service, deployment templates and this guide belong in the archive. The server and web artifact contains no credentials, source books or database records. Never upload the project directory or the entire `.local` directory.

## Legacy systemd installation

The templates assume systemd, nginx with an existing HTTPS certificate, a local PostgreSQL database with PostGIS and pgvector, .NET 10 ASP.NET Core runtime, Python 3.12 with venv and Tesseract with the `ben` and `eng` language packs. Use an existing production backup and migration procedure when upgrading. Keep the previous release and a restorable database and media backup. A fresh database starts empty.

1. Extract the archive under `/opt/elakar/releases/<version>`. Point `/opt/elakar/current` to that release. Only `web/` is the nginx document root. Create unprivileged system users `elakar` and `elakar-ai` with primary group `elakar`. Install Python dependencies into `/opt/elakar/venv` with its pip and `-r /opt/elakar/current/learning/requirements.txt`. Check `tesseract --list-langs` for both languages.
2. Create `/var/lib/elakar/books` owned by `elakar:elakar` with mode 0750. Create `/var/lib/elakar/media` owned by the API user with mode 0700. On first install copy the packaged `api/wwwroot` contents into that media directory. Each release must use the persistent media directory as its API web root. Set `ASPNETCORE_WEBROOT=/var/lib/elakar/media` in the API environment. Preserve uploaded profiles and course images across releases. Keep source books separate.
3. Create PostgreSQL login roles `elakar_app` and `elakar_ai` with separate random passwords. Create database `elakar` owned by `elakar_app`. As database administrator, enable PostGIS in that database. Install the pgvector package and run `CREATE EXTENSION IF NOT EXISTS vector;` before migrating. Never grant the AI login access to provider, payment or administrator tables.
4. Copy `deployment/api.env.example` and `deployment/learning.env.example` to `/etc/elakar/api.env` and `/etc/elakar/learning.env`. Restrict both to root with mode 0600. Replace the domain and database password placeholders. Use URL-safe random database passwords, or URL-encode the password in the Python URL. Use exactly the public HTTPS origin without a trailing slash for both CORS entries.

| Setting | Where to put it |
| --- | --- |
| `GEMINI_API_KEY` | Private Google AI Studio key in `learning.env` only |
| `AI_SERVICE_TOKEN` and `AiLearning__ServiceToken` | Generate once with `openssl rand -hex 32` and copy the same value into the two server files |
| `Sms__ApiKey` | sms.bd account key in `api.env` |
| `Sms__VerificationKey` | Generate a separate OTP digest key with `openssl rand -base64 32` and store it in `api.env`. Preserve it across restarts |
| `EXPO_PUBLIC_API_URL` | Public HTTPS origin for native builds only. No credentials or `/api` suffix |

5. Run the following from a root shell on the VPS after filling the two files. The maintenance commands run as the application identities. On an upgrade, stop the old services first. Skip admin creation if the account already exists.

```sh
cd /opt/elakar/current
install -m 0644 deployment/elakar-*.service /etc/systemd/system/
systemctl daemon-reload
systemd-run --wait --collect --pipe -p User=elakar -p WorkingDirectory="$PWD/api" \
  -p EnvironmentFile=/etc/elakar/api.env /usr/bin/dotnet ElakarTechnician.Api.dll --migrate-database
runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -d elakar < deployment/grant-learning.sql
install -d -m 0700 -o elakar -g elakar /var/lib/elakar/admin
systemd-run --wait --collect --pipe -p User=elakar -p WorkingDirectory="$PWD/api" \
  -p EnvironmentFile=/etc/elakar/api.env /usr/bin/dotnet ElakarTechnician.Api.dll \
  --create-admin admin --credentials-file /var/lib/elakar/admin/first-login.txt
systemd-run --wait --collect --pipe -p User=elakar-ai -p WorkingDirectory="$PWD/learning" \
  -p EnvironmentFile=/etc/elakar/learning.env /opt/elakar/venv/bin/python -B -m elakar_learning check
systemctl enable --now elakar-learning@serve elakar-learning@worker elakar-api
curl -fsS http://127.0.0.1:8910/health
curl -fsS http://127.0.0.1:5080/api/health
```

6. Confirm the private health response shows `worker` true. Include `/opt/elakar/current/deployment/nginx.conf` inside the site's TLS server block, then check `nginx -t` before reloading nginx. Redirect public HTTP to HTTPS. Expose only the TLS site and required administrative access. Keep ports 5080, 8910 and PostgreSQL private. Use `/admin` to change the initial password and publish the content.
7. Back up PostgreSQL, private books, public media and protected settings together. Monitor free space, worker failures, quota waits and rejected SMS. Service logs are available through `journalctl -u elakar-api -u elakar-learning@serve -u elakar-learning@worker`. On failure, stop the services before switching releases. If schemas differ, restore the matching database and media backup before restarting.

## Android and iOS

Confirm ownership of the proposed identifier `com.elakartechnician.app` before the first store submission. Associate the source checkout with the owner's EAS project and set `EXPO_PUBLIC_API_URL` in the EAS production environment. Run `eas build --platform all --profile production` with the owner's signing accounts. A web export or JavaScript bundle is not a signed app. Verify real-device signup, OTP, location, photo upload, both languages, quiz resumption, payment and admin approval against the public HTTPS host. Store listing, privacy declarations and account approval remain owner-controlled.
