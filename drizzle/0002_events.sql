CREATE TABLE `event` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`occurred_at` text NOT NULL,
	`type` text NOT NULL,
	`custom_type` text,
	`description` text,
	`objective` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `tree`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `event_tree_id_occurred_at_idx` ON `event` (`tree_id`,`occurred_at`);