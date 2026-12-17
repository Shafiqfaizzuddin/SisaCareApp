# SisaCare live Docker stack on the Windows laptop

The public site remains `https://sisacare.online`. Docker Desktop runs the
FastAPI web server, Florence-2, Ollama, and the Cloudflare Tunnel on this
laptop. The laptop must be powered on, signed in to Windows, connected to the
internet, and awake. The frontend is a production build served by FastAPI;
Vite and `npm run dev` are not part of the live runtime.

Docker Desktop's **Start Docker Desktop when you sign in to your computer**
setting and each service's `restart: unless-stopped` policy start the stack
after Windows sign-in. They cannot serve the site while the laptop is off,
asleep, or waiting at the Windows sign-in screen. A reboot still needs a
one-time real-world check. Do not run `scripts/start-cloudflare-demo.ps1`
alongside the live stack: it uses the same API port and AI models.

## Stack and data

`compose.live.yaml` defines four services:

| Service | Function | Exposure |
| --- | --- | --- |
| `api` | Serves the built React app and FastAPI | `127.0.0.1:8000` on this laptop |
| `florence` | Local Florence-2 object detection with NVIDIA GPU | Compose network only |
| `ollama` | Local vision fallback and report drafting | Compose network only |
| `cloudflared` | Connects the public domain to the API loopback | Outbound tunnel only |

The live API uses Supabase PostgreSQL for application records and private
Supabase Storage buckets for permanent report and Learn images. Only temporary
analysis files are bind mounted from `backend/.runtime/docker-live/uploads`
and `backend/.runtime/docker-live/annotated`. The former SQLite database and
media remain at `backend/.runtime/docker-live`, with an independent cutover
backup at `backend/.runtime/backups/supabase-final-2026-12-11`; retain these
until a separate retention decision. The Florence and Ollama model caches are
Docker volumes; `docker compose down -v` must never be used for this deployment.
Credentials remain in `backend/.env` and the local Cloudflare token file;
neither is built into the API image or committed to Git.

The database URL in `backend/.env` uses Supabase's **Session pooler** on port
5432 because the Docker network here cannot reach the project's IPv6-only
direct database address. The login is the dedicated `sisacare_backend` role,
restricted to the `sisacare` schema. Keep its password and the Storage service
role key on the server only. The live Compose file explicitly selects
`PERSISTENCE_BACKEND=postgres`.

The live API image layers the current app and frontend onto the existing
`sisacare-ai-api:latest` dependency image built by the isolated Compose
project. If that local base image is removed, regenerate it with
`docker compose build api` before `docker compose -f compose.live.yaml build
api`. The dependency versions come from `backend/container-constraints.txt`.

The tunnel container shares the API container's network namespace. Its
`127.0.0.1:8000` therefore reaches the Docker API, so the existing Cloudflare
service URL stays `http://127.0.0.1:8000`. Keep one active connector during
cutover. The public DNS name, Google OAuth origin, and Maps referrer remain
`sisacare.online`.

## First cutover and preserved history

The 11 December 2026 cutover stopped the API, backed up SQLite and report
media, imported application tables into the versioned `sisacare` PostgreSQL
schema, and moved referenced report images to the private Storage bucket.
The final SQLite snapshot had the same logical rows and media hashes as the
imported snapshot. Existing Supabase Auth users were linked by their stable
IDs; legacy `public` tables and historical SQLite files were not deleted or
reclassified. One older report remains in the legacy `public.reports` table
with its original Auth owner; it is preserved as an archive and is not part of
the active `sisacare.reports` list. Migrating that older schema into the current
workflow requires a separate reviewed field and status mapping. The report
reference counter was retained. Do not run a second writer against the old
SQLite copy while PostgreSQL is live.

## Normal use

After Windows sign-in, wait for Docker Desktop to finish starting. Open
`https://sisacare.online` normally. No terminal prompt is needed for routine
startup. Docker Desktop must remain running. The app does not automatically
deploy new Git commits: after a code change, build `frontend/dist`, rebuild
the `api` image, and recreate that container. Model downloads are retained
in volumes across restarts.

The previous native Ollama startup shortcut was preserved as
`Ollama.lnk.disabled` in the Windows Startup folder. Do not restore it while
the Docker Ollama service is active. No scheduled task was found for the old
SisaCare Windows services.

For diagnostics, from the repository root:

```powershell
docker compose -f compose.live.yaml --profile public ps
Invoke-RestMethod https://sisacare.online/api/v1/health
docker compose -f compose.live.yaml --profile public logs --tail=100 api florence ollama cloudflared
```

Do not put SMTP passwords, tokens, or full authentication headers in support
logs. A healthy API endpoint does not prove Florence has loaded; check the
Florence container health separately. The local AI may still use a factual
template if Ollama report drafting fails.

## Rollback

Stop the Docker API before any rollback. The old SQLite backup is a historical
snapshot, not a current replica: reports or account changes made after the
Supabase cutover must be exported and reconciled before SQLite can serve users
again. Never simply switch `PERSISTENCE_BACKEND` back to SQLite after new
production writes. Keep the private Storage objects, model volumes, and all
historical data. The Cloudflare service URL remains `http://127.0.0.1:8000`.
