# Commander Journal

A local-first Commander game tracker and analytics dashboard. It replaces the data-entry and reporting workflow of two Google Sheets without trying to become a deckbuilding platform.

The draft starts with snapshots of:

- 642 historical games from the `Daten` tab of the game log
- 28 current decks from the `Decks` tab of the deck roster
- historical decks retained as archived records so old games keep valid references

## Run it

The recommended development path only requires Docker:

```fish
docker compose up --build
```

Open <http://localhost:5173>. The API is available at <http://localhost:8000/api/health>.

SQLite data lives in the `commander_data` Docker volume. To stop the app without deleting data:

```fish
docker compose down
```

For native development, install Deno 2.9+, Node 24+, and pnpm 10.14+, then run:

```fish
pnpm install
pnpm dev
```

Useful checks:

```fish
pnpm check
pnpm test
pnpm build
```

## Stack decision

- **Frontend:** Vue 3, Vue Router, Vite, TypeScript, Tailwind CSS 4, and shadcn-vue. Vue keeps the UI in a familiar ecosystem; shadcn-vue provides editable, app-owned components instead of a locked component package.
- **Backend:** Deno 2 and Hono. Hono is small and works natively with Deno. NestJS may run through Deno's Node compatibility layer, but it is still a Node-first framework and would make the Deno experiment mostly a compatibility exercise.
- **Data:** SQLite through Deno's built-in `node:sqlite`, with Drizzle ORM for typed schema, CRUD, and migrations. Analytics use focused SQL queries where SQL is clearer than ORM composition.
- **Workspace:** A plain pnpm monorepo. No Nx or Turborepo is needed at this size.
- **Development:** Docker Compose runs separate hot-reloading frontend and backend services and persists SQLite in a named volume.

Drizzle's native `node:sqlite` adapter is currently on its 1.0 release-candidate line, so it is pinned deliberately. Revisit that pin before a production release.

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
- no card inventory, card search, mana curve, or deck construction features

## Imported sample data

The checked-in JSON snapshots are deterministic seed data:

- [`apps/backend/seed/google-sheet-snapshot.json`](apps/backend/seed/google-sheet-snapshot.json)
- [`apps/backend/seed/current-decks-snapshot.json`](apps/backend/seed/current-decks-snapshot.json)

They are imported only when the database contains no games. Set `SEED_SAMPLE_DATA=false` to start empty.

## Multi-user direction

The MVP intentionally has no login flow, but `games` and `decks` already carry an `owner_id`. All repository queries are scoped to `LOCAL_USER_ID`, and deck names are unique per owner rather than globally. A later version can replace that local owner context with authenticated user/session middleware without rewriting the core tables.

For a hosted multi-user deployment, the likely next steps are authentication, a `users` table, per-request owner context, authorization tests, and—if writes need to scale across multiple app instances—a move from local SQLite to PostgreSQL. Those concerns are intentionally outside this single-user draft.
