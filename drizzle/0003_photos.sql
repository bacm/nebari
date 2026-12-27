CREATE TABLE `photo` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`event_id` text,
	`taken_on` text NOT NULL,
	`date_assumed` integer NOT NULL,
	`view` text,
	`format` text NOT NULL,
	`bytes` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `tree`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`event_id`) REFERENCES `event`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `photo_tree_id_taken_on_idx` ON `photo` (`tree_id`,`taken_on`);--> statement-breakpoint
CREATE INDEX `photo_event_id_idx` ON `photo` (`event_id`);