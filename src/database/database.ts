import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { Logger } from '@nestjs/common';
import type { PoolConnection as CallbackConnection } from 'mysql2';
import mysql, { type Pool } from 'mysql2/promise';
import type { DatabaseEnv } from '../config/env.js';

/** The injected database. `$client` is the mysql2 pool (closed on app shutdown). */
export type Database = MySql2Database & { $client: Pool };

/** Where drizzle-kit writes migrations: <project>/drizzle, from src/ or dist/. */
export const MIGRATIONS_FOLDER = resolve(
  import.meta.dirname,
  '..',
  '..',
  'drizzle',
);

/**
 * mysql2 connection settings from the DB_* variables. With DB_SSL on, the
 * server certificate is verified against DB_SSL_CA (a file path or PEM text).
 */
export function connectionOptions(env: DatabaseEnv) {
  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL
      ? { ca: readCa(env.DB_SSL_CA!), rejectUnauthorized: true }
      : undefined,
  };
}

function readCa(value: string): string {
  return value.trim().startsWith('-----BEGIN')
    ? value.replace(/\\n/g, '\n')
    : readFileSync(resolve(value), 'utf8');
}

/**
 * One pool for the app. Sessions run in UTC so CURRENT_TIMESTAMP and the
 * Dates mysql2 reads agree, and DECIMAL stays a string (no float rounding).
 */
export async function createDatabase(options: {
  env: DatabaseEnv;
  migrate: boolean;
}): Promise<Database> {
  const pool = mysql.createPool({
    ...connectionOptions(options.env),
    connectionLimit: options.env.DATABASE_POOL_SIZE,
    timezone: 'Z',
    decimalNumbers: false,
    supportBigNumbers: true,
    dateStrings: false,
  });
  // The event hands over the core (callback-style) connection, whatever the
  // promise typings say. The SET is queued before any query that uses it.
  pool.on('connection', (connection) => {
    (connection as unknown as CallbackConnection).query(
      "SET time_zone = '+00:00'",
      (error) => {
        if (error)
          new Logger('Database').error(
            `Could not set the session time zone: ${error.message}`,
          );
      },
    );
  });
  const db = drizzle({ client: pool });
  if (options.migrate) {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }
  return db;
}

/** mysql2 errors are wrapped by Drizzle: walk the causes for the MySQL error code. */
export function mysqlErrorCode(error: unknown): string | undefined {
  for (
    let e = error as { code?: unknown; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (typeof e.code === 'string' && e.code.startsWith('ER_')) return e.code;
  }
  return undefined;
}

export const isUniqueViolation = (error: unknown) =>
  mysqlErrorCode(error) === 'ER_DUP_ENTRY';

/** A foreign key points at a row that doesn't exist. */
export const isMissingReference = (error: unknown) =>
  mysqlErrorCode(error) === 'ER_NO_REFERENCED_ROW_2';

/** affectedRows of an UPDATE or DELETE (mysql2 counts matched rows: FOUND_ROWS is on by default). */
export function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  return (header as { affectedRows?: number }).affectedRows ?? 0;
}
