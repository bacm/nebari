CREATE TABLE `measure` (
	`id` text PRIMARY KEY NOT NULL,
	`tree_id` text NOT NULL,
	`measured_on` text NOT NULL,
	`kind` text NOT NULL,
	`label` text,
	`unit` text NOT NULL,
	`value` integer NOT NULL,
	`uncertainty` integer,
	`method` text,
	`point` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tree_id`) REFERENCES `tree`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `measure_tree_id_measured_on_idx` ON `measure` (`tree_id`,`measured_on`);