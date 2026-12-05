import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { Database } from './database/database.js';

@Injectable()
export class AppService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Up when the database answers. */
  async health() {
    try {
      await this.db.execute(sql`SELECT 1`);
      return { status: 'ok' as const };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'unreachable',
      });
    }
  }
}
