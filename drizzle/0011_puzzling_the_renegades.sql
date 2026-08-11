ALTER TABLE `clients` MODIFY COLUMN `phone` varchar(20) NOT NULL;--> statement-breakpoint
ALTER TABLE `clients` ADD `contactMethod` varchar(50) DEFAULT 'Otro' NOT NULL;--> statement-breakpoint
ALTER TABLE `service_orders` ADD `businessDays` int;