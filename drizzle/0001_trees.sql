CREATE TABLE `tree` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`species` text,
	`scientific_name` text,
	`cultivar` text,
	`acquired_on` text,
	`origin` text,
	`price_cents` integer,
	`location` text,
	`exposure` text,
	`age_kind` text NOT NULL,
	`birth_year` integer,
	`current_style` text,
	`target_style` text,
	`stages` text NOT NULL,
	`notes` text,
	`status` text DEFAULT 'current' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `tree_user_id_idx` ON `tree` (`user_id`);