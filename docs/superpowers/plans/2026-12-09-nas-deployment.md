# NAS Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run Commander Journal on the NAS `Orzhova` at `https://commander-journal.home.bassadin.de`, reachable from home and over Tailscale only, deployed and backed up the same way as the other homelab services.

**Architecture:** CI in this repo builds the two production images (`frontend-prod`, `backend-prod`) for `linux/amd64` and pushes them to GHCR on a version tag. The homelab repo (`homelab-docs-orzhova`) gets a `services/commander-journal/` folder whose `compose.yaml` pulls those images, and `scripts/deploy.sh` rolls it out. The existing DSM reverse proxy, `*.home.bassadin.de` wildcard certificate and wildcard DNS record serve the new name with no DNS work. A DSM task takes a consistent SQLite copy before the off-site Hyper Backup runs.

**Tech Stack:** GitHub Actions + `docker/build-push-action`, GHCR, Docker Compose on DSM 7 (Synology DS218+, Celeron J3355, x86_64), DSM reverse proxy via `proxy/apply.py`, acme.sh (deSEC DNS-01), Hyper Backup.

**Spec:** the user's request (2026-12-09): deploy to the NAS, same DNS strategy as the other services (`commander-journal.home.bassadin.de`), no multi-user yet. Optional: `commander-journal.bassadin.de`. Homelab conventions: `homelab-docs-orzhova/services/README.md`, `network/README.md`, `runbooks/update-containers.md`, `runbooks/backup.md`.

## Global Constraints

- Nothing new is opened to the internet: no router port forward, no Tailscale Funnel. The app has no login (`LOCAL_USER_ID` only).
- Hostname: `commander-journal.home.bassadin.de`. DNS needs no change: the public deSEC record `*.home.bassadin.de A 192.168.2.47` and the AdGuard rewrite already cover it (checked 2026-12-09: resolves to `192.168.2.47`).
- Images: `ghcr.io/bassadin/commander-journal-frontend:<version>` and `ghcr.io/bassadin/commander-journal-backend:<version>`, `linux/amd64` only, version = git tag without the `v` (first release `0.1.0`). Never `latest` in compose.
- Frontend port on the NAS: `127.0.0.1:18080` (free; see the port table in `network/README.md`). The backend has no host port.
- Data: bind mount `/volume2/docker/commander-journal/data` → `/data` (inside the `docker` share, so the existing Hyper Backup tasks 11, 15 and 16 include it). Not a named Docker volume: those live outside `/volume2/docker` and are not backed up.
- Compose project and folder name: `commander-journal` (same on both sides, no mapping exception).
- Homelab repo rules (its `CLAUDE.md`): commit and push to `main` directly, `git pull --rebase` before work and before pushing, small commits, stage only own files. Secrets live only in `.env` on the NAS, never in git or chat.
- `JOURNAL_SEED_SAMPLE_DATA=false` on the NAS. Real data comes in through CSV import (Task 6).

## Review Focus

1. **Data directory owned by root:** the backend runs as user `deno`. If `/volume2/docker/commander-journal/data` is created by `sudo mkdir`, SQLite can't open it and the backend health check fails. Task 4 sets the owner to the UID the image reports, then Task 5 checks that `/api/health` returns 200.
2. **Reboot after a DSM update:** Docker may not restart a container whose stop failed. Task 3 adds the project to `compose-up-all.sh`; Task 5 checks that `up -d --no-recreate` leaves it running.
3. **Backup copy while the app writes:** a plain file copy can miss WAL data. Task 7 uses `VACUUM INTO`, and its verification opens the copy and counts games.
4. **Certificate not attached to the new proxy rule:** DSM serves `orzhova.synology.me` until the `home.bassadin.de (acme.sh)` certificate is assigned (manual step, see `IMPROVEMENTS.md`). Task 5 checks the served certificate's subject.
5. **GHCR package still private:** the repo is public since 2026-12-09, but a newly pushed GHCR package can start out private. Then `deploy.sh` fails at `pull` without credentials and leaves the old container running. Task 1 Step 5 makes both packages public and checks an anonymous pull.

---

### Task 1: Publish production images to GHCR (this repo)

**Files:**

- Create: `.github/workflows/images.yml`
- Modify: `docs/nas-hosting.md` (new section "Prebuilt images", before "Create staging and production")

**Interfaces:**

- Produces: `ghcr.io/bassadin/commander-journal-frontend:<version>` and `…-backend:<version>` for every pushed tag `v<version>`.

- [ ] **Step 1: Write `.github/workflows/images.yml`**
    - Trigger: `push: tags: ['v*']` and `workflow_dispatch`.
    - Permissions: `contents: read`, `packages: write`.
    - One job, matrix `target: [frontend-prod, backend-prod]` → image name `commander-journal-${target%-prod}` (`frontend`, `backend`).
    - Steps: `actions/checkout`, `docker/login-action` (registry `ghcr.io`, `github.actor`, `secrets.GITHUB_TOKEN`), `docker/metadata-action` with `type=semver,pattern={{version}}`, `docker/setup-buildx-action`, `docker/build-push-action` with `target: ${{ matrix.target }}`, `platforms: linux/amd64`, `push: true`, `cache-from/cache-to: type=gha,scope=${{ matrix.target }}`.
    - No `VITE_SITE_URL` build arg: the site is LAN-only, so canonical/Open Graph URLs are omitted (the PWA uses `start_url: '/'` and needs no origin).
    - Pin action versions the same way `ci.yml` does.

- [ ] **Step 2: Document the release flow in `docs/nas-hosting.md`**: `git tag v0.1.0 && git push origin v0.1.0` builds both images; the NAS pulls them instead of building (the DS218+ is too slow for the Vite/vue-tsc build).

- [ ] **Step 3: Format check and commit on a branch, open a PR, merge when green**

Run: `pnpm format:check`
Expected: passes.

- [ ] **Step 4: Tag the first release and verify the images**

Run: `git tag v0.1.0 && git push origin v0.1.0`, then `gh run watch` on the `images` run.
Expected: both matrix jobs green.

- [ ] **Step 5: Make both packages public**: GitHub → Packages → `commander-journal-frontend` / `-backend` → Package settings → Change visibility → Public (skip if they already are).

Run: `docker logout ghcr.io; docker pull ghcr.io/bassadin/commander-journal-backend:0.1.0`
Expected: the pull succeeds without logging in.

### Task 2: Service folder in the homelab repo

**Files (in `homelab-docs-orzhova`):**

- Create: `services/commander-journal/compose.yaml`
- Create: `services/commander-journal/.env.example`
- Create: `services/commander-journal/README.md` (from the template in `services/README.md`)
- Modify: `services/README.md` (one table row)

**Interfaces:**

- Consumes: the image names and tag from Task 1.
- Produces: compose project `commander-journal`, containers `commander-journal-frontend-1` and `commander-journal-backend-1` (Task 7 uses the backend name), host port `127.0.0.1:18080`.

- [ ] **Step 1: Write `compose.yaml`** from this repo's `compose.production.yml`, with these changes:
    - `build:` sections replaced by `image: ghcr.io/bassadin/commander-journal-{frontend,backend}:0.1.0`.
    - Frontend `ports: ['127.0.0.1:18080:80']` (fixed, no variables).
    - Backend `volumes: ['/volume2/docker/commander-journal/data:/data']`; no top-level `volumes:`.
    - Backend env: `DATABASE_URL: /data/commander-journal.sqlite`, `PORT: '8000'`, `CORS_ORIGIN: https://commander-journal.home.bassadin.de`, `SEED_SAMPLE_DATA: 'false'`, `LOCAL_USER_ID: local-user`.
    - Keep both health checks and `depends_on: condition: service_healthy` unchanged; `restart: unless-stopped`.
    - Header comment in the style of the other services (NAS path, project name).
- [ ] **Step 2: `.env.example`**: only a comment that no secrets are needed today. `deploy.sh` validates next to the NAS's `.env`, so Task 4 creates an empty `.env` there; compose itself has no `env_file`.
- [ ] **Step 3: `README.md`**: URL, images, compose, data path, "Backed up: Hyper Backup 11/15/16 via `/docker` + `VACUUM INTO` copy from Task 7", update procedure (tag → bump → `scripts/deploy.sh commander-journal`), restore procedure (stop backend, copy a `backups/*.sqlite` over `commander-journal.sqlite`, start).
- [ ] **Step 4: Row in `services/README.md`**: Commander Journal | Commander game journal | `commander-journal.`, `127.0.0.1:18080` | `commander-journal_default` | `commander-journal-{frontend,backend}:0.1.0` | compose (CLI).
- [ ] **Step 5: Validate locally**

Run: `docker compose -f services/commander-journal/compose.yaml config -q`
Expected: no output, exit 0.

- [ ] **Step 6: Commit and push to `main`** (homelab rules).

### Task 3: Wire it into deploy, boot and proxy

**Files (in `homelab-docs-orzhova`):**

- Modify: `scripts/deploy.sh` (`MAP` gets `[commander-journal]=commander-journal:commander-journal`)
- Modify: `scripts/compose-up-all.sh` (loop list gets `commander-journal:commander-journal`)
- Modify: `proxy/rules.json` (new rule)
- Modify: `network/README.md` (port table: `18080 | Commander Journal (127.0.0.1 only)`; "Reverse proxy / TLS" row: live date)

- [ ] **Step 1: Add the proxy rule**

```json
{ "name": "commander-journal", "fqdn": "commander-journal.home.bassadin.de", "backend_port": 18080 }
```

- [ ] **Step 2: Add the deploy and boot entries.**
- [ ] **Step 3: Check the proxy diff without changing DSM**

Run on the NAS: `sudo python3 /volume2/docker/proxy/apply.py --dry-run`
Expected: exactly one line, `create commander-journal.home.bassadin.de -> 18080`.

- [ ] **Step 4: Commit and push to `main`**, then copy `compose-up-all.sh` to `/volume2/docker/_boot/` on the NAS (as `services/README.md` says).

### Task 4: Prepare the NAS

No GHCR login is needed: the packages are public (Task 1 Step 5).

- [ ] **Step 1: Find the container user**

Run: `sudo docker run --rm --entrypoint id ghcr.io/bassadin/commander-journal-backend:0.1.0`
Expected: `uid=<N>(deno) gid=<M>(deno)` (likely 1993).

- [ ] **Step 2: Create the folders**: `sudo mkdir -p /volume2/docker/commander-journal/data/backups && sudo chown -R <N>:<M> /volume2/docker/commander-journal/data && sudo touch /volume2/docker/commander-journal/.env`.

### Task 5: First deploy and proxy

- [ ] **Step 1: Deploy**

Run on the PC in the homelab repo: `scripts/deploy.sh commander-journal`
Expected: both containers `healthy` in the printed `ps`.

- [ ] **Step 2: Apply the proxy rule and attach the certificate**: `sudo python3 /volume2/docker/proxy/apply.py`, then assign "home.bassadin.de (acme.sh)" to the new rule (DSM → Security → Certificate → Settings, or `SYNO.Core.Certificate.Service set` as for Syncthing).
- [ ] **Step 3: Verify from the PC**

Run: `curl -fsS https://commander-journal.home.bassadin.de/api/health` and `curl -fsSI https://commander-journal.home.bassadin.de/games`
Expected: health JSON; `HTTP/2 200` for the SPA route. Certificate check: `curl -vI https://commander-journal.home.bassadin.de 2>&1 | grep subject` shows `CN=home.bassadin.de`.

- [ ] **Step 4: Verify away from home**: phone on mobile data with Tailscale ("Use Tailscale subnets" on) opens the site, and Chrome offers "Install app".
- [ ] **Step 5: Verify the boot path**: `sudo sh /volume2/docker/_boot/compose-up-all.sh` prints `== commander-journal` and leaves both containers running.

### Task 6: Move the real data in

- [ ] **Step 1: Export** decks, then games, as CSV from wherever the current journal lives (local `pnpm dev` instance or the Google Sheet via the README's CSV columns).
- [ ] **Step 2: Import** in the NAS instance: Decks → Import CSV first, then Game history → Import CSV.
- [ ] **Step 3: Verify**: the Overview game count and win rate match the source.

### Task 7: Consistent SQLite backup before the off-site runs

**Files (in `homelab-docs-orzhova`):**

- Create: `scripts/commander-journal-backup.sh` (copied to `/volume2/docker/_scripts/` on the NAS)
- Modify: `runbooks/backup.md` (overview table + "To do" entry, like the Paperless export)
- Modify: `services/commander-journal/README.md` (backup line)

**Interfaces:**

- Consumes: container `commander-journal-backend-1`, `/data` mount from Task 2.

- [ ] **Step 1: Write the script** (`#!/bin/sh`, `set -eu`): `docker exec commander-journal-backend-1 deno eval` running `VACUUM INTO '/data/backups/journal-<YYYY-MM-DD>.sqlite'` with `node:sqlite`'s `DatabaseSync` (as in `docs/nas-hosting.md` of this repo), then delete files in `/volume2/docker/commander-journal/data/backups/` older than 30 days (`find … -name 'journal-*.sqlite' -mtime +30 -delete`).
- [ ] **Step 2: DSM Task Scheduler task "Commander Journal backup (before off-site backup)"**, user `root`, **Wed + Sat 01:00**, email on error, `sh /volume2/docker/_scripts/commander-journal-backup.sh`. Run it once by hand.
- [ ] **Step 3: Verify the copy**

Run: `sudo docker exec commander-journal-backend-1 deno eval "import { DatabaseSync } from 'node:sqlite'; console.log(new DatabaseSync('/data/backups/journal-$(date +%F).sqlite').prepare('select count(*) n from games').get())"`
Expected: the same game count as the Overview page.

- [ ] **Step 4: Commit and push**; comment on [issue #31](https://github.com/Bassadin/commander-journal/issues/31) that the NAS side is covered, and close it if nothing else is left.

### Task 8 (optional): Alias `commander-journal.bassadin.de`

`bassadin.de` is at wint.global (no DNS API); today the name resolves to wint's web host `62.108.32.138`, so a record has to be added there. Still LAN + Tailscale only: the name points at the NAS's private IP.

- [ ] **Step 1: Two records in wint's DNS Manager (by hand, once):** `commander-journal.bassadin.de CNAME commander-journal.home.bassadin.de.` and `_acme-challenge.commander-journal.bassadin.de CNAME _acme-challenge.home.bassadin.de.` (or ask wint support to delegate `commander-journal.bassadin.de` to deSEC, like `home`).
- [ ] **Step 2: Second certificate**: extend `acme/setup.sh` and `acme/run.sh` with an `--issue -d commander-journal.bassadin.de --challenge-alias home.bassadin.de --dns dns_desec` run, imported into DSM as "commander-journal.bassadin.de (acme.sh)"; the weekly task #5 renews both.
- [ ] **Step 3: AdGuard rewrite** `commander-journal.bassadin.de → 192.168.2.47` (YAML, container stopped, as documented in the AdGuard README).
- [ ] **Step 4: Proxy alias rule** `commander-journal-alias` → `18080` (like `home-assistant-alias`), certificate from Step 2 attached; add the name to `CORS_ORIGIN` only if the API is called cross-origin (it isn't: same host).
- [ ] **Step 5: Verify** as in Task 5 Step 3 with the new name.

Public internet access stays out of scope until login exists ([#28](https://github.com/Bassadin/commander-journal/issues/28)).
