ALTER TABLE `decks` ADD `owner_id` text DEFAULT 'local-user' NOT NULL;--> statement-breakpoint
ALTER TABLE `decks` ADD `theme` text;--> statement-breakpoint
ALTER TABLE `decks` ADD `decklist_url` text;--> statement-breakpoint
ALTER TABLE `decks` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `games` ADD `owner_id` text DEFAULT 'local-user' NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_decks` (
	`id` text PRIMARY KEY,
	`owner_id` text DEFAULT 'local-user' NOT NULL,
	`name` text NOT NULL,
	`commander` text,
	`colors` text NOT NULL,
	`theme` text,
	`decklist_url` text,
	`notes` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_decks`(`id`, `name`, `commander`, `colors`, `active`, `created_at`) SELECT `id`, `name`, `commander`, `colors`, `active`, `created_at` FROM `decks`;--> statement-breakpoint
DROP TABLE `decks`;--> statement-breakpoint
ALTER TABLE `__new_decks` RENAME TO `decks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `decks_active_idx` ON `decks` (`owner_id`,`active`);--> statement-breakpoint
CREATE UNIQUE INDEX `decks_owner_name_unique` ON `decks` (`owner_id`,`name`);