import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import { affectedRows, type Database } from '../database/database.js';
import { cartItems, carts, products } from '../database/schema.js';

export interface CartLine {
  productId: number;
  name: string;
  imageUrl: string | null;
  unitPrice: string;
  quantity: number;
  /** False when the product was switched off (or deleted) after it was added. */
  isAvailable: boolean;
}

@Injectable()
export class CartRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  lines(userId: number): Promise<CartLine[]> {
    return this.db
      .select({
        productId: products.id,
        name: products.name,
        imageUrl: products.imageUrl,
        unitPrice: products.price,
        quantity: cartItems.quantity,
        isAvailable:
          sql<boolean>`(${products.isAvailable} AND ${products.deletedAt} IS NULL)`.mapWith(
            Boolean,
          ),
      })
      .from(carts)
      .innerJoin(cartItems, eq(cartItems.cartId, carts.id))
      .innerJoin(products, eq(products.id, cartItems.productId))
      .where(eq(carts.userId, userId))
      .orderBy(asc(cartItems.addedAt), asc(cartItems.id));
  }

  /** Sets a line's quantity, adding the line if it's new. One upsert, safe under double taps. */
  async setQuantity(userId: number, productId: number, quantity: number) {
    await this.db.transaction(async (tx) => {
      await tx.insert(carts).ignore().values({ userId });
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.userId, userId));
      await tx
        .insert(cartItems)
        .values({ cartId: cart.id, productId, quantity })
        .onDuplicateKeyUpdate({ set: { quantity } });
      await tx
        .update(carts)
        .set({ updatedAt: sql`CURRENT_TIMESTAMP` })
        .where(eq(carts.id, cart.id));
    });
  }

  async removeLine(userId: number, productId: number): Promise<boolean> {
    const result = await this.db.execute(sql`
      DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id
      WHERE c.user_id = ${userId} AND ci.product_id = ${productId}`);
    return affectedRows(result) > 0;
  }

  async clear(userId: number): Promise<void> {
    await this.db.execute(sql`
      DELETE ci FROM cart_items ci JOIN carts c ON c.id = ci.cart_id WHERE c.user_id = ${userId}`);
  }

  /** The product can go in a cart: it exists, isn't deleted, and is available. */
  async productState(
    productId: number,
  ): Promise<'ok' | 'missing' | 'unavailable'> {
    const [row] = await this.db
      .select({
        isAvailable: products.isAvailable,
        deletedAt: products.deletedAt,
      })
      .from(products)
      .where(and(eq(products.id, productId)))
      .limit(1);
    if (!row || row.deletedAt) return 'missing';
    return row.isAvailable ? 'ok' : 'unavailable';
  }
}
