# Feature guide

Commander Journal is a local, single-user record of Commander games and decks. Open it at <http://localhost:5173> after [starting the app](../README.md#run-it). The sidebar links to Overview, Game history, Decks, and the Analytics section of Overview. The crown logo returns to Overview.

## Log and review games

Use **Log game** in the top bar, or the round **+** button in the bottom-right corner of every page, to record the date, player count, deck, result, whether you went first, commander casts, and optional notes. The deck picker searches active decks by deck or commander name. Create a deck on the Decks page first if it is missing.

**Game history** lists newest games first, 25 per page, including games with archived decks. Filter by deck or result, choose a quick range (last 7 days, last 30 days, this year, or all time), or enter custom From and To dates. Date bounds include both selected days. The quick ranges use your browser's local dates and keep any deck and result filters. Edit a game from its row; Delete asks for confirmation. Changes update the dashboard statistics.

## Manage decks

**Decks** shows active and archived decks. Create a deck or select one to edit its name, commander, color identity, theme, Commander bracket, decklist URL, notes, and active state. Archiving keeps its games and statistics. The library can filter by individual colors or exact color combination and sort by name or color identity. Its labels name the two- and three-color combinations; missing colors and colorless decks are distinct.

The commander field offers card-name suggestions. **Partner commanders** opens a second picker; toggling it off keeps the second name in the unsaved draft but saves only the first commander. Each resolved full name gets its own EDHREC link. Suggestions use a locally cached Scryfall card-name catalog that refreshes after 24 hours. You can still type a name if suggestions are unavailable. The catalog includes cards that cannot be commanders, and the app does not check commander or partner legality or assign colors automatically. Ambiguous shortened names need a full card selection for an EDHREC link.

## Read the statistics

**Overview** shows lifetime games, wins and win rate, the most-played deck with its game count, average pod size, and recent games. The sidebar shows the current UTC year's games, wins, and win rate. The **Games & win rate** chart covers seven UTC calendar months, including empty months. Hover, focus, or tap a bar to see its games, wins, and win rate; the vertical axis counts games and wins.

**Analytics** is a section on Overview. It shows:

- Going-first win rates adjusted to the same mix of pod sizes. Only pod sizes represented in both turn-order groups count toward the comparison. Deck choice and player skill are not adjusted.
- Current and longest lifetime win streaks, across all decks in game-history order.
- Overall win rate against an equal-chance baseline calculated from each game's player count. The ratio is actual wins divided by expected wins; 1.00× matches the baseline. Expand the table to see each pod size.
- Lifetime deck performance, including archived decks, with search and status/color filters and sorting by games, raw win rate, or color identity. Deck win rates here are not normalized by pod size.

## Install the app

When the journal is served over HTTPS, you can install it from the browser: **Install** in Chrome's or Edge's address bar, or **Add to Home Screen** on a phone. The installed app opens in its own window. Its icon's shortcut menu (long press or right-click) jumps straight to logging a game, the game history, or decks. It opens without a connection, but it shows data only while it can reach the server. When a new version is available, a notice at the bottom offers **Reload**.

## Move data and use the API

Game history and Decks each have **Export** and **Import CSV** controls. Export downloads all records of that type. For a restore, import decks before games because game rows refer to decks by name. Keep exported IDs to update existing records; blank IDs create new ones. An import validates every row and saves the whole file in one transaction, so an invalid row saves nothing. Files may contain up to 10 MiB and 10,000 data rows. The [README lists the exact columns and matching rules](../README.md#api-documentation-and-csv-transfer).

The same data is available through the [interactive API docs](http://localhost:5173/api/docs) and [OpenAPI 3.1 schema](http://localhost:5173/api/openapi.json). The API currently uses one configured local owner and has no login or API tokens. Run it locally; [authentication and public multi-user hosting are planned separately](https://github.com/Bassadin/commander-journal/issues/28).

Page titles and SEO metadata update in the browser. Because this is a client-rendered app, the first HTML response contains generic metadata rather than route-specific social previews. Commander Journal tracks games and deck metadata; it does not manage card inventory or build decklists.
