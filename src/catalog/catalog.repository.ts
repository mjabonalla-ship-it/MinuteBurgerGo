import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  eq,
  isNotNull,
  isNull,
  like,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  affectedRows,
  isMissingReference,
  isUniqueViolation,
  type Database,
} from '../database/database.js';
import { categories, products } from '../database/schema.js';

export interface ProductFilter {
  categoryId?: number;
  available?: boolean;
  search?: string;
}

export interface ProductInput {
  categoryId: number;
  name: string;
  description?: string | null;
  price: string;
  imageUrl?: string | null;
  isAvailable?: boolean;
}

const categoryColumns = {
  id: categories.id,
  name: categories.name,
  sortOrder: categories.sortOrder,
};

const productColumns = {
  id: products.id,
  categoryId: products.categoryId,
  category: categories.name,
  name: products.name,
  description: products.description,
  price: products.price,
  imageUrl: products.imageUrl,
  isAvailable: products.isAvailable,
  updatedAt: products.updatedAt,
};
export type ProductView = {
  id: number;
  categoryId: number;
  category: string;
  name: string;
  description: string | null;
  price: string;
  imageUrl: string | null;
  isAvailable: boolean;
  updatedAt: Date;
};

/** LIKE wildcards in user input are matched literally. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export class UnknownCategoryError extends Error {}

@Injectable()
export class CatalogRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Deleted categories are never listed. */
  listCategories() {
    return this.db
      .select(categoryColumns)
      .from(categories)
      .where(isNull(categories.deletedAt))
      .orderBy(asc(categories.sortOrder), asc(categories.name));
  }

  /** Re-creating a deleted category's name brings that category back. */
  async createCategory(name: string, sortOrder: number) {
    try {
      const [{ id }] = await this.db
        .insert(categories)
        .values({ name, sortOrder })
        .$returningId();
      return { id, name, sortOrder };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const [old] = await this.db
        .select(categoryColumns)
        .from(categories)
        .where(and(eq(categories.name, name), isNotNull(categories.deletedAt)));
      if (!old) throw new ConflictException('Category already exists');
      await this.db
        .update(categories)
        .set({ name, sortOrder, deletedAt: null })
        .where(eq(categories.id, old.id));
      return { id: old.id, name, sortOrder };
    }
  }

  /** Null when the category doesn't exist or was deleted. */
  async updateCategory(
    id: number,
    changes: { name?: string; sortOrder?: number },
  ) {
    try {
      const result = await this.db
        .update(categories)
        .set(changes)
        .where(and(eq(categories.id, id), isNull(categories.deletedAt)));
      if (affectedRows(result) === 0) return null;
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException('Category already exists');
      throw error;
    }
    const [category] = await this.db
      .select(categoryColumns)
      .from(categories)
      .where(eq(categories.id, id));
    return category;
  }

  /**
   * Soft delete, only when no product on the menu uses the category: deleted
   * products from past orders still point at it, so the row stays.
   */
  async deleteCategory(
    id: number,
  ): Promise<'deleted' | 'missing' | { products: number }> {
    return this.db.transaction(async (tx) => {
      const [category] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
        .for('update');
      if (!category) return 'missing';
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(products)
        .where(and(eq(products.categoryId, id), isNull(products.deletedAt)));
      if (Number(count) > 0) return { products: Number(count) };
      await tx
        .update(categories)
        .set({ deletedAt: sql`CURRENT_TIMESTAMP` })
        .where(eq(categories.id, id));
      return 'deleted';
    });
  }

  /** Products can only be put in a category that is on the menu. */
  private async assertCategory(id: number | undefined) {
    if (id === undefined) return;
    const [found] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, id), isNull(categories.deletedAt)));
    if (!found) throw new UnknownCategoryError();
  }

  /** Deleted products are never listed; unavailable ones are, so the app can grey them out. */
  listProducts(filter: ProductFilter): Promise<ProductView[]> {
    const conditions: (SQL | undefined)[] = [
      isNull(products.deletedAt),
      filter.categoryId
        ? eq(products.categoryId, filter.categoryId)
        : undefined,
      filter.available === undefined
        ? undefined
        : eq(products.isAvailable, filter.available),
      filter.search
        ? like(products.name, `%${escapeLike(filter.search)}%`)
        : undefined,
    ];
    return this.db
      .select(productColumns)
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(and(...conditions))
      .orderBy(asc(categories.sortOrder), asc(products.name));
  }

  async findProduct(id: number): Promise<ProductView | null> {
    const [row] = await this.db
      .select(productColumns)
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async createProduct(input: ProductInput, createdBy: number) {
    await this.assertCategory(input.categoryId);
    try {
      const [{ id }] = await this.db
        .insert(products)
        .values({ ...input, createdBy })
        .$returningId();
      return (await this.findProduct(id))!;
    } catch (error) {
      if (isMissingReference(error)) throw new UnknownCategoryError();
      throw error;
    }
  }

  /** Null when the product doesn't exist or was deleted. */
  async updateProduct(id: number, changes: Partial<ProductInput>) {
    await this.assertCategory(changes.categoryId);
    if (Object.keys(changes).length > 0) {
      try {
        const result = await this.db
          .update(products)
          .set(changes)
          .where(and(eq(products.id, id), isNull(products.deletedAt)));
        if (affectedRows(result) === 0) return null;
      } catch (error) {
        if (isMissingReference(error)) throw new UnknownCategoryError();
        throw error;
      }
    }
    return this.findProduct(id);
  }

  /**
   * Soft delete: past orders keep pointing at the product. It also leaves
   * every cart, so nobody can check it out later.
   */
  async softDeleteProduct(id: number): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const result = await tx
        .update(products)
        .set({ deletedAt: sql`CURRENT_TIMESTAMP`, isAvailable: false })
        .where(and(eq(products.id, id), isNull(products.deletedAt)));
      if (affectedRows(result) === 0) return false;
      await tx.execute(sql`DELETE FROM cart_items WHERE product_id = ${id}`);
      return true;
    });
  }
}
