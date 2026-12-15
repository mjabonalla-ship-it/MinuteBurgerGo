import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { moneyInput } from '../common/schemas.js';
import type { Database } from '../database/database.js';
import { storeSettings } from '../database/schema.js';

const DEFAULTS = {
  id: 1,
  storeName: "Mark's FoodHub",
  pickupAddress: "Mark's FoodHub · Main store",
  prepMinutes: 15,
  pickupFee: '0.00',
};

export const updateStoreSchema = z
  .strictObject({
    storeName: z.string().trim().min(1).max(80),
    pickupAddress: z.string().trim().min(1).max(200),
    prepMinutes: z.number().int().min(1).max(240),
    pickupFee: moneyInput,
  })
  .partial();
export type UpdateStoreBody = z.infer<typeof updateStoreSchema>;

/** The single store_settings row (id = 1), created with defaults the first time it's read. */
@Injectable()
export class StoreSettingsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async get() {
    const [row] = await this.db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 1));
    if (row) return row;
    await this.db.insert(storeSettings).ignore().values(DEFAULTS);
    const [created] = await this.db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 1));
    return created;
  }

  async update(changes: UpdateStoreBody) {
    await this.get();
    if (Object.keys(changes).length > 0) {
      await this.db
        .update(storeSettings)
        .set(changes)
        .where(eq(storeSettings.id, 1));
    }
    return this.get();
  }
}
