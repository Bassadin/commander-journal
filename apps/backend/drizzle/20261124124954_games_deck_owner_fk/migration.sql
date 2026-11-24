-- Refuse to migrate if any existing game references another owner's deck. The
-- migration runner turns foreign_keys off while migrating, so the rebuilt table
-- below would otherwise accept those rows without checking them.
CREATE TEMP TABLE `__games_deck_owner_guard` (
	`mismatched_games` integer NOT NULL CHECK (`mismatched_games` = 0)
);
--> statement-breakpoint
INSERT INTO `__games_deck_owner_guard` (`mismatched_games`)
SELECT COUNT(*) FROM `games` LEFT JOIN `decks` ON `decks`.`id` = `games`.`deck_id` AND `decks`.`owner_id` = `games`.`owner_id`
WHERE `decks`.`id` IS NULL;
--> statement-breakpoint
DROP TABLE `__games_deck_owner_guard`;
--> statement-breakpoint
CREATE UNIQUE INDEX `decks_owner_id_unique` ON `decks` (`owner_id`,`id`);
--> statement-breakpoint
CREATE TABLE `__new_games` (
	`id` text PRIMARY KEY,
	`owner_id` text DEFAULT 'local-user' NOT NULL,
	`played_at` text NOT NULL,
	`player_count` integer NOT NULL,
	`deck_id` text NOT NULL,
	`result` text NOT NULL,
	`went_first` integer DEFAULT false NOT NULL,
	`commander_casts` integer,
	`notes` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT `games_owner_deck_fk` FOREIGN KEY (`owner_id`,`deck_id`) REFERENCES `decks`(`owner_id`,`id`) ON DELETE RESTRICT,
	CONSTRAINT "games_player_count_check" CHECK("player_count" BETWEEN 2 AND 8),
	CONSTRAINT "games_commander_casts_check" CHECK("commander_casts" IS NULL OR "commander_casts" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_games`(`id`, `owner_id`, `played_at`, `player_count`, `deck_id`, `result`, `went_first`, `commander_casts`, `notes`, `created_at`) SELECT `id`, `owner_id`, `played_at`, `player_count`, `deck_id`, `result`, `went_first`, `commander_casts`, `notes`, `created_at` FROM `games`;--> statement-breakpoint
DROP TABLE `games`;--> statement-breakpoint
ALTER TABLE `__new_games` RENAME TO `games`;--> statement-breakpoint
CREATE INDEX `games_owner_played_at_idx` ON `games` (`owner_id`,`played_at`);--> statement-breakpoint
CREATE INDEX `games_deck_id_idx` ON `games` (`deck_id`);
