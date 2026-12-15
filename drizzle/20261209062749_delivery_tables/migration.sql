CREATE TABLE `customer_addresses` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`user_id` bigint unsigned NOT NULL,
	`label` varchar(40) NOT NULL DEFAULT 'Home',
	`address` varchar(255) NOT NULL,
	`lat` decimal(10,7),
	`lng` decimal(10,7),
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
--> statement-breakpoint
CREATE TABLE `delivery_assignments` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_id` bigint unsigned NOT NULL,
	`rider_id` bigint unsigned NOT NULL,
	`assigned_by` bigint unsigned,
	`status` enum('offered','accepted','declined','cancelled','completed') NOT NULL DEFAULT 'offered',
	`offered_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`responded_at` datetime,
	`picked_up_at` datetime,
	`delivered_at` datetime,
	`cancelled_at` datetime
);
--> statement-breakpoint
CREATE TABLE `favorites` (
	`user_id` bigint unsigned NOT NULL,
	`product_id` bigint unsigned NOT NULL,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT PRIMARY KEY(`user_id`,`product_id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`user_id` bigint unsigned NOT NULL,
	`order_id` bigint unsigned,
	`type` varchar(40) NOT NULL,
	`title` varchar(120) NOT NULL,
	`body` varchar(255),
	`read_at` datetime,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_id` bigint unsigned NOT NULL,
	`method` enum('cash_on_pickup','cash_on_delivery','gcash') NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`status` enum('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
	`reference_no` varchar(60),
	`paid_at` datetime,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `ck_payments_amount` CHECK(`payments`.`amount` >= 0)
);
--> statement-breakpoint
CREATE TABLE `product_ratings` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_item_id` bigint unsigned NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`product_id` bigint unsigned NOT NULL,
	`stars` tinyint unsigned NOT NULL,
	`comment` varchar(255),
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `uq_product_ratings_item` UNIQUE INDEX(`order_item_id`),
	CONSTRAINT `ck_product_ratings_stars` CHECK(`product_ratings`.`stars` BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE `rider_locations` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`rider_id` bigint unsigned NOT NULL,
	`order_id` bigint unsigned,
	`lat` decimal(10,7) NOT NULL,
	`lng` decimal(10,7) NOT NULL,
	`heading_deg` smallint unsigned,
	`speed_kph` decimal(5,1),
	`accuracy_m` decimal(6,1),
	`recorded_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `ck_rider_locations_lat` CHECK(`rider_locations`.`lat` BETWEEN -90 AND 90),
	CONSTRAINT `ck_rider_locations_lng` CHECK(`rider_locations`.`lng` BETWEEN -180 AND 180),
	CONSTRAINT `ck_rider_locations_heading` CHECK(`rider_locations`.`heading_deg` < 360)
);
--> statement-breakpoint
CREATE TABLE `rider_profiles` (
	`user_id` bigint unsigned PRIMARY KEY,
	`vehicle` varchar(60),
	`plate_number` varchar(20),
	`is_online` boolean NOT NULL DEFAULT false,
	`last_seen_at` datetime,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
--> statement-breakpoint
ALTER TABLE `order_status_history` MODIFY COLUMN `from_status` enum('pending','confirmed','preparing','ready_for_pickup','rider_assigned','picked_up','on_the_way','arriving_soon','delivered','cancelled');--> statement-breakpoint
ALTER TABLE `order_status_history` MODIFY COLUMN `to_status` enum('pending','confirmed','preparing','ready_for_pickup','rider_assigned','picked_up','on_the_way','arriving_soon','delivered','cancelled') NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `status` enum('pending','confirmed','preparing','ready_for_pickup','rider_assigned','picked_up','on_the_way','arriving_soon','delivered','cancelled') DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `pickup_method` enum('in_store','delivery') DEFAULT 'in_store' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `payment_method` enum('cash_on_pickup','cash_on_delivery','gcash') DEFAULT 'cash_on_pickup' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('customer','employee','admin','rider') DEFAULT 'customer' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `delivery_address` varchar(255);--> statement-breakpoint
ALTER TABLE `orders` ADD `delivery_lat` decimal(10,7);--> statement-breakpoint
ALTER TABLE `orders` ADD `delivery_lng` decimal(10,7);--> statement-breakpoint
ALTER TABLE `products` ADD `prep_minutes` smallint unsigned DEFAULT 15 NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `rating_avg` decimal(2,1) DEFAULT (0.0) NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `rating_count` int unsigned DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `store_lat` decimal(10,7);--> statement-breakpoint
ALTER TABLE `store_settings` ADD `store_lng` decimal(10,7);--> statement-breakpoint
ALTER TABLE `store_settings` ADD `delivery_fee` decimal(10,2) DEFAULT (0.00) NOT NULL;--> statement-breakpoint
ALTER TABLE `store_settings` ADD `delivery_radius_km` decimal(4,1) DEFAULT (5.0) NOT NULL;--> statement-breakpoint
CREATE INDEX `ix_customer_addresses_user` ON `customer_addresses` (`user_id`,`is_default`);--> statement-breakpoint
CREATE INDEX `ix_assignments_order` ON `delivery_assignments` (`order_id`,`status`);--> statement-breakpoint
CREATE INDEX `ix_assignments_rider` ON `delivery_assignments` (`rider_id`,`status`);--> statement-breakpoint
CREATE INDEX `ix_favorites_product` ON `favorites` (`product_id`);--> statement-breakpoint
CREATE INDEX `ix_notifications_user` ON `notifications` (`user_id`,`read_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `ix_payments_order` ON `payments` (`order_id`);--> statement-breakpoint
CREATE INDEX `ix_product_ratings_product` ON `product_ratings` (`product_id`);--> statement-breakpoint
CREATE INDEX `ix_rider_locations_order` ON `rider_locations` (`order_id`,`recorded_at`);--> statement-breakpoint
CREATE INDEX `ix_rider_locations_rider` ON `rider_locations` (`rider_id`,`recorded_at`);--> statement-breakpoint
ALTER TABLE `customer_addresses` ADD CONSTRAINT `customer_addresses_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_rider_id_users_id_fkey` FOREIGN KEY (`rider_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_assigned_by_users_id_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `favorites` ADD CONSTRAINT `favorites_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `favorites` ADD CONSTRAINT `favorites_product_id_products_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `product_ratings` ADD CONSTRAINT `product_ratings_order_item_id_order_items_id_fkey` FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `product_ratings` ADD CONSTRAINT `product_ratings_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `product_ratings` ADD CONSTRAINT `product_ratings_product_id_products_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `rider_locations` ADD CONSTRAINT `rider_locations_rider_id_users_id_fkey` FOREIGN KEY (`rider_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `rider_locations` ADD CONSTRAINT `rider_locations_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `rider_profiles` ADD CONSTRAINT `rider_profiles_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;