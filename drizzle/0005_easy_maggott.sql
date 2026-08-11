CREATE TABLE `catalog_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`price` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `catalog_products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `catalog_services` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`price` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `catalog_services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `device_models` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceTypeId` int NOT NULL,
	`name` varchar(150) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `device_models_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `order_items` ADD `itemType` varchar(20);--> statement-breakpoint
ALTER TABLE `order_items` ADD `catalogItemId` int;