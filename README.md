# Commander Journal

A local-first Commander game tracker and analytics dashboard. It replaces the data-entry and reporting workflow of two Google Sheets without trying to become a deckbuilding platform.

For a tour of every current screen and feature, see the [feature guide](docs/feature-guide.md). The sections below cover setup, data formats, API behavior, and implementation details.

The draft starts with snapshots of:

- 660 historical games from the `Daten` tab of the game log
- 28 current decks from the `Decks` tab of the deck roster
- historical decks retained as archived records so old games keep valid references

## Run it

The recommended development path only requires Docker:

```fish
docker compose up --build
```

Open <http://localhost:5173>. The API is available at <http://localhost:8000/api/health>.

Use `docker compose up --build --wait` to wait until both services pass their HTTP health checks before making requests.

For a production-style Docker build and separate staging/production projects on a Synology NAS, see the [NAS hosting guide](docs/nas-hosting.md). The Compose file above runs development servers with source-code mounts.

SQLite data lives in the `commander_data` Docker volume. To stop the app without deleting data:

```fish
docker compose down
```

For native development, use the Node, Deno, and pnpm versions pinned in [`.nvmrc`](.nvmrc), [`.dvmrc`](.dvmrc), and the `packageManager` field of `package.json`. The Docker images use the same Node and Deno versions, and Renovate updates each pair together. From the repository root:

```fish
cp .env.example .env
pnpm install
pnpm dev
```

The backend loads the root `.env` and applies migrations automatically before starting. Its working directory is `apps/backend`, so the default relative database path resolves to `apps/backend/data/commander-journal.sqlite`. Vite proxies `/api` to the backend during development.

Useful checks, run from the repository root:

```fish
pnpm format:check
pnpm lint
pnpm check
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm build
pnpm audit --audit-level=moderate
```

## Stack decision

- **Frontend:** Vue 3, Vue Router, Vite, TypeScript, Tailwind CSS 4, and shadcn-vue. Vue keeps the UI in a familiar ecosystem; shadcn-vue provides editable, app-owned components instead of a locked component package.
- **Backend:** Deno 2 and Hono. Hono is small and works natively with Deno. NestJS may run through Deno's Node compatibility layer, but it is still a Node-first framework and would make the Deno experiment mostly a compatibility exercise.
- **Data:** SQLite through Deno's built-in `node:sqlite`, with Drizzle ORM for typed schema, CRUD, and migrations. Analytics use focused SQL queries where SQL is clearer than ORM composition.
- **Workspace:** A plain pnpm monorepo. No Nx or Turborepo is needed at this size.
- **Development:** Docker Compose runs separate hot-reloading frontend and backend services and persists SQLite in a named volume.

Drizzle's native `node:sqlite` adapter is currently on its 1.0 release-candidate line, so it is pinned deliberately. Revisit that pin before a production release.

Dependencies are pinned to exact versions and installed from `pnpm-lock.yaml`. Keep Node types on the Node 26 line, and update Drizzle ORM and Kit together; Renovate groups them and skips Drizzle's commit snapshot builds. VueUse stays on 14 because `reka-ui` still depends on it, and TypeScript stays on 6 until `vue-tsc` supports 7; Renovate holds both. The `overrides` in `pnpm-workspace.yaml` select patched `glob` and `minimatch` versions for `js-beautify`, a `@vue/test-utils` dependency; remove them once its ranges allow those versions.

## Configuration

Copy [`.env.example`](.env.example) to `.env` for native development. Existing environment variables take precedence over the file. Docker Compose also reads `.env` for the owner, seed flag, and CORS origin; its database path and port stay fixed inside the container.

| Variable                | Default                           | Purpose                                                                                                            |
| ----------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`          | `./data/commander-journal.sqlite` | Native SQLite file path, relative to `apps/backend`; Docker uses `/data/commander-journal.sqlite`.                 |
| `PORT`                  | `8000`                            | Native API port. Update the frontend proxy target if changed.                                                      |
| `CORS_ORIGIN`           | `http://localhost:5173`           | Allowed browser origin for direct API requests.                                                                    |
| `SEED_SAMPLE_DATA`      | `true`                            | Set to `false` to disable automatic sample import.                                                                 |
| `LOCAL_USER_ID`         | `local-user`                      | Owner used by API queries and sample import. Changing it selects a different journal.                              |
| `VITE_API_PROXY_TARGET` | `http://localhost:8000`           | Frontend development proxy target; Compose sets `http://backend:8000`. Set it in the frontend process environment. |
| `VITE_SITE_URL`         | unset                             | Public origin for canonical page URLs and Open Graph URLs.                                                         |

## Tests and CI

Backend tests use Deno with isolated in-memory SQLite databases and a temporary file-backed database. They cover request validation, HTTP responses, owner isolation, filtered history, backdated inserts, analytics, sample imports, and migration upgrades with existing records. They never open the configured application database. Coverage fails below 90% for lines, branches, or functions in the imported backend modules. The small server and migration CLI entry points are checked by type checks and the Docker smoke test.

Frontend tests use Vitest, Vue Test Utils, and jsdom. They exercise API errors, navigation, game entry, filtering and refresh, response ordering, deck editing, and dashboard states. Coverage includes app-owned views, the application shell, API/helpers, game entry, and mana pips, including files with no tests. Generated `components/ui` wrappers and the Vite bootstrap/router configuration are outside the coverage gate. Thresholds are 80% for lines/statements/functions and 75% for branches. These are component tests, not browser end-to-end tests.

Playwright tests in [`apps/frontend/e2e`](apps/frontend/e2e) drive the real frontend and API in a browser: game entry through the deck picker, editing and deleting, history filters and pagination, partner decks and archiving, CSV import and export, and analytics deep links. A separate `pwa` project runs [`pwa.spec.ts`](apps/frontend/e2e/pwa.spec.ts) against a production build served by `vite preview`, because only builds contain the manifest and service worker: it checks the manifest and icons, the service worker registration, the offline app shell, and that `/api` is never cached. `pnpm test:e2e` starts both servers on spare ports against an empty temporary journal, so it never opens your database, and card-name requests are stubbed instead of calling Scryfall. Locally it uses your installed Chrome; CI installs Playwright's Chromium. Failed CI runs keep the HTML report as an artifact for seven days.

`pnpm test:coverage` generates HTML and LCOV reports:

- Backend: `apps/backend/coverage/html/index.html` and `apps/backend/coverage/lcov.info`
- Frontend: `apps/frontend/coverage/index.html` and `apps/frontend/coverage/lcov.info`

[GitHub Actions](.github/workflows/ci.yml) runs on pull requests, pushes to `main`, and manual dispatch. Separate jobs check formatting/lint (including the design system rules), types/build, backend coverage, frontend coverage, browser end-to-end tests, dependency vulnerabilities, and Docker Compose startup with the frontend API proxy. Coverage reports and the frontend build are retained as artifacts for seven days.

## Database maintenance

For native development:

```fish
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

Generate a migration after editing the schema, review its SQL, and commit its snapshot together with the migration. `db:migrate` applies pending migrations; it is also run automatically at API startup. `db:seed` imports the checked-in snapshots for `LOCAL_USER_ID` only when that owner has no games. It reuses existing decks by name and never replaces their metadata. A per-owner import marker prevents sample data from returning after games are deleted.

Before upgrading an existing Docker journal, create a consistent SQLite backup while the app is running:

```fish
docker compose exec backend deno eval 'import { DatabaseSync } from "node:sqlite"; const db = new DatabaseSync("/data/commander-journal.sqlite"); db.prepare("VACUUM INTO ?").run("/data/journal-backup.sqlite"); db.close()'
docker compose cp backend:/data/journal-backup.sqlite ./journal-backup.sqlite
```

Use a new backup filename each time; SQLite refuses to overwrite an existing backup. Keep the exported file outside the repository. `docker compose down` preserves the journal; `docker compose down --volumes` deletes its database and dependency volumes.

## API

| Method | Path             | Behavior                                                                                                                                                                                                            |
| ------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`    | Health response.                                                                                                                                                                                                    |
| GET    | `/api/dashboard` | Totals, active and archived deck performance, seven calendar months ending in the current UTC month (including empty months), annual statistics, and six recent games. Archived games remain in totals and history. |
| GET    | `/api/decks`     | Active decks; add `includeInactive=true` for archived decks.                                                                                                                                                        |
| POST   | `/api/decks`     | Create a deck from `SaveDeckInput`. Names are unique per owner.                                                                                                                                                     |
| PATCH  | `/api/decks/:id` | Replace editable metadata using the full `SaveDeckInput`; archive with `active=false`.                                                                                                                              |
| GET    | `/api/games`     | Newest first; optional `deckId`, `result=win\|loss`, inclusive `from`/`to` ISO dates, and integer `limit` from 1 to 1000 (default 10), and a nonnegative integer `offset`. Invalid or reversed filters return 422.  |
| POST   | `/api/games`     | Create a game from `CreateGameInput` using a deck owned by the configured owner.                                                                                                                                    |

Contracts live in [`packages/shared/src/index.ts`](packages/shared/src/index.ts). Errors use `{ error, issues? }`: malformed JSON returns 400, missing resources 404, duplicate deck names 409, and invalid fields/deck references 422. Decklist URLs accept HTTP(S) only. The game history view uses 25-row pages with a total count. Deck reports include every active and archived deck, with search, status filtering, and sorting. Game entry and editing share a form with field-specific validation errors; deleting a game requires confirmation.

## API documentation and CSV transfer

Open [interactive API documentation](http://localhost:5173/api/docs) or download the [OpenAPI 3.1 schema](http://localhost:5173/api/openapi.json) to generate API clients. Schemas reuse the request validation definitions; API tests check documentation and response behavior. Interactive docs load pinned Swagger UI assets from unpkg, while the schema is served locally. The API currently uses the configured local owner and has no login or token flow.

Additional endpoints:

| Method | Path                                     | Behavior                                                                                |
| ------ | ---------------------------------------- | --------------------------------------------------------------------------------------- |
| GET    | `/api/games/page`                        | `{ items, total, limit, offset }` with the same filters as game history.                |
| GET    | `/api/cards/names?q=...`                 | Up to 20 matching Scryfall card names; queries require 2–100 characters.                |
| PATCH  | `/api/games/:id`                         | Edit a game using the full `CreateGameInput`; deck references must belong to the owner. |
| DELETE | `/api/games/:id`                         | Delete a game; returns 204.                                                             |
| GET    | `/api/decks/performance`                 | Lifetime statistics for all active and archived decks.                                  |
| GET    | `/api/season`                            | Current UTC year's games, wins, and win rate.                                           |
| GET    | `/api/games/export`, `/api/decks/export` | Complete owner-scoped UTF-8 CSV downloads, without a page-size cap.                     |
| POST   | `/api/games/import`, `/api/decks/import` | CSV in the request body with `Content-Type: text/csv`; returns `{ created, updated }`.  |

Export and import controls are available on the game history and deck pages. Import deck CSV before game CSV when restoring a journal. Files use comma-separated values, optional UTF-8 BOM, quoted fields, escaped quotes, and CRLF or LF lines. The exported headers are required; their order may change. Import at most 10 MiB and 10,000 records per file. All rows are validated and committed in one transaction; invalid files save nothing and report record-specific errors.

- Deck columns: `id,name,commander,colors,theme,commanderBracket,active,decklistUrl,notes`. Colors use `W|U|B|R|G|C` tokens separated by `|`; an empty cell means no colors. Optional fields may be empty.
- Game columns: `id,playedAt,playerCount,deckName,result,wentFirst,commanderCasts,notes`. Dates use `YYYY-MM-DD`, results use `win`/`loss`, and booleans use `true`/`false`. Empty casts or notes mean unknown/absent. Deck names must match an existing owned deck, including archived decks.
- Keep exported IDs to update existing records on re-import. Blank IDs create new records. Deck import also matches existing names so it can restore references without duplicating the roster. Record IDs belonging to another owner are rejected. Omitted records are never deleted by an import.

The season card reports current-year games, wins, and win rate using UTC year boundaries. Calendar activity includes zero-game months and excludes months outside its seven-month window. Lifetime totals and deck reports continue to include older games.

The most-played deck summary includes its lifetime game count (`totals.favoriteDeckGames`), including archived decks. Monthly chart bars show games, wins, and win rate on hover, keyboard focus, or tap, with an integer game-count axis. The Analytics navigation link scrolls to this report, including when opening a direct `/#analytics` link.

Game history has quick date filters for the last 7 days, last 30 days, this year, and all time. Rolling ranges include today and use local browser dates; selecting one preserves the deck/result filters and resets pagination. The From/To inputs still support custom inclusive ranges.

Analytics also compares lifetime win rates when going first and when not going first, with games/wins for both groups and their difference in percentage points (`turnOrder`). A group without games has a null win rate; the comparison is null until both groups have games. These raw rates do not adjust for deck choice or pod size.

The going-first card shows the pod-adjusted comparison. For each pod size present in both turn-order groups, it calculates the two win rates and averages them with the same weights: that pod size's combined game count divided by all matched games. Only shared pod sizes enter the adjusted rates; the API reports the matched game counts and sizes in `turnOrder.adjusted`. No shared sizes means null adjusted rates and difference. This uses [direct standardization](https://www.cdc.gov/nchs/hus/sources-definitions/age-adjustment.htm) with pod size as the grouping variable; deck choice and player skill remain uncontrolled.

Pod-adjusted performance (`podSize`) compares actual wins with the equal-chance baseline, summing `1 / playerCount` across games. The baseline win percentage is that sum divided by the number of games, and the performance ratio is actual wins divided by that sum. 1.00× matches the baseline; ratios may exceed 1 without implying a win percentage over 100%. It uses each game's pod size, rather than the average pod size. A collapsible table shows results for each player count. Empty journals return null percentages and ratios. All calculations use unrounded counts and round only the reported results.

Current and longest lifetime win streaks (`winStreaks`) count consecutive wins across active and archived decks. A loss ends a run; the current streak is zero if the latest game is a loss or the journal is empty. Streaks follow game history order: played date descending, then creation timestamp descending, then ID descending for ties. Backdated games, edits, deletes, and imports recalculate these statistics. They use all owned games without the history pagination limit.

## Commander selection and EDHREC

The deck editor includes card-name autocomplete and a Partner commanders toggle. Each commander gets its own picker and EDHREC link. Two names are saved in the existing `commander` field as `First // Second`; imported single-slash pairs are still understood and are not rewritten until edited. Toggling the partner off excludes it from the saved value and retains the draft name if toggled back on. Selecting another deck resets the draft controls.

Suggestions use [Scryfall's card-name catalog](https://scryfall.com/docs/api/catalogs/card-names), with double-faced cards represented by their front face. They cover card names, not a curated list of legal commanders, and do not enforce commander/pairing legality. Manual names remain possible when the catalog is unavailable. EDHREC links use resolved full card names; unambiguous imported abbreviations resolve automatically, while names such as “Chainer” need a specific card selection.

`GET /api/cards/names?q=...` returns up to 20 case-insensitive matches, with prefix matches first. Queries must have 2–100 characters. The backend downloads the catalog once, shares concurrent initial requests, and searches it locally. It caches `scryfall-card-names.json` beside the configured SQLite database, including in the persistent Docker data volume. Refresh happens on the first search after 24 hours. If refresh fails, an existing snapshot still serves suggestions; without one, the endpoint returns 503. Retry cooldowns honor `Retry-After` and wait at least 30 seconds. Tests use mocked fetches and temporary cache files, never the user's journal or live Scryfall requests.

## Frontend design system

The frontend's colors, fonts, shadows and layering are design tokens in [`apps/frontend/src/styles/tokens.css`](apps/frontend/src/styles/tokens.css). The [design system guide](docs/design-system.md) explains the tokens, when to use each shadcn-vue primitive, the page and form patterns, and do's and don'ts. Stylelint and ESLint enforce it in `pnpm lint`: raw colors, Tailwind palette colors, arbitrary Tailwind values and hand-written shadows or z-indexes fail outside the token file.

## Frontend branding and metadata

The crown favicon matches the navigation icon. Page titles, descriptions, Open Graph fields, and Twitter summary metadata are managed by [`@unhead/vue`](https://unhead.unjs.io/) and update when navigating to Overview, Analytics, Game history, or Decks. Metadata uses generic product descriptions, without personal journal content. `index.html` includes default metadata for the initial HTML response; page-specific updates happen in the browser because this is a client-rendered SPA, not an SSR/prerendered site.

Set `VITE_SITE_URL` in the root `.env` to the public HTTP(S) origin when hosting, for example `https://journal.example`. Vite reads the root environment file for native development; Compose forwards this value to the frontend. Rebuild/restart the frontend after changing it. Without a valid public origin, canonical links and Open Graph URLs are omitted. Canonicals use the page path without filter/query/hash state; Analytics shares the Overview canonical because it is a section on that page.

The deck library and performance report share color identity helpers and a color filter. A single-color filter includes multicolor decks containing that color; a named combination filter matches that exact identity regardless of stored color order. Sorting groups by color count, then WUBRG order, with deck name as a stable tiebreaker. Names follow the [Ravnica guilds, Alara shards, and Tarkir clans](https://magic.wizards.com/en/news/making-magic/faction-packed-2018-10-15); four-color identities use descriptive “Non-white”/“Non-blue” etc. labels, and five colors use “Five-color.” Empty color metadata is labeled “Colors not set” and sorted last; explicit `C` means colorless. Both have separate filter options.

## Installable app

The frontend is a Progressive Web App built with [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (configured in [`apps/frontend/vite.config.ts`](apps/frontend/vite.config.ts)). Production builds emit `manifest.webmanifest` and a Workbox service worker, `sw.js`, which precaches the app shell and falls back to `index.html` for client-side routes. `/api` requests are never cached or answered from the shell, so statistics are never stale and writes always reach the server. New versions wait for the user to choose **Reload** in the update notice. The dev server does not register a service worker. Installing requires HTTPS or `localhost`; see [hosting on a NAS](docs/nas-hosting.md#install-it-as-an-app).

The PNG icons in `apps/frontend/public` are generated from `favicon.svg`. After changing the favicon, run `node scripts/generate-pwa-icons.mjs` in `apps/frontend` (it needs `rsvg-convert` from librsvg) and commit the results.

## Repository layout

```text
apps/
  frontend/       Vue application and shadcn-vue components
  backend/        Deno API, Drizzle schema/migrations, sheet snapshots
packages/
  shared/         TypeScript API contracts shared by both apps
```

## Product scope

The application tracks games and the deck metadata needed to understand those games:

- fast game entry using the seven fields from the existing game sheet
- totals, win rate, monthly activity, deck performance, and recent matches
- a deck roster with commander, color identity, theme, optional decklist URL, notes, and active/archive state
- linkable views: `/decks?deck=<id>` opens a deck, and `/games?deck=<id>&result=win&from=…&to=…` opens a filtered history; dashboard tiles, deck performance rows, and deck names in game tables link there
- no card inventory, card search, mana curve, or deck construction features

## Imported sample data

The checked-in JSON snapshots are deterministic seed data:

- [`apps/backend/seed/google-sheet-snapshot.json`](apps/backend/seed/google-sheet-snapshot.json)
- [`apps/backend/seed/current-decks-snapshot.json`](apps/backend/seed/current-decks-snapshot.json)

They are imported once per configured owner, only when that owner has no games and sample initialization has not already completed. Existing journals are marked initialized on their first startup after upgrade. Set `SEED_SAMPLE_DATA=false` before starting a new journal to start empty; it does not remove data already imported.

## Multi-user direction

The MVP intentionally has no login flow, but `games` and `decks` already carry an `owner_id`. All repository queries are scoped to `LOCAL_USER_ID`, and deck names are unique per owner rather than globally. A later version can replace that local owner context with authenticated user/session middleware without rewriting the core tables.

For a hosted multi-user deployment, the likely next steps are authentication, a `users` table, per-request owner context, authorization tests, and—if writes need to scale across multiple app instances—a move from local SQLite to PostgreSQL. Those concerns are intentionally outside this single-user draft. The plan, covering request identity, legacy journal claiming, API clients, and authorization tests, is tracked in [issue #28](https://github.com/Bassadin/commander-journal/issues/28). All new endpoints already use a central request owner context, currently populated from `LOCAL_USER_ID`.
