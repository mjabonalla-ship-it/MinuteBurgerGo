CREATE TABLE `cart_items` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`cart_id` bigint unsigned NOT NULL,
	`product_id` bigint unsigned NOT NULL,
	`quantity` smallint unsigned NOT NULL DEFAULT 1,
	`added_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `uq_cart_items_cart_product` UNIQUE INDEX(`cart_id`,`product_id`),
	CONSTRAINT `ck_cart_items_qty` CHECK(`cart_items`.`quantity` BETWEEN 1 AND 99)
);
--> statement-breakpoint
CREATE TABLE `carts` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`user_id` bigint unsigned NOT NULL,
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `uq_carts_user` UNIQUE INDEX(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` smallint unsigned AUTO_INCREMENT PRIMARY KEY,
	`name` varchar(40) NOT NULL,
	`sort_order` tinyint unsigned NOT NULL DEFAULT 0,
	CONSTRAINT `uq_categories_name` UNIQUE INDEX(`name`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_id` bigint unsigned NOT NULL,
	`product_id` bigint unsigned NOT NULL,
	`product_name` varchar(100) NOT NULL,
	`unit_price` decimal(10,2) NOT NULL,
	`quantity` smallint unsigned NOT NULL,
	`line_total` decimal(10,2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
	CONSTRAINT `ck_order_items_qty` CHECK(`order_items`.`quantity` BETWEEN 1 AND 99)
);
--> statement-breakpoint
CREATE TABLE `order_status_history` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_id` bigint unsigned NOT NULL,
	`from_status` enum('pending','confirmed','preparing','ready_for_pickup'),
	`to_status` enum('pending','confirmed','preparing','ready_for_pickup') NOT NULL,
	`changed_by` bigint unsigned,
	`changed_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`note` varchar(255)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`order_number` varchar(12),
	`customer_id` bigint unsigned NOT NULL,
	`handled_by` bigint unsigned,
	`status` enum('pending','confirmed','preparing','ready_for_pickup') NOT NULL DEFAULT 'pending',
	`pickup_method` enum('in_store') NOT NULL DEFAULT 'in_store',
	`payment_method` enum('cash_on_pickup') NOT NULL DEFAULT 'cash_on_pickup',
	`contact_name` varchar(100) NOT NULL,
	`contact_phone` varchar(20),
	`notes` varchar(255),
	`subtotal` decimal(10,2) NOT NULL,
	`pickup_fee` decimal(10,2) NOT NULL DEFAULT (0.00),
	`total` decimal(10,2) NOT NULL,
	`placed_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `uq_orders_number` UNIQUE INDEX(`order_number`),
	CONSTRAINT `ck_orders_total` CHECK(`orders`.`total` = `orders`.`subtotal` + `orders`.`pickup_fee`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`category_id` smallint unsigned NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`price` decimal(10,2) NOT NULL,
	`image_url` varchar(255),
	`is_available` boolean NOT NULL DEFAULT true,
	`created_by` bigint unsigned,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`deleted_at` datetime,
	CONSTRAINT `ck_products_price` CHECK(`products`.`price` >= 0)
);
--> statement-breakpoint
CREATE TABLE `refresh_tokens` (
	`id` varchar(64) PRIMARY KEY,
	`family_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`claims` json,
	`created_at` datetime(3) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`family_expires_at` datetime(3) NOT NULL,
	`used_at` datetime(3)
);
--> statement-breakpoint
CREATE TABLE `revoked_token_families` (
	`family_id` varchar(64) PRIMARY KEY,
	`revoked_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3))
);
--> statement-breakpoint
CREATE TABLE `store_settings` (
	`id` tinyint unsigned PRIMARY KEY DEFAULT 1,
	`store_name` varchar(80) NOT NULL,
	`pickup_address` varchar(200) NOT NULL,
	`prep_minutes` smallint unsigned NOT NULL DEFAULT 15,
	`pickup_fee` decimal(10,2) NOT NULL DEFAULT (0.00),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `ck_store_settings_single` CHECK(`store_settings`.`id` = 1)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` bigint unsigned AUTO_INCREMENT PRIMARY KEY,
	`role` enum('customer','employee','admin') NOT NULL DEFAULT 'customer',
	`full_name` varchar(100) NOT NULL,
	`email` varchar(120) NOT NULL,
	`phone` varchar(20),
	`password_hash` varchar(255) NOT NULL,
	`avatar_url` varchar(255),
	`employee_code` varchar(20),
	`shift_label` varchar(60),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP),
	CONSTRAINT `uq_users_email` UNIQUE INDEX(`email`),
	CONSTRAINT `uq_users_employee_code` UNIQUE INDEX(`employee_code`)
);
--> statement-breakpoint
CREATE INDEX `ix_order_items_order` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `ix_status_history_order` ON `order_status_history` (`order_id`,`changed_at`);--> statement-breakpoint
CREATE INDEX `ix_orders_customer` ON `orders` (`customer_id`,`placed_at`);--> statement-breakpoint
CREATE INDEX `ix_orders_status` ON `orders` (`status`,`placed_at`);--> statement-breakpoint
CREATE INDEX `ix_products_category_available` ON `products` (`category_id`,`is_available`);--> statement-breakpoint
CREATE INDEX `ix_products_deleted` ON `products` (`deleted_at`);--> statement-breakpoint
CREATE INDEX `ix_refresh_tokens_family` ON `refresh_tokens` (`family_id`);--> statement-breakpoint
CREATE INDEX `ix_refresh_tokens_user` ON `refresh_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `ix_refresh_tokens_family_expires` ON `refresh_tokens` (`family_expires_at`);--> statement-breakpoint
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_cart_id_carts_id_fkey` FOREIGN KEY (`cart_id`) REFERENCES `carts`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_product_id_products_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `carts` ADD CONSTRAINT `carts_user_id_users_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_products_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_order_id_orders_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_changed_by_users_id_fkey` FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_users_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_handled_by_users_id_fkey` FOREIGN KEY (`handled_by`) REFERENCES `users`(`id`) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_created_by_users_id_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL;