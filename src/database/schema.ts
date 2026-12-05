import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  datetime,
  decimal,
  index,
  json,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  tinyint,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

/**
 * Minute Burger Go schema. Mirrors the "Minute Burger Go — Database Design"
 * doc (MySQL 8.0.16+, InnoDB, utf8mb4), plus two tables for refresh tokens.
 *
 * Money is DECIMAL(10,2) and comes back from mysql2 as a string ("99.00"):
 * do arithmetic in integer cents (see common/money.ts), never in floats.
 * All DATETIME columns hold UTC (the pool sets time_zone = '+00:00').
 */

export const ROLES = ['customer', 'employee', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'ready_for_pickup',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const id = () =>
  bigint({ mode: 'number', unsigned: true }).primaryKey().autoincrement();
const ref = (name: string) => bigint(name, { mode: 'number', unsigned: true });
const money = (name: string) => decimal(name, { precision: 10, scale: 2 });
const createdAt = (name: string) =>
  datetime(name, { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`);
const updatedAt = () =>
  datetime('updated_at', { mode: 'date' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`)
    .$onUpdate(() => sql`CURRENT_TIMESTAMP`);

export const users = mysqlTable(
  'users',
  {
    id: id(),
    role: mysqlEnum('role', ROLES).notNull().default('customer'),
    fullName: varchar('full_name', { length: 100 }).notNull(),
    email: varchar({ length: 120 }).notNull(),
    phone: varchar({ length: 20 }),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    avatarUrl: varchar('avatar_url', { length: 255 }),
    employeeCode: varchar('employee_code', { length: 20 }),
    shiftLabel: varchar('shift_label', { length: 60 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt('created_at'),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('uq_users_email').on(t.email),
    uniqueIndex('uq_users_employee_code').on(t.employeeCode),
  ],
);

export const categories = mysqlTable(
  'categories',
  {
    id: smallint({ unsigned: true }).primaryKey().autoincrement(),
    name: varchar({ length: 40 }).notNull(),
    sortOrder: tinyint('sort_order', { unsigned: true }).notNull().default(0),
  },
  (t) => [uniqueIndex('uq_categories_name').on(t.name)],
);

export const products = mysqlTable(
  'products',
  {
    id: id(),
    categoryId: smallint('category_id', { unsigned: true })
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    name: varchar({ length: 100 }).notNull(),
    description: text(),
    price: money('price').notNull(),
    imageUrl: varchar('image_url', { length: 255 }),
    isAvailable: boolean('is_available').notNull().default(true),
    createdBy: ref('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt('created_at'),
    updatedAt: updatedAt(),
    deletedAt: datetime('deleted_at', { mode: 'date' }),
  },
  (t) => [
    index('ix_products_category_available').on(t.categoryId, t.isAvailable),
    index('ix_products_deleted').on(t.deletedAt),
    check('ck_products_price', sql`${t.price} >= 0`),
  ],
);

export const carts = mysqlTable(
  'carts',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('uq_carts_user').on(t.userId)],
);

export const cartItems = mysqlTable(
  'cart_items',
  {
    id: id(),
    cartId: ref('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    productId: ref('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantity: smallint({ unsigned: true }).notNull().default(1),
    addedAt: createdAt('added_at'),
  },
  (t) => [
    uniqueIndex('uq_cart_items_cart_product').on(t.cartId, t.productId),
    check('ck_cart_items_qty', sql`${t.quantity} BETWEEN 1 AND 99`),
  ],
);

export const orders = mysqlTable(
  'orders',
  {
    id: id(),
    orderNumber: varchar('order_number', { length: 12 }),
    customerId: ref('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    handledBy: ref('handled_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: mysqlEnum('status', ORDER_STATUSES).notNull().default('pending'),
    pickupMethod: mysqlEnum('pickup_method', ['in_store'])
      .notNull()
      .default('in_store'),
    paymentMethod: mysqlEnum('payment_method', ['cash_on_pickup'])
      .notNull()
      .default('cash_on_pickup'),
    contactName: varchar('contact_name', { length: 100 }).notNull(),
    contactPhone: varchar('contact_phone', { length: 20 }),
    notes: varchar({ length: 255 }),
    subtotal: money('subtotal').notNull(),
    pickupFee: money('pickup_fee').notNull().default('0.00'),
    total: money('total').notNull(),
    placedAt: createdAt('placed_at'),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('uq_orders_number').on(t.orderNumber),
    index('ix_orders_customer').on(t.customerId, t.placedAt),
    index('ix_orders_status').on(t.status, t.placedAt),
    check('ck_orders_total', sql`${t.total} = ${t.subtotal} + ${t.pickupFee}`),
  ],
);

export const orderItems = mysqlTable(
  'order_items',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: ref('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productName: varchar('product_name', { length: 100 }).notNull(),
    unitPrice: money('unit_price').notNull(),
    quantity: smallint({ unsigned: true }).notNull(),
    lineTotal: money('line_total').generatedAlwaysAs(
      sql`unit_price * quantity`,
      { mode: 'stored' },
    ),
  },
  (t) => [
    index('ix_order_items_order').on(t.orderId),
    check('ck_order_items_qty', sql`${t.quantity} BETWEEN 1 AND 99`),
  ],
);

export const orderStatusHistory = mysqlTable(
  'order_status_history',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromStatus: mysqlEnum('from_status', ORDER_STATUSES),
    toStatus: mysqlEnum('to_status', ORDER_STATUSES).notNull(),
    changedBy: ref('changed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    changedAt: createdAt('changed_at'),
    note: varchar({ length: 255 }),
  },
  (t) => [index('ix_status_history_order').on(t.orderId, t.changedAt)],
);

export const storeSettings = mysqlTable(
  'store_settings',
  {
    id: tinyint({ unsigned: true }).primaryKey().default(1),
    storeName: varchar('store_name', { length: 80 }).notNull(),
    pickupAddress: varchar('pickup_address', { length: 200 }).notNull(),
    prepMinutes: smallint('prep_minutes', { unsigned: true })
      .notNull()
      .default(15),
    pickupFee: money('pickup_fee').notNull().default('0.00'),
    updatedAt: updatedAt(),
  },
  (t) => [check('ck_store_settings_single', sql`${t.id} = 1`)],
);

/**
 * Refresh tokens for @nestjs/authentication's TokenService. Only the SHA-256
 * of a token is stored (the id the package hands us), never the token.
 */
export const refreshTokens = mysqlTable(
  'refresh_tokens',
  {
    id: varchar({ length: 64 }).primaryKey(),
    familyId: varchar('family_id', { length: 64 }).notNull(),
    /** The package's user id (a string); no foreign key, so the store stays generic. */
    userId: varchar('user_id', { length: 64 }).notNull(),
    claims: json().$type<Record<string, unknown>>(),
    createdAt: datetime('created_at', { mode: 'date', fsp: 3 }).notNull(),
    expiresAt: datetime('expires_at', { mode: 'date', fsp: 3 }).notNull(),
    familyExpiresAt: datetime('family_expires_at', {
      mode: 'date',
      fsp: 3,
    }).notNull(),
    usedAt: datetime('used_at', { mode: 'date', fsp: 3 }),
  },
  (t) => [
    index('ix_refresh_tokens_family').on(t.familyId),
    index('ix_refresh_tokens_user').on(t.userId),
    index('ix_refresh_tokens_family_expires').on(t.familyExpiresAt),
  ],
);

export const revokedTokenFamilies = mysqlTable('revoked_token_families', {
  familyId: varchar('family_id', { length: 64 }).primaryKey(),
  revokedAt: datetime('revoked_at', { mode: 'date', fsp: 3 })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`),
});
