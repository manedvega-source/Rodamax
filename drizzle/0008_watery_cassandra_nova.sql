ALTER TABLE `service_orders` ADD `isQuoted` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `quotedAt` timestamp;