CREATE TABLE `decks` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL UNIQUE,
	`commander` text,
	`colors` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY,
	`played_at` text NOT NULL,
	`player_count` integer NOT NULL,
	`deck_id` text NOT NULL,
	`result` text NOT NULL,
	`went_first` integer DEFAULT false NOT NULL,
	`commander_casts` integer,
	`notes` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT `fk_games_deck_id_decks_id_fk` FOREIGN KEY (`deck_id`) REFERENCES `decks`(`id`) ON DELETE RESTRICT,
	CONSTRAINT "games_player_count_check" CHECK("player_count" BETWEEN 2 AND 8),
	CONSTRAINT "games_commander_casts_check" CHECK("commander_casts" IS NULL OR "commander_casts" >= 0)
);
--> statement-breakpoint
CREATE INDEX `decks_active_idx` ON `decks` (`active`);--> statement-breakpoint
CREATE INDEX `games_played_at_idx` ON `games` (`played_at`);--> statement-breakpoint
CREATE INDEX `games_deck_id_idx` ON `games` (`deck_id`);