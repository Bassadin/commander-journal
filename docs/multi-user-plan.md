# Authentication and multi-user plan

Login, account management, and public multi-user hosting are deferred. The current API serves the configured `LOCAL_USER_ID`; it is a local single-user journal.

## Boundaries already in place

- A single API middleware sets `context.get('ownerId')`. Handlers pass that owner to repositories, analytics, mutations, and CSV transfer. Replacing this middleware does not require rewriting handlers.
- Games and decks carry `owner_id`; names are unique within an owner. Game creation and editing validate ownership of the referenced deck. Reads, deletes, and import/export are owner scoped.
- IDs remain globally unique. Imports reject IDs belonging to another owner and run in a single transaction. CSV does not carry an owner field.
- Regression tests exercise Alice/Bob isolation and rejection of cross-owner edits, deletes, and imports.
- OpenAPI 3.1 documents the current API at `/api/openapi.json`, with interactive docs at `/api/docs`. It advertises no authentication scheme until one actually exists.
- A sample-import marker is maintained per owner so removing games does not cause deleted records to return at startup.

## Implementation sequence

1. **Accounts and authentication.** Select an OIDC provider or session implementation before adding a login flow. Add a `users` table keyed by an immutable internal user ID, linked to the provider's issuer/subject. Keep display names separate from ownership identifiers.
2. **Request identity.** Replace the local-owner middleware with verified identity. Reject unauthenticated data requests with 401. Derive the owner from the verified session/token, never from a caller-controlled header, query string, CSV field, or body. Decide whether health and documentation remain public.
3. **Claiming existing journals.** Back up the database and provide an explicit, one-time claim process for the existing local owner. Move decks, games, and sample-import markers together in a transaction. Do not silently assign every legacy journal to the first account to log in.
4. **Authorization and constraints.** Retain repository owner checks and add a composite database foreign key from `(games.owner_id, games.deck_id)` to `(decks.owner_id, decks.id)` to protect against inconsistent externally written data. Verify ownership for every endpoint with authenticated integration tests. Return 404 for another owner's resources without revealing their metadata.
5. **Clients and documentation.** Publish the implemented OpenAPI security scheme, document 401/403 behavior, and regenerate clients. Choose token or cookie authentication deliberately; cookie-based writes need a CSRF strategy. Restrict CORS to actual browser clients. Check that documentation examples use the real authentication mechanism.
6. **Hosting.** Select TLS termination, backups/restore, secret storage, rate and upload limits, and session expiry/revocation. Keep SQLite for a single application instance; evaluate PostgreSQL before adding multiple writing instances.

## Decisions to make before implementation

- Identity provider, permitted sign-up, account lifecycle, and session/token expiry.
- Journal ownership: one private journal per account, sharing, or organizations. The initial implementation should preserve private ownership unless sharing is explicitly required.
- User timezone for calendar activity and annual summaries; these currently use UTC boundaries.
- CSV transfer between accounts: generate new server IDs and map deck references when copying another owner's export rather than preserving IDs that collide with existing records.
- Whether API consumers need delegated OAuth clients or personal access tokens.

## Acceptance checks

Authenticate two users and verify that list results, counts, reports, mutations, CSV exports/imports, and sample initialization remain isolated. Test missing/expired credentials, spoofed owner inputs, foreign deck references, legacy data claiming, logout/revocation, and any sharing policy. Exercise both UI and direct API clients. No public multi-user deployment is complete before these checks pass.
