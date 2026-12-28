CREATE TABLE `design` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`photo_id` text NOT NULL,
	`name` text NOT NULL,
	`notes` text,
	`marks` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `tree`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`photo_id`) REFERENCES `photo`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `design_tree_id_idx` ON `design` (`tree_id`);--> statement-breakpoint
CREATE INDEX `design_photo_id_idx` ON `design` (`photo_id`);