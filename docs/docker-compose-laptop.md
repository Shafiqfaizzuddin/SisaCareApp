# Docker Compose on the Windows demonstration laptop

**Current live deployment:** The public site now uses the separate
`compose.live.yaml` stack, including Cloudflare Tunnel. See
[live Docker stack](docker-live.md). This page documents the isolated trial
and retains its dated measurements for comparison.

This is an incremental alternative to `scripts/start-cloudflare-demo.ps1`.
The public hostname stays `sisacare.online`. During the first stage,
`cloudflared` remains the existing Windows process and continues to route to
`127.0.0.1:8000`. Compose runs the built React app through FastAPI, Florence-2,
and Ollama on this same laptop. Only FastAPI has a host port. Florence and
Ollama are reachable solely on the private Compose network.
The Ollama container has cloud inference disabled with `OLLAMA_NO_CLOUD=1`.

Containers improve repeatable startup and recovery. They do not guarantee
faster inference. Compare timed cold and warm requests before switching live.

## Prerequisites

- Docker Desktop using the WSL 2 Linux engine and working NVIDIA GPU access.
  Verify with a temporary CUDA container before building the Florence image.
- A built `frontend/dist` with the correct production `VITE_*` values. Compose
  mounts this existing build read-only; it does not rebuild or expose browser
  keys as Docker build arguments.
- The existing private `backend/.env`. Compose injects it at **runtime** and
  overrides only internal service addresses, paths and trial safety settings.
  The Docker build contexts exclude `.env`, the live SQLite database and media.
- Enough Docker disk space for pinned CUDA dependencies, the Florence model,
  and separate Ollama model storage. Existing Windows Ollama models are not
  automatically present in the container. The Compose image is the already
  cached official `ollama/ollama:0.40.18`; the Windows installation can remain
  available for rollback, but should not be used for the same request path.
  On this laptop, Docker Desktop initially stored its WSL 2 disk image on C:.
  Check free space before the CUDA build. Docker Desktop's **Settings →
  Resources → Advanced → Disk image location** can move the complete image to
  D: using its supported move action; this affects all Docker projects and
  restarts the engine. Preserve existing images and volumes during the move.

```powershell
docker run --rm --gpus all nvidia/cuda:12.9.0-base-ubuntu22.04 nvidia-smi
cd D:\Work\SisaCareAppV2\sisacare-ai
docker compose config --quiet
```

## Isolated trial (no public cutover)

The default API port is `127.0.0.1:8001`; the default data directory is
`backend/.runtime/docker-trial`. `prepare_docker_runtime.py` uses SQLite's
backup API and copies report media into a new directory. It refuses to
overwrite an existing target. It does not change the source database.

```powershell
.\backend\.venv\Scripts\python.exe scripts\prepare_docker_runtime.py docker-trial
docker compose build api florence
docker compose up -d
docker compose exec ollama ollama pull qwen2.5vl:3b
docker compose exec ollama ollama pull llama3.2
docker compose ps
Invoke-RestMethod http://127.0.0.1:8001/api/v1/health
docker compose exec florence python -c "import json,urllib.request; print(json.load(urllib.request.urlopen('http://127.0.0.1:8765/health')))"
docker compose exec ollama ollama list
```

The Florence health response must report `model_ready: true`, `device:
cuda:0`, and `precision: float16`. API health alone does not prove model
readiness. Ollama must list both configured models. The first model download
may take several minutes; volumes retain them across container restarts.
The trial sets `BACKGROUND_DELIVERY_ENABLED=false` so copied notification
queues cannot email or message real recipients. Do not treat a trial report as
a live submission. Google sign-in and Secure cookies on the localhost trial
may need separate local OAuth configuration; validate the full account flow
before live cutover.

The trial's browser origin is `http://localhost:8001` (or
`http://127.0.0.1:8001`). On 7 December 2026, the Maps browser key was updated
to allow both Docker loopback referrers, while retaining its public-domain and
port-5173 referrers and its three-API restriction. The configured Map ID
matched Google Cloud. An isolated browser check loaded map tiles on both
loopback origins after the update. If the local port changes, update the
referrer list in Google Cloud before testing the map. Google sign-in has a
separate OAuth JavaScript-origin list; changing the Maps key does not configure
Google sign-in.

### Updating code in an existing trial

The API image copies backend source during its build. After backend changes,
`docker compose restart api` leaves the old code in place. Rebuild only that
container and keep the existing runtime mount and AI containers:

```powershell
cd D:\Work\SisaCareAppV2\sisacare-ai\frontend
npm run build
cd ..
docker compose up -d --build --no-deps api
docker compose ps
```

The frontend build is mounted from `frontend/dist`; refresh the browser after
building it. An old draft already held in a browser tab remains old until the
user regenerates it or starts a new analysis. For bilingual drafts, the running
API's `/openapi.json` must list `both` for `ReportDraftRequest.locale`; an API
that lacks the field silently treats it as an older single-language request.
The frontend now detects and reports that mismatch instead of displaying an
English draft under a bilingual label. When running Vite with this isolated
trial, set `VITE_API_BASE_URL=http://127.0.0.1:8001/api/v1` in the local Vite
environment and restart Vite. The default local setting targets the separate
native backend on port 8000.

### Trial findings on this laptop (6 December 2026)

The isolated stack started with all three containers. Florence-2 base loaded
on `cuda:0` with float16. On the repository's bottle-litter photo, its first
request took about 20.2 seconds, and a warm repeat took about 1.1 seconds;
the model returned 22 candidate detections labelled `bottle`. This is one
photo, not a throughput or accuracy evaluation.

The local `qwen2.5vl:3b` model resolved one generic bottle as plastic waste,
but its cold response took about 80 seconds. A four-detection visual batch
failed because its 5,718-token request exceeded Ollama's 4,096-token context.
This was a live-cutover blocker in the original four-crop batch. The live
stack limits visual batches to two crops and bounds their dimensions. A
two-crop request was retested against the installed local model. This is a
resource-fit check, not an accuracy evaluation.

The reporting model (`llama3.2`) was reachable through the private network.
Its sample output asserted an unconfirmed quantity and location; the existing
backend validation correctly chose the factual template. The template path
is an intended safety fallback. No public cutover was made during this trial.

For speed comparison, time the same clear, ambiguous and no-waste images on
native and Compose paths. Record cold and warm Florence detection, visual
fallback, draft generation, total request duration, `nvidia-smi` peak VRAM,
and `docker compose exec ollama ollama ps`. Compare multiple runs; a single
request is not an accuracy or speed result. The 8 GB laptop GPU is shared by
Florence, Ollama and the display. Compose starts Ollama with one loaded model
and one request per model at a time to avoid oversubscribing VRAM. Tune only
after measuring.

## Live cutover after trial passes

The existing Windows backend on port 8000 must be stopped before starting a
container on that port. Keep `cloudflared` running. Do not run
`start-cloudflare-demo.ps1` during the cutover because it may restart the old
backend and AI services. Stop the native Florence and Ollama processes after
the container services are verified, avoiding duplicate GPU use.

1. Back up the current SQLite database and report images. Pause submissions
   and stop the old API, then make a **fresh** runtime copy so database and
   media refer to the same point in time:

   ```powershell
   .\backend\.venv\Scripts\python.exe scripts\prepare_docker_runtime.py docker-live
   ```

2. In the same PowerShell session, set the cutover values and start Compose.
   The new runtime directory must exist and contain `sisacare.db` and
   `reports` before this command:

   ```powershell
   $env:SISACARE_RUNTIME_DIR = './backend/.runtime/docker-live'
   $env:SISACARE_API_PORT = '8000'
   $env:SISACARE_BACKGROUND_DELIVERY_ENABLED = 'true'
   docker compose up -d
   ```

3. Check the public health route, sign-in, photo upload, AI detection and
   drafting, location confirmation, report submission, image access, admin
   review, and email delivery. Confirm the report owner and historical count
   against the backup. Keep the original files and Windows startup script.

Do **not** use `docker compose down -v`: that removes model volumes. During
rollback, stop Compose before starting the old backend. If new reports were
created after cutover, back up `docker-live` and copy its latest SQLite data
and report media back to the native runtime before reopening submissions;
otherwise those new reports would be absent from the old process. Never run
both API processes against one SQLite file at the same time.

Moving `cloudflared` into Compose is a later, separate change. Its route would
then need to target `http://api:8000` inside the Compose network rather than
`localhost`, which would mean the tunnel container itself.

## Network and configuration boundaries

The API permits `http://florence:8765` and `http://ollama:11434` only when
`INFERENCE_CONTAINER_NETWORK=true`; normal Windows defaults still require
loopback. Florence permits `0.0.0.0` only when its explicit container bind
flag is set. Neither AI service publishes a host port in `compose.yaml`.
Do not set `OLLAMA_ALLOW_REMOTE=true` to bypass these checks. The browser
continues to use the application API and never calls a visitor's localhost.

The API image installs a constrained set of versions matching the working
Windows backend environment. The Florence image uses pinned Python packages
and the existing reviewed Microsoft model revision. The legacy YOLO endpoint
is not installed in the lean API image; historical records and native weights
remain untouched for comparison.
