import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  aliasedTable,
  and,
  asc,
  count,
  desc,
  eq,
  isNull,
  lt,
  sql,
} from 'drizzle-orm';
import { conflict } from '../common/errors.js';
import { formatCents, toCents } from '../common/money.js';
import { toPage } from '../common/schemas.js';
import { affectedRows, type Database } from '../database/database.js';
import {
  cartItems,
  carts,
  orderItems,
  orders,
  orderStatusHistory,
  products,
  storeSettings,
  users,
  type OrderStatus,
} from '../database/schema.js';

const handlers = aliasedTable(users, 'handler');

const summaryColumns = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  status: orders.status,
  customerId: orders.customerId,
  contactName: orders.contactName,
  contactPhone: orders.contactPhone,
  notes: orders.notes,
  pickupMethod: orders.pickupMethod,
  paymentMethod: orders.paymentMethod,
  subtotal: orders.subtotal,
  pickupFee: orders.pickupFee,
  total: orders.total,
  itemCount:
    sql<number>`(SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = ${orders.id})`.mapWith(
      Number,
    ),
  handledBy: orders.handledBy,
  handledByName: handlers.fullName,
  placedAt: orders.placedAt,
  updatedAt: orders.updatedAt,
};

export interface OrderScope {
  /** Only this customer's orders; undefined for staff, who see every order. */
  customerId?: number;
}

@Injectable()
export class OrdersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Checkout, as one transaction: lock the customer's cart, copy every line
   * with today's name and price into order_items, write the first status
   * row and empty the cart. The cart lock makes a double tap on Place Order
   * wait for the first, which then finds an empty cart.
   */
  async placeFromCart(
    customer: { id: number; fullName: string; phone: string | null },
    notes: string | null,
  ) {
    return this.db.transaction(async (tx) => {
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.userId, customer.id))
        .for('update');
      const lines = cart
        ? await tx
            .select({
              productId: products.id,
              name: products.name,
              price: products.price,
              quantity: cartItems.quantity,
              available:
                sql<boolean>`(${products.isAvailable} AND ${products.deletedAt} IS NULL)`.mapWith(
                  Boolean,
                ),
            })
            .from(cartItems)
            .innerJoin(products, eq(products.id, cartItems.productId))
            .where(eq(cartItems.cartId, cart.id))
            .orderBy(asc(cartItems.addedAt), asc(cartItems.id))
        : [];

      if (lines.length === 0)
        throw conflict('CART_EMPTY', 'Your cart is empty');
      const unavailable = lines
        .filter((l) => !l.available)
        .map((l) => l.productId);
      if (unavailable.length > 0) {
        throw conflict(
          'ITEMS_UNAVAILABLE',
          'Some items in your cart are no longer available. Remove them to continue.',
          { productIds: unavailable },
        );
      }

      const [settings] = await tx
        .select({ pickupFee: storeSettings.pickupFee })
        .from(storeSettings)
        .where(eq(storeSettings.id, 1));
      const subtotal = lines.reduce(
        (sum, l) => sum + toCents(l.price) * l.quantity,
        0,
      );
      const fee = toCents(settings?.pickupFee ?? '0.00');

      const [{ id }] = await tx
        .insert(orders)
        .values({
          customerId: customer.id,
          contactName: customer.fullName,
          contactPhone: customer.phone,
          notes,
          subtotal: formatCents(subtotal),
          pickupFee: formatCents(fee),
          total: formatCents(subtotal + fee),
        })
        .$returningId();
      await tx
        .update(orders)
        .set({ orderNumber: `MB-${id}` })
        .where(eq(orders.id, id));
      await tx.insert(orderItems).values(
        lines.map((l) => ({
          orderId: id,
          productId: l.productId,
          productName: l.name,
          unitPrice: l.price,
          quantity: l.quantity,
        })),
      );
      await tx.insert(orderStatusHistory).values({
        orderId: id,
        fromStatus: null,
        toStatus: 'pending',
        changedBy: customer.id,
      });
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      return id;
    });
  }

  async list(
    scope: OrderScope,
    filter: { status?: OrderStatus; limit: number; cursor?: number },
  ) {
    const rows = await this.db
      .select(summaryColumns)
      .from(orders)
      .leftJoin(handlers, eq(handlers.id, orders.handledBy))
      .where(
        and(
          scope.customerId
            ? eq(orders.customerId, scope.customerId)
            : undefined,
          filter.status ? eq(orders.status, filter.status) : undefined,
          filter.cursor ? lt(orders.id, filter.cursor) : undefined,
        ),
      )
      .orderBy(desc(orders.id))
      .limit(filter.limit + 1);
    return toPage(rows, filter.limit);
  }

  /** The order with its items and status trail, or null (also when it isn't the customer's). */
  async find(id: number, scope: OrderScope) {
    const [order] = await this.db
      .select(summaryColumns)
      .from(orders)
      .leftJoin(handlers, eq(handlers.id, orders.handledBy))
      .where(
        and(
          eq(orders.id, id),
          scope.customerId
            ? eq(orders.customerId, scope.customerId)
            : undefined,
        ),
      )
      .limit(1);
    if (!order) return null;
    const [items, history] = await Promise.all([
      this.db
        .select({
          productId: orderItems.productId,
          productName: orderItems.productName,
          unitPrice: orderItems.unitPrice,
          quantity: orderItems.quantity,
          lineTotal: orderItems.lineTotal,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, id))
        .orderBy(asc(orderItems.id)),
      this.db
        .select({
          fromStatus: orderStatusHistory.fromStatus,
          toStatus: orderStatusHistory.toStatus,
          changedAt: orderStatusHistory.changedAt,
          changedBy: orderStatusHistory.changedBy,
          note: orderStatusHistory.note,
        })
        .from(orderStatusHistory)
        .where(eq(orderStatusHistory.orderId, id))
        .orderBy(asc(orderStatusHistory.changedAt), asc(orderStatusHistory.id)),
    ]);
    return { ...order, items, history };
  }

  async currentStatus(id: number): Promise<OrderStatus | null> {
    const [row] = await this.db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, id));
    return row?.status ?? null;
  }

  /**
   * Moves the order from `from` to `to` and records it, in one transaction.
   * False when the order is no longer at `from` (someone else moved it).
   */
  async changeStatus(
    id: number,
    from: OrderStatus,
    to: OrderStatus,
    staffId: number,
    note: string | null,
  ) {
    return this.db.transaction(async (tx) => {
      const result = await tx
        .update(orders)
        .set({ status: to, handledBy: staffId })
        .where(and(eq(orders.id, id), eq(orders.status, from)));
      if (affectedRows(result) === 0) return false;
      await tx.insert(orderStatusHistory).values({
        orderId: id,
        fromStatus: from,
        toStatus: to,
        changedBy: staffId,
        note,
      });
      return true;
    });
  }

  async countByStatus(): Promise<Record<OrderStatus, number>> {
    const rows = await this.db
      .select({ status: orders.status, total: count() })
      .from(orders)
      .groupBy(orders.status);
    const counts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      ready_for_pickup: 0,
    };
    for (const row of rows) counts[row.status] = row.total;
    return counts;
  }

  async productCounts() {
    const [row] = await this.db
      .select({
        totalProducts: count(),
        unavailableItems:
          sql<number>`COALESCE(SUM(${products.isAvailable} = 0), 0)`.mapWith(
            Number,
          ),
      })
      .from(products)
      .where(isNull(products.deletedAt));
    return row;
  }
}
