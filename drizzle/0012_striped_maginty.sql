CREATE TABLE `quote_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quoteId` int NOT NULL,
	`itemType` varchar(20),
	`catalogItemId` int,
	`concept` varchar(255) NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`unitPrice` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quote_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quotes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`folio` varchar(20) NOT NULL,
	`clientId` int NOT NULL,
	`deviceId` int NOT NULL,
	`faultDescription` text NOT NULL,
	`notes` text,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`convertedOrderId` int,
	`convertedAt` timestamp,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `quotes_id` PRIMARY KEY(`id`),
	CONSTRAINT `quotes_folio_unique` UNIQUE(`folio`)
);
