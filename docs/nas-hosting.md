# Hosting on a Synology NAS

This setup packages the Vue build and Deno API in production containers. It requires a Synology model and DSM version that support **Container Manager**. The existing `docker-compose.yml` is for hot-reloading development; use [`compose.production.yml`](../compose.production.yml) on the NAS.

The frontend container serves static files and proxies `/api` to the backend on the private Compose network. Only the frontend has a host port. SQLite and the Scryfall card-name cache live in the backend's named volume. The default frontend binding is `127.0.0.1:18080`, suitable for DSM's reverse proxy on the same NAS. No application login exists yet, so keep the site on a trusted LAN or VPN until authentication is implemented.

## Run a local production smoke test

From the repository root:

```fish
docker compose -f compose.production.yml -p commander-journal-smoke up --build --wait --wait-timeout 180 -d
```

Open <http://localhost:18080>. Because `localhost` counts as a secure origin, the smoke test can also be installed from Chrome to check the [app install](#install-it-as-an-app). Check <http://localhost:18080/api/health> and refresh `/games` directly to verify both the API proxy and SPA routing. Stop the test with `docker compose -f compose.production.yml -p commander-journal-smoke down`. The named volume persists until deliberately removed.

## Prebuilt images

Small NAS models are slow at the Vite and `vue-tsc` build, so CI builds the production images instead. Pushing a version tag runs the [Images workflow](../.github/workflows/images.yml):

```fish
git tag v0.1.0
git push origin v0.1.0
```

It publishes `ghcr.io/bassadin/commander-journal-frontend:0.1.0` and `ghcr.io/bassadin/commander-journal-backend:0.1.0` for `linux/amd64`. Both packages are public, so the NAS can pull them without logging in. To use them, replace each service's `build:` section in a copy of `compose.production.yml` with the matching `image:` and pin the version; never use `latest`. Running the workflow by hand from the Actions tab publishes images tagged with the short commit SHA instead, for testing a branch.

## Create staging and production

In Container Manager, create two **Projects** from separate copies of the repository and `compose.production.yml`, with distinct project names such as `commander-journal-staging` and `commander-journal-production`. Give each project its own `.env` file. For example:

| Setting                    | Staging                               | Production                    |
| -------------------------- | ------------------------------------- | ----------------------------- |
| `JOURNAL_PORT`             | `18080`                               | `18081`                       |
| `JOURNAL_BIND_ADDRESS`     | `127.0.0.1`                           | `127.0.0.1`                   |
| `JOURNAL_ORIGIN`           | `https://staging.journal.example.com` | `https://journal.example.com` |
| `JOURNAL_SEED_SAMPLE_DATA` | `false`                               | `false`                       |

The project name keeps the SQLite volumes and networks separate. `JOURNAL_ORIGIN` is embedded in the frontend build for canonical URLs and Open Graph metadata; rebuild the frontend after changing it. Without a public origin, leave it unset. The production Compose file disables sample import by default, even if the development `.env` sets `SEED_SAMPLE_DATA=true`.

Point DSM reverse-proxy rules for each HTTPS hostname to its respective `127.0.0.1` frontend port, and assign a valid certificate. Keep port 8000 and the backend container off the public network. If you only need LAN access without a DSM proxy, set `JOURNAL_BIND_ADDRESS` to the NAS's LAN address and open the chosen port from the LAN; leave public router forwarding disabled.

## Install it as an app

Commander Journal is a Progressive Web App. On a production build, Chrome and Edge offer **Install** in the address bar, Android offers **Add to Home screen** or **Install app**, and Safari on iOS offers **Add to Home Screen** in the share menu. The installed app opens in its own window with shortcuts to log a game, the game history, and decks. Its service worker caches the app shell (HTML, JavaScript, CSS, icons), so the app opens without a connection, but statistics and the game list always come from the API: offline, pages show their error state instead of stale data, and you can't log games. When a new version is deployed, the open app shows **New version available** with a **Reload** button.

Browsers only allow installing and only run service workers on HTTPS origins (and `localhost`). The DSM reverse proxy with a valid certificate described above provides this. The plain-HTTP LAN option (`JOURNAL_BIND_ADDRESS` set to the NAS's LAN address) still works as a website, but it isn't installable and has no service worker or offline shell.

The frontend container serves `index.html`, `sw.js`, `manifest.webmanifest` and the icons with `Cache-Control: no-cache`, so the next visit after a deploy finds the new version. Hashed files under `/assets/` are cached for a year. If the DSM reverse proxy is configured to add its own caching headers, keep these.

Synology's **Stop** and **Start** actions keep project data. Treat **Clean** and **Delete** as destructive: Container Manager documents that these can remove project volumes and data. Keep each project's database volume when updating images.

## Back up the journal

Back up the SQLite database with a consistent SQLite copy, then copy that file to a NAS shared folder and include the folder in an off-NAS backup. A live copy of the database file alone can miss uncheckpointed WAL data. For a Compose project named `commander-journal-production`, run this from its repository directory, using a new filename for each backup:

```fish
docker compose -f compose.production.yml -p commander-journal-production exec backend deno eval 'import { DatabaseSync } from "node:sqlite"; const db = new DatabaseSync("/data/commander-journal.sqlite"); db.prepare("VACUUM INTO ?").run("/data/journal-backup-2026-10-13.sqlite"); db.close()'
docker compose -f compose.production.yml -p commander-journal-production cp backend:/data/journal-backup-2026-10-13.sqlite ./journal-backup-2026-10-13.sqlite
```

Move the backup outside the repository, verify that it opens, and test restoring it into a separate project. Do not use `down --volumes` on a project holding real journal data. A NAS remains a single host, so an off-NAS copy matters even when its disks have redundancy.

## Before public access

The API currently assigns every request the same configured `LOCAL_USER_ID`; CORS is not authentication. Add the [planned login and owner verification](https://github.com/Bassadin/commander-journal/issues/28) before opening the site to the public. Use separate login-provider credentials and callback URLs for staging and production. Once accounts exist, keep the frontend and `/api` on the same hostname so browser sessions can use first-party cookies.
