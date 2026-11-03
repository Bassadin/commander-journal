DROP INDEX IF EXISTS `games_played_at_idx`;--> statement-breakpoint
CREATE INDEX `games_owner_played_at_idx` ON `games` (`owner_id`,`played_at`);