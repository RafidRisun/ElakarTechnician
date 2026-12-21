# Vercel web app and Ubuntu backend

Visitors use one stable `https://YOUR-PROJECT.vercel.app` address. Vercel
serves the Expo export and Course Studio. [Routing middleware](../middleware.ts)
forwards only API, map and media requests over HTTPS to the VPS, preserving
the browser's first-party sessions. The VPS runs host nginx, .NET, FastAPI,
the worker and PostgreSQL with PostGIS and pgvector. The database and AI
services have no published ports. No app store account is needed.

**Keep the old site running until the replacement passes acceptance.** Inventory
its domain, processes, ports, certificate renewal, data and nginx site files.
Save a restorable off-host backup. A Git checkout contains code only. This stack
starts with an empty database and does not import users, publications or media
from an existing installation. If any existing records must move, rehearse their
transfer and verify record counts and file ownership before cutover. Never
attach an existing PostgreSQL data directory to a different major version.

## 1. Prepare a separate checkout

Use a supported Ubuntu host, preferably Ubuntu 24.04 LTS on x86-64, with Git,
OpenSSL, curl, host nginx and [Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/ubuntu/).
Use a current Docker Engine (28 or newer for [loopback port isolation](https://docs.docker.com/engine/network/port-publishing/))
and a current Compose plugin. Confirm the VPS has enough free memory and disk
to build alongside the old site. Allow public HTTP and HTTPS, restrict SSH to
trusted administrators and keep all application and database ports private.
Check that loopback port 18082 is free.

Run shell examples from a trusted administrative account with Docker access.
For a private repository use an authenticated Git helper, or use its SSH URL with a read-only deploy key. Choose a
new checkout directory. Never put tokens in the clone URL.

```sh
docker version
docker compose version
git clone --branch v1.0.0-rc.1 https://github.com/RafidRisun/ElakarTechnician.git ~/elakar-release
cd ~/elakar-release
git rev-parse HEAD
```

Pin a reviewed release tag for each rollout. The release candidate still needs
live provider, backup, resource and browser checks before public traffic.

## 2. Reserve the Vercel address and configure secrets

Import the GitHub repository into Vercel with `main` as the production branch.
Use the repository root, the **Other** framework preset and Node 24. Keep the
settings in [vercel.json](../vercel.json). The build command is
`npm run build:vercel` and the published directory is `dist`. Keep the assigned
production `.vercel.app` hostname, for example `elakar-demo.vercel.app`. Use
the stable project alias instead of a commit-specific preview URL. An initial
deployment can render the static site before the API is configured. Keep it
out of public use while setting up the backend.

Use your existing public-IP HTTPS endpoint as the upstream if the trusted
certificate and renewal setup are still healthy. A provider hostname with a
valid certificate is also suitable. This does not require purchasing a web
domain. Check the upstream from the actual deployed Vercel site before cutover.
Never use localhost, a self-signed certificate or the frontend URL as this
origin. See [Vercel routing middleware](https://vercel.com/docs/routing-middleware/js-reference)
and [proxy limits](https://vercel.com/docs/limits). The app uploads PDFs in
1 MiB chunks and processes books asynchronously.

Set these two variables in **Vercel → Project → Settings → Environment Variables**
for **Production** only. Redeploy after any change. Never prefix a secret with
`EXPO_PUBLIC_`. Leave `EXPO_PUBLIC_API_URL` unset.

| Vercel variable | Value |
| --- | --- |
| `ELAKAR_API_ORIGIN` | `https://YOUR_PUBLIC_IPV4` or `https://api.example.com` without a trailing slash or `/api` |
| `ELAKAR_EDGE_TOKEN` | Set as sensitive. Generate once with `openssl rand -hex 32` and copy the same value to the VPS |

The Vercel helper forwards the request path, upload offset, session cookies,
browser origin and client IP. It authenticates the upstream request using
the shared token. If configuration is missing or this is a preview deployment,
backend requests return 503. Only the production alias is an approved write
origin. Keep all provider and database credentials exclusively on the VPS.

### VPS secrets

Create a root-only file outside Git. The guard prevents a repeat run from
overwriting existing settings. Preserve this file across releases.

```sh
sudo install -d -m 0700 /etc/elakar
if ! sudo test -e /etc/elakar/production.env; then
  sudo install -m 0600 docker/production.env.example /etc/elakar/production.env
fi
sudoedit /etc/elakar/production.env
```

| Setting in [the template](../docker/production.env.example) | Value |
| --- | --- |
| `ELAKAR_API_HOST` | Public IPv4 address or hostname from the Vercel origin, such as `api.example.com`, with no scheme, port or path |
| `ELAKAR_WEB_HOST` | Stable frontend hostname, such as `elakar-demo.vercel.app`, without a scheme, path or trailing slash |
| `ELAKAR_EDGE_TOKEN` | The same private 64-character hex value as in Vercel |
| `ELAKAR_API_PORT` | Keep 18082 or change the upstream in the host snippet too |
| `ELAKAR_DB_PASSWORD`, `ELAKAR_MIGRATE_PASSWORD`, `ELAKAR_API_PASSWORD`, `ELAKAR_AI_PASSWORD`, `ELAKAR_AI_TOKEN` | Run `openssl rand -hex 32` separately for every value in a private terminal |
| `SMS_VERIFICATION_KEY` | Run `openssl rand -base64 32` once and keep the result stable |
| `SMS_API_KEY` | Live sms.bd account credential |
| `GEMINI_API_KEY` | Paste your Google AI Studio key here. Only FastAPI and its worker receive it |
| `AI_GEMINI_MODEL`, `AI_EMBEDDING_MODEL` | Verify both model IDs against your Google project. See [Gemini embeddings](https://ai.google.dev/gemini-api/docs/embeddings) |
| `AI_MINUTE_CALL_LIMIT`, `AI_DAILY_CALL_LIMIT` | Initial generation budgets of 5/minute and 50/day. Check actual quota, costs and separate embedding usage |

Keep all keys out of Expo, build arguments, terminal history, issue reports
and Git. Avoid printing rendered Compose configuration or container environments.
Anyone who controls the Docker daemon can read container settings. Changing the
owner password in a file alone will not rotate an initialized database.

## 3. Build and check locally on the VPS

Use the following shell function from the checkout in each new terminal. It
selects the production file explicitly. Plain `docker compose up` starts the
local demo. Build one service at a time on a small VPS.

```sh
elakar() {
  sudo docker compose --env-file /etc/elakar/production.env -f compose.production.yaml "$@"
}
elakar config --quiet
elakar --parallel 1 build
elakar up -d --wait --wait-timeout 300
elakar ps -a
curl -fsS http://127.0.0.1:18082/api/health
elakar exec -T api curl -fsS http://learning:8910/health
```

Expect `provision`, `migrate` and `grants` to exit with 0. They install PostGIS
and pgvector, provision separate logins, apply EF migrations and check restricted
rights. Expect healthy db, api and learning services, a running worker,
`demo: false` and `worker: true`. Inspect `elakar logs --tail 80 SERVICE` privately
if any step fails. No paid provider call occurs during health checks. Direct
HTTP requests to other API routes should fail. HTTPS requests to those routes require the authenticated Vercel proxy.

On a fresh database only, create the first administrator with the running API.
Read the generated password in a private terminal, store it securely, and
change it at first HTTPS login. The credentials file is local to the container.

```sh
elakar exec -T api dotnet ElakarTechnician.Api.dll --create-admin admin --credentials-file /data/admin/first-login.json
elakar exec -T api cat /data/admin/first-login.json
```

After a successful password change, remove that one file with
`elakar exec -T api rm /data/admin/first-login.json`. Skip bootstrap on upgrades.

## 4. Test the HTTPS route before switching traffic

The recorded VPS configuration uses a public IPv4 certificate and a dedicated
`/etc/nginx/sites-available/elakar-api` server with a temporary response. First
verify the current certificate, timer, deploy hook and HTTP ACME route. Keep
the unrelated client website, its certificates and SSH settings unchanged.

```sh
sudo nginx -t
sudo certbot certificates
sudo certbot renew --dry-run --run-deploy-hooks --cert-name YOUR_IP_CERTIFICATE_NAME
```

Back up the dedicated Elakar site file outside `sites-enabled`. For an IP
certificate preserve its existing default TLS listener, certificate paths and
renewal route. Replace the temporary success response in that server with
the include below. Remove a conflicting server-wide `return` or existing
`location /` from that Elakar block only. Do not create a second default server.
For a new hostname, instead use a separate matching HTTPS server and valid
certificate. Use the public IP instead of `api.example.com` in all applicable
settings and checks when following the IP route.

Copy [the proxy snippet](../docker/host-nginx.conf) into the nginx snippets
directory. Include it inside the dedicated HTTPS server. The complete block below is a hostname example for a new site.

```sh
sudo install -m 0644 docker/host-nginx.conf /etc/nginx/snippets/elakar-proxy.conf
```

```nginx
server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate /etc/letsencrypt/live/api.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;
    include /etc/nginx/snippets/elakar-proxy.conf;
}
```

```sh
sudo nginx -t && sudo systemctl reload nginx
curl -fsS https://api.example.com/api/health
# A direct request without the edge token should report 403.
curl -sS -o /dev/null -w '%{http_code}\n' https://api.example.com/api/config
# Replace this with your stable Vercel address after deploying Production.
site=https://elakar-demo.vercel.app
curl -fsS "$site/api/config"
curl -fsSL "$site/map.html?language=bn&layout=fullscreen" | grep -F 'src="/map.js"'
curl -fsS -o /dev/null "$site/vendor/leaflet/leaflet.js"
curl -fsS -o /dev/null "$site/admin"
```

The map check follows Vercel's redirect from `/map.html` to `/map` and verifies
the returned document loads the map script. Middleware sends `/map` to the
VPS as `/map.html` with the original query string.

A 404 at the VPS root is intentional. Open the Vercel root for the public
site and `/admin` there for Course Studio. The [host proxy](../docker/host-nginx.conf)
overwrites the forwarded scheme. The API verifies the Vercel token before
using the client IP for rate limits. Check SMS mode, manual payments and a
Secure, HttpOnly cookie scoped to the Vercel host. For a 403 on the web app,
compare the shared token and exact production hostname, including any suffix
added by Vercel. For a 503, verify both Vercel variables and redeploy Production.

## 5. Acceptance and AI recovery

- Use a consenting test phone for a real OTP delivery and verification. The
  app currently allows five sends across the entire installation per rolling
  30 minutes. Confirm that limit and the SMS balance suit the expected traffic.
- In Course Studio, upload an approved small PDF, inspect OCR, citations and
  both translations, then publish. Wait for indexing and verify a real Gemini
  quiz and grading in both languages. Review actual cost, quota waits, latency
  and memory with `sudo docker stats --no-stream` during an import. Rehearse a
  large scanned book on the target hardware before promising throughput.
- Test desktop and phone browsers on the production Vercel URL. Check Bengali
  and English, reload an authenticated profile and a Studio detail URL,
  exercise location permissions, map, image upload, quiz resume and the badge
  invoice. Test Safari and Chrome. Native store releases are deferred.
- Confirm backups restore, certificate renewal works and service failures are
  monitored. Only then switch the public site and retire the previous service
  after an observation period. Leave any unrelated VPS applications intact.

The migration queues current approved publications for reindexing. Check
progress without displaying lesson or learner data.

```sh
elakar exec -T db psql -U postgres -d elakar -c "SELECT kind,state,count(*) FROM ai_learning_work GROUP BY kind,state"
elakar exec -T db psql -U postgres -d elakar -c "SELECT model,count(*) FROM ai.lesson_vectors GROUP BY model"
```

If an index failed, correct the key, model, quota or storage problem. Recreate
affected services after a settings change. To rebuild after a model change or
failure, run the following command once. It embeds all current publications
and consumes embedding quota. It skips revisions already queued or in progress.

```sh
elakar exec -T db psql -X -v ON_ERROR_STOP=1 -U elakar_migrate -d elakar < docker/reindex.sql
```

Quizzes wait for valid, matching evidence. Saved replies remain available
when the provider fails. Keep the generation model available for in-flight
attempts. A different model cannot grade an attempt frozen to the old model.

## 6. Back up, update and roll back

For a consistent maintenance snapshot, stop writes and keep the database
running. Record the commit. Back up the database, all three file volumes and
the protected environment together. These commands assume the default project
name and a trusted administrator. The temporary archive container needs the
Alpine image available before the maintenance window.

```sh
set -eu
umask 077
backup="$HOME/elakar-backup-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 700 "$backup"
git rev-parse HEAD > "$backup/commit"
sudo docker pull alpine:3.23
elakar stop learning worker api
elakar exec -T db pg_dump -Fc -U postgres -d elakar > "$backup/elakar.dump"
elakar exec -T db pg_restore --list < "$backup/elakar.dump" > "$backup/contents"
for volume in profile_photos course_images books; do
  sudo docker volume inspect "elakar-production_$volume" >/dev/null
  sudo docker run --rm --network none -v "elakar-production_$volume:/data:ro" alpine:3.23 tar -C /data -czf - . > "$backup/$volume.tar.gz"
  tar -tzf "$backup/$volume.tar.gz" >/dev/null
done
sudo install -m 0600 /etc/elakar/production.env "$backup/production.env"
```

Store an encrypted copy off the VPS. For a backup without an upgrade, run
`elakar up -d --wait --wait-timeout 300` to resume. Schedule regular backups
and conduct restore drills. A readable archive listing alone proves little.

For an upgrade, fetch tags and build the chosen tag in a **separate** clean
checkout first. Keep the production project name and external settings fixed.
After the snapshot, run the startup checks from step 3 in the new checkout.
Use `elakar up -d --force-recreate --wait --wait-timeout 300` to re-run setup
and grants with the new release. Avoid `down -v` on any live deployment.

Record the Vercel deployment ID alongside the backend commit. Promote or restore the matching Vercel deployment if the frontend needs to roll back. If acceptance fails before cutover, leave traffic on the old site. After a
cutover, freeze writes and preserve failed-state data before rollback. Restore
the old nginx site and reload after a successful config test. A schema change
can require restoring the **matching** database and media snapshot. Reconcile
any newer customer activity before reopening writes.

Rehearse this restore on an isolated empty server using the recorded commit
and its matching protected environment. Set `backup` to the restored directory,
define `elakar` as above and run `elakar --parallel 1 build`. Prevent access
to real provider services during a rehearsal. Start only the database and
provision roles before [restoring the dump](https://www.postgresql.org/docs/current/app-pgrestore.html).

```sh
elakar up -d --wait db
elakar run --rm provision
elakar exec -T db pg_restore -U postgres --exit-on-error -d elakar < "$backup/elakar.dump"
for volume in profile_photos course_images books; do
  sudo docker volume create "elakar-production_$volume" >/dev/null
  sudo docker run --rm -i --network none -v "elakar-production_$volume:/data" alpine:3.23 tar -C /data -xzf - < "$backup/$volume.tar.gz"
done
elakar up -d --wait --wait-timeout 300
```

Verify role permissions, account and publication counts, historical invoices,
file ownership, source availability and admin login before allowing traffic.
