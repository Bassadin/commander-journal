-- The previous snapshot included this check, but its SQL migration only added
-- the column. Rebuild the table to enforce the declared schema on existing data.
CREATE TABLE `__new_decks` (
    `id` text PRIMARY KEY,
    `owner_id` text DEFAULT 'local-user' NOT NULL,
    `name` text NOT NULL,
    `commander` text,
    `colors` text NOT NULL,
    `theme` text,
    `commander_bracket` integer,
    `decklist_url` text,
    `notes` text,
    `active` integer DEFAULT true NOT NULL,
    `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT `decks_commander_bracket_check` CHECK (`commander_bracket` IS NULL OR `commander_bracket` BETWEEN 1 AND 5)
);
--> statement-breakpoint
INSERT INTO `__new_decks` (`id`, `owner_id`, `name`, `commander`, `colors`, `theme`, `commander_bracket`, `decklist_url`, `notes`, `active`, `created_at`)
SELECT `id`, `owner_id`, `name`, `commander`, `colors`, `theme`, `commander_bracket`, `decklist_url`, `notes`, `active`, `created_at` FROM `decks`;
--> statement-breakpoint
DROP TABLE `decks`;
--> statement-breakpoint
ALTER TABLE `__new_decks` RENAME TO `decks`;
--> statement-breakpoint
CREATE INDEX `decks_active_idx` ON `decks` (`owner_id`, `active`);
--> statement-breakpoint
CREATE UNIQUE INDEX `decks_owner_name_unique` ON `decks` (`owner_id`, `name`);
