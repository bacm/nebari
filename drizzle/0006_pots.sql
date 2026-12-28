ALTER TABLE `tree` ADD `container` text;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_shape` text;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_length` integer;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_width` integer;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_height` integer;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_material` text;--> statement-breakpoint
ALTER TABLE `tree` ADD `substrate` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `tree` ADD `pot_notes` text;