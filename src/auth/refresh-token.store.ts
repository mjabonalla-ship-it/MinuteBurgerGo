import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { affectedRows, type Database } from '../database/database.js';
import { refreshTokens, revokedTokenFamilies } from '../database/schema.js';

/**
 * Refresh tokens in MySQL, so sign-ins survive restarts and work across
 * instances. Ids are the SHA-256 of each token (the package never hands us
 * the token itself). Checked with authenticationStoreContract().
 */
@Injectable()
export class MySqlRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.id, id))
      .limit(1);
    if (!row) return undefined;
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.familyExpiresAt,
      ...(row.usedAt ? { usedAt: row.usedAt } : {}),
      ...(row.claims ? { claims: row.claims } : {}),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    // Keep the table bounded: families past their absolute lifetime are dead.
    await this.db
      .delete(refreshTokens)
      .where(lt(refreshTokens.familyExpiresAt, record.createdAt));
    await this.db.insert(refreshTokens).values({
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      claims: record.claims ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
    });
  }

  /** One conditional write: of concurrent calls, exactly one wins. */
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const result = await this.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt)));
    return affectedRows(result) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    // A row per revoked family, so tokens saved later in the family are revoked too.
    await this.db
      .insert(revokedTokenFamilies)
      .values({ familyId })
      .onDuplicateKeyUpdate({ set: { familyId: sql`family_id` } });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ familyId: revokedTokenFamilies.familyId })
      .from(revokedTokenFamilies)
      .where(eq(revokedTokenFamilies.familyId, familyId))
      .limit(1);
    return !!row;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.db.execute(sql`
      INSERT IGNORE INTO ${revokedTokenFamilies} (family_id)
      SELECT DISTINCT family_id FROM ${refreshTokens} WHERE user_id = ${userId}`);
  }
}
