import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  datetime,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  smallint,
  text,
  tinyint,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

/**
 * Mark's FoodHub schema. Mirrors the "Mark's FoodHub — Database Design"
 * doc (MySQL 8.0.16+, InnoDB, utf8mb4), plus two tables for refresh tokens.
 *
 * Money is DECIMAL(10,2) and comes back from mysql2 as a string ("99.00"):
 * do arithmetic in integer cents (see common/money.ts), never in floats.
 * All DATETIME columns hold UTC (the pool sets time_zone = '+00:00').
 */

export const ROLES = ['customer', 'employee', 'admin'] as const;
export type Role = (typeof ROLES)[number];
/**
 * Roles the database accepts: the app's roles plus delivery riders (Mark's FoodHub).
 * Columns keep the app's narrower TypeScript type until the rider endpoints exist.
 */
export const DB_ROLES = [...ROLES, 'rider'] as const;

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'ready_for_pickup',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
/** Statuses the database accepts: the pickup flow above plus delivery and cancellation. */
export const DB_ORDER_STATUSES = [
  ...ORDER_STATUSES,
  'rider_assigned',
  'picked_up',
  'on_the_way',
  'arriving_soon',
  'delivered',
  'cancelled',
] as const;
export const FULFILLMENT_METHODS = ['in_store', 'delivery'] as const;
export const PAYMENT_METHODS = [
  'cash_on_pickup',
  'cash_on_delivery',
  'gcash',
] as const;
const coord = (name: string) => decimal(name, { precision: 10, scale: 7 });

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
    role: mysqlEnum('role', DB_ROLES)
      .$type<Role>()
      .notNull()
      .default('customer'),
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
    /** Set when an admin deletes the category; past orders' products may still point at it. */
    deletedAt: datetime('deleted_at', { mode: 'date' }),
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
    prepMinutes: smallint('prep_minutes', { unsigned: true })
      .notNull()
      .default(15),
    ratingAvg: decimal('rating_avg', { precision: 2, scale: 1 })
      .notNull()
      .default('0.0'),
    ratingCount: int('rating_count', { unsigned: true }).notNull().default(0),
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
    status: mysqlEnum('status', DB_ORDER_STATUSES)
      .$type<OrderStatus>()
      .notNull()
      .default('pending'),
    pickupMethod: mysqlEnum('pickup_method', FULFILLMENT_METHODS)
      .notNull()
      .default('in_store'),
    paymentMethod: mysqlEnum('payment_method', PAYMENT_METHODS)
      .notNull()
      .default('cash_on_pickup'),
    contactName: varchar('contact_name', { length: 100 }).notNull(),
    contactPhone: varchar('contact_phone', { length: 20 }),
    notes: varchar({ length: 255 }),
    deliveryAddress: varchar('delivery_address', { length: 255 }),
    deliveryLat: coord('delivery_lat'),
    deliveryLng: coord('delivery_lng'),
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
    fromStatus: mysqlEnum(
      'from_status',
      DB_ORDER_STATUSES,
    ).$type<OrderStatus>(),
    toStatus: mysqlEnum('to_status', DB_ORDER_STATUSES)
      .$type<OrderStatus>()
      .notNull(),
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
    storeLat: coord('store_lat'),
    storeLng: coord('store_lng'),
    deliveryFee: money('delivery_fee').notNull().default('0.00'),
    deliveryRadiusKm: decimal('delivery_radius_km', { precision: 4, scale: 1 })
      .notNull()
      .default('5.0'),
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

// ---- Delivery (Mark's FoodHub redesign) ----

/** One row per rider account: vehicle and live availability. */
export const riderProfiles = mysqlTable('rider_profiles', {
  userId: ref('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  vehicle: varchar({ length: 60 }),
  plateNumber: varchar('plate_number', { length: 20 }),
  isOnline: boolean('is_online').notNull().default(false),
  lastSeenAt: datetime('last_seen_at', { mode: 'date' }),
  createdAt: createdAt('created_at'),
  updatedAt: updatedAt(),
});

export const ASSIGNMENT_STATUSES = [
  'offered',
  'accepted',
  'declined',
  'cancelled',
  'completed',
] as const;

/** A rider offered/assigned to an order, with the pickup and delivery times. */
export const deliveryAssignments = mysqlTable(
  'delivery_assignments',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    riderId: ref('rider_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    assignedBy: ref('assigned_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: mysqlEnum('status', ASSIGNMENT_STATUSES)
      .notNull()
      .default('offered'),
    offeredAt: createdAt('offered_at'),
    respondedAt: datetime('responded_at', { mode: 'date' }),
    pickedUpAt: datetime('picked_up_at', { mode: 'date' }),
    deliveredAt: datetime('delivered_at', { mode: 'date' }),
    cancelledAt: datetime('cancelled_at', { mode: 'date' }),
  },
  (t) => [
    index('ix_assignments_order').on(t.orderId, t.status),
    index('ix_assignments_rider').on(t.riderId, t.status),
  ],
);

/** GPS points a rider sends during an active delivery. */
export const riderLocations = mysqlTable(
  'rider_locations',
  {
    id: id(),
    riderId: ref('rider_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orderId: ref('order_id').references(() => orders.id, {
      onDelete: 'cascade',
    }),
    lat: coord('lat').notNull(),
    lng: coord('lng').notNull(),
    headingDeg: smallint('heading_deg', { unsigned: true }),
    speedKph: decimal('speed_kph', { precision: 5, scale: 1 }),
    accuracyM: decimal('accuracy_m', { precision: 6, scale: 1 }),
    recordedAt: datetime('recorded_at', { mode: 'date', fsp: 3 })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (t) => [
    index('ix_rider_locations_order').on(t.orderId, t.recordedAt),
    index('ix_rider_locations_rider').on(t.riderId, t.recordedAt),
    check('ck_rider_locations_lat', sql`${t.lat} BETWEEN -90 AND 90`),
    check('ck_rider_locations_lng', sql`${t.lng} BETWEEN -180 AND 180`),
    check('ck_rider_locations_heading', sql`${t.headingDeg} < 360`),
  ],
);

export const notifications = mysqlTable(
  'notifications',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orderId: ref('order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    type: varchar({ length: 40 }).notNull(),
    title: varchar({ length: 120 }).notNull(),
    body: varchar({ length: 255 }),
    readAt: datetime('read_at', { mode: 'date' }),
    createdAt: createdAt('created_at'),
  },
  (t) => [index('ix_notifications_user').on(t.userId, t.readAt, t.createdAt)],
);

export const favorites = mysqlTable(
  'favorites',
  {
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: ref('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: createdAt('created_at'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.productId] }),
    index('ix_favorites_product').on(t.productId),
  ],
);

export const customerAddresses = mysqlTable(
  'customer_addresses',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: varchar({ length: 40 }).notNull().default('Home'),
    address: varchar({ length: 255 }).notNull(),
    lat: coord('lat'),
    lng: coord('lng'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: createdAt('created_at'),
    updatedAt: updatedAt(),
  },
  (t) => [index('ix_customer_addresses_user').on(t.userId, t.isDefault)],
);

export const PAYMENT_STATUSES = [
  'pending',
  'paid',
  'failed',
  'refunded',
] as const;

export const payments = mysqlTable(
  'payments',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    method: mysqlEnum('method', PAYMENT_METHODS).notNull(),
    amount: money('amount').notNull(),
    status: mysqlEnum('status', PAYMENT_STATUSES).notNull().default('pending'),
    referenceNo: varchar('reference_no', { length: 60 }),
    paidAt: datetime('paid_at', { mode: 'date' }),
    createdAt: createdAt('created_at'),
  },
  (t) => [
    index('ix_payments_order').on(t.orderId),
    check('ck_payments_amount', sql`${t.amount} >= 0`),
  ],
);

/** One rating per ordered item, feeding products.rating_avg / rating_count. */
export const productRatings = mysqlTable(
  'product_ratings',
  {
    id: id(),
    orderItemId: ref('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: ref('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    stars: tinyint({ unsigned: true }).notNull(),
    comment: varchar({ length: 255 }),
    createdAt: createdAt('created_at'),
  },
  (t) => [
    uniqueIndex('uq_product_ratings_item').on(t.orderItemId),
    index('ix_product_ratings_product').on(t.productId),
    check('ck_product_ratings_stars', sql`${t.stars} BETWEEN 1 AND 5`),
  ],
);
