import { sql } from 'drizzle-orm'
import {
    check,
    foreignKey,
    index,
    integer,
    sqliteTable,
    text,
    uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const decks = sqliteTable(
    'decks',
    {
        id: text('id').primaryKey(),
        ownerId: text('owner_id').notNull().default('local-user'),
        name: text('name').notNull(),
        commander: text('commander'),
        colors: text('colors', { mode: 'json' }).$type<string[]>().notNull(),
        theme: text('theme'),
        commanderBracket: integer('commander_bracket'),
        decklistUrl: text('decklist_url'),
        notes: text('notes'),
        active: integer('active', { mode: 'boolean' }).notNull().default(true),
        createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index('decks_active_idx').on(table.ownerId, table.active),
        uniqueIndex('decks_owner_name_unique').on(table.ownerId, table.name),
        // Target of the composite games -> decks foreign key below; SQLite requires a
        // unique index on exactly the referenced columns.
        uniqueIndex('decks_owner_id_unique').on(table.ownerId, table.id),
        check(
            'decks_commander_bracket_check',
            sql`${table.commanderBracket} IS NULL OR ${table.commanderBracket} BETWEEN 1 AND 5`,
        ),
    ],
)

export const games = sqliteTable(
    'games',
    {
        id: text('id').primaryKey(),
        ownerId: text('owner_id').notNull().default('local-user'),
        playedAt: text('played_at').notNull(),
        playerCount: integer('player_count').notNull(),
        deckId: text('deck_id').notNull(),
        result: text('result', { enum: ['win', 'loss'] }).notNull(),
        wentFirst: integer('went_first', { mode: 'boolean' }).notNull().default(false),
        commanderCasts: integer('commander_casts'),
        notes: text('notes'),
        createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
    },
    (table) => [
        index('games_owner_played_at_idx').on(table.ownerId, table.playedAt),
        index('games_deck_id_idx').on(table.deckId),
        // A game may only reference a deck that belongs to the same owner.
        foreignKey({
            name: 'games_owner_deck_fk',
            columns: [table.ownerId, table.deckId],
            foreignColumns: [decks.ownerId, decks.id],
        }).onDelete('restrict'),
        check('games_player_count_check', sql`${table.playerCount} BETWEEN 2 AND 8`),
        check(
            'games_commander_casts_check',
            sql`${table.commanderCasts} IS NULL OR ${table.commanderCasts} >= 0`,
        ),
    ],
)

export type DeckRow = typeof decks.$inferSelect
export type NewDeckRow = typeof decks.$inferInsert
export type GameRow = typeof games.$inferSelect
export type NewGameRow = typeof games.$inferInsert

export const sampleImports = sqliteTable('sample_imports', {
    ownerId: text('owner_id').primaryKey(),
    importedAt: text('imported_at').notNull().default(sql`CURRENT_TIMESTAMP`),
})
