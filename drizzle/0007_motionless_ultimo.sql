CREATE TABLE `catalog_diagnostics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceTypeId` int NOT NULL,
	`price` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `catalog_diagnostics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `counter_sale_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`stockProductId` int,
	`concept` varchar(500) NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`unitPrice` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `counter_sale_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `counter_sale_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`amount` int NOT NULL,
	`bankId` int NOT NULL,
	`date` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `counter_sale_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `counter_sales` (
	`id` int AUTO_INCREMENT NOT NULL,
	`folio` varchar(20) NOT NULL,
	`clientId` int,
	`total` int NOT NULL DEFAULT 0,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `counter_sales_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_photos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`url` text NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`caption` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_tickets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`message` text NOT NULL,
	`createdBy` int NOT NULL,
	`createdByName` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_tickets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_names` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_names_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stock_categories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`description` varchar(500) NOT NULL,
	`categoryId` int,
	`supplierId` int,
	`quantity` int NOT NULL DEFAULT 0,
	`cost` int NOT NULL DEFAULT 0,
	`publicPrice` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `stock_products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `suppliers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','mostrador','tecnico') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `catalog_products` ADD `productNameId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `catalog_products` ADD `description` text;--> statement-breakpoint
ALTER TABLE `clients` ADD `referralSource` varchar(255);--> statement-breakpoint
ALTER TABLE `order_statuses` ADD `isDefault` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `isWarranty` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `parentOrderId` int;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `noRepair` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `isAuthorized` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `authorizedAt` timestamp;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `deliveryDate` timestamp;--> statement-breakpoint
ALTER TABLE `catalog_products` DROP COLUMN `name`;