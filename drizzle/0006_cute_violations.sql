CREATE TABLE `service_names` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_names_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_qualities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_qualities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `catalog_services` ADD `serviceNameId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `catalog_services` ADD `deviceTypeId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `catalog_services` ADD `deviceModelId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `catalog_services` ADD `qualityId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `catalog_services` ADD `description` text;--> statement-breakpoint
ALTER TABLE `catalog_services` DROP COLUMN `name`;