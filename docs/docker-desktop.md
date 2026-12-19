# Elakar Technician on Docker Desktop

Use Docker Desktop with Linux containers. The default setup stays on this PC, with simulated phone verification, SMS disabled and manual badge payment review. It runs a static Expo web export, Course Studio, the .NET API and PostgreSQL with PostGIS and pgvector. There is no separate Windows startup program.

## Start the app

1. Open Docker Desktop and wait for the engine to start. Open PowerShell in the folder containing [compose.yaml](../compose.yaml). On the prepared PC, run `Set-Location -LiteralPath 'X:\Elakar Mechanic\ElakarTechnician'`.
2. **On a fresh checkout only**, copy [.env.example](../.env.example) to `.env`. Set `ELAKAR_DB_PASSWORD` to a new random password, for example 64 random hexadecimal characters from a password manager. Leave the two AI values blank unless enabling learning. Keep an existing `.env` and its password. The prepared PC already has this file.
3. Run the following commands. Docker downloads dependencies on the first build, which can take several minutes. You can close PowerShell after startup succeeds.

```powershell
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

4. In **Docker Desktop → Containers**, expand **elakartechnician**. Check that `db`, `api` and `web` are healthy. The project name follows the folder name unless overridden. Click the published port beside `web` or open [the app](http://localhost:8082).
5. Open [API health](http://localhost:8082/api/health). A fresh installation returns `{"status":"ok","demo":true,"courseCount":0}`. Register a test technician from **Work**, or follow the [first admin steps](#first-admin) to manage content.

| Service | What it does | How to reach it |
| --- | --- | --- |
| web | nginx serves the Expo export and forwards API, map and media requests | [App](http://localhost:8082) · [Course Studio](http://localhost:8082/admin) · [Map](http://localhost:8082/map.html) |
| api | .NET 10 applies EF migrations and handles requests | Through the web address |
| db | PostgreSQL 18 with PostGIS 3.6 and pgvector | Private Docker network. Use `docker compose exec db psql -U elakar -d elakar` if needed. |

## Daily use

Use the project's **Stop** and **Start** buttons in [Docker Desktop's Containers view](https://docs.docker.com/desktop/use-desktop/container/). Select a service to see its **Logs**. For updates, rerun the build command so Docker picks up changes to the source and configuration.

| Task | PowerShell command |
| --- | --- |
| Stop, keeping the containers and data | `docker compose stop` |
| Start or recreate missing services | `docker compose up -d --wait` |
| Rebuild after edits or a pull | `docker compose up -d --build --wait` |
| See recent logs | `docker compose logs --tail 80 db api web` |
| Remove the containers while keeping named volumes | `docker compose down` |
| Run API tests against a disposable database | `docker compose run --rm --build api-test` |

**Keep the volumes.** `docker compose down -v` deletes project volumes. A normal [Compose down](https://docs.docker.com/reference/cli/docker/compose/down/) preserves them. See [Compose up](https://docs.docker.com/reference/cli/docker/compose/up/) for rebuild and health options.

## First admin

From the project folder, run this once for a new Docker database. Choose a fresh filename if you already have a credentials file. Run the copy command only after the API reports successful creation.

```powershell
New-Item -ItemType Directory -Force -Path .local | Out-Null
docker compose exec api dotnet ElakarTechnician.Api.dll --create-admin admin --credentials-file /data/admin/first-login.json
docker compose cp api:/data/admin/first-login.json .local/docker-admin-first-login.json
```

Open `.local/docker-admin-first-login.json` privately before replacing the API container. Sign in at [Course Studio](http://localhost:8082/admin) and change the password. Remove both temporary copies after signing in. The command won't reset an existing administrator. Provider credentials are separate. See [Course Studio](admin-dashboard.md).

## PDF learning and quizzes

The app works without a Gemini key. To import books or enable AI assessments, set `ELAKAR_AI_PASSWORD` and `ELAKAR_AI_TOKEN` in `.env` to two different random 64-character hex strings. If `.local/ai-learning.env` is missing, create the `.local` directory and copy [the private settings template](../backend/ai-learning/local.env.example) there under that filename. Keep existing settings. Set `GEMINI_API_KEY` only in this private file and review the daily and minute budgets. Keep AI_VECTOR_SEARCH=1 to retrieve approved lesson blocks. On an older checkout, back up first and rebuild the database image before applying migrations. The new image supplies the required vector extension.

```powershell
docker compose -f compose.yaml -f compose.learning.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.learning.yaml ps -a
docker compose exec api curl -fsS http://127.0.0.1:8910/health
```

`learning-grants` should exit with code 0. It sets up the restricted database login after migrations. Expect `learning` to be healthy, `worker` running and the private health response to show `"worker":true`. This checks local readiness without testing the key or consuming model quota. Only submit PDFs cleared for external processing. Follow the [publishing steps](release.md).

After changing model settings, repeat the learning `up` command to apply the new environment. Use the same `-f` options with `up`, `stop`, `logs` and `down` while using learning. To switch back, first run `docker compose -f compose.yaml -f compose.learning.yaml down`, then `docker compose up -d --wait`.

## Expo Go on a phone

This optional mode exposes the development server and demo site on one PC network address. Use a trusted private network only. Connect the phone to that network, install a compatible [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) version of Expo Go, and use `ipconfig` to find the PC's LAN IPv4 address. Replace the example below in the same PowerShell session.

```powershell
$env:ELAKAR_LAN_IP = '192.168.1.20'
docker compose -f compose.yaml -f compose.expo.yaml up -d --build --wait
docker compose -f compose.yaml -f compose.expo.yaml logs expo
```

Check `http://192.168.1.20:8082/api/health` on the phone with your IP. Scan the QR from the Expo logs or open `exp://192.168.1.20:8081` in Expo Go. If sign-in is required, run `docker compose -f compose.yaml -f compose.expo.yaml exec expo npx expo login`, use the same account on the phone, then restart the Expo service. The Expo account volume holds private sign-in state. Rebuild after source edits. For both optional features, include both additional Compose files on each command.

Keep browser administration on [localhost](http://localhost:8082/admin). To stop sharing on the network, run `docker compose -f compose.yaml -f compose.expo.yaml down`, then start the default stack again.

## Data and recovery

Docker keeps the database in `elakar_db`, provider photos in `profile_photos`, course figures in `course_images` and optional private source PDFs in `books`. The volume names in Docker Desktop have a project prefix. Keep the same project name when moving or renaming the folder. Back up these volumes together while stopped and keep a protected copy of the private settings.

The previous Windows database, uploaded files and private settings remain separate. A fresh Docker volume starts empty. To transfer saved data, use a PostgreSQL logical backup and restore with matching media and book files. Keep the original files until you verify the restored app. Never mount a Windows PostgreSQL data folder as a Linux database volume.

| Problem | What to check |
| --- | --- |
| No project in Docker Desktop | Start the Linux engine and run `docker compose up -d --build --wait` from the repository root. |
| Port 8082 is occupied | Set `ELAKAR_WEB_PORT=8083` in `.env` and rerun `docker compose up -d --wait`. Open port 8083. Use a separate port from Expo Go's 8081. |
| Database password failed | Restore the password used when the volume was initialized. Editing `.env` alone cannot rotate an existing PostgreSQL password. |
| API unhealthy or 502 | Check `docker compose logs --tail 80 db api`. The API needs a healthy database and completed migrations. |
| Browser sign-in fails | Open the site on localhost using the configured port. Do not mix hostnames during a session. |
| Learning is unavailable | Check the private key file, worker status and logs with the learning Compose options. A missing key leaves the default setup usable. |
