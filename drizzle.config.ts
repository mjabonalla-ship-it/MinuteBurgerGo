import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';
import { databaseEnvSchema, parseEnv } from './src/config/env.js';
import { connectionOptions } from './src/database/database.js';

// Same DB_* variables as the app (from .env): `npm run db:migrate` reaches the same database.
if (existsSync('.env')) process.loadEnvFile('.env');
const { ssl, ...credentials } = connectionOptions(
  parseEnv(databaseEnvSchema, process.env),
);

export default defineConfig({
  dialect: 'mysql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  dbCredentials: { ...credentials, ...(ssl ? { ssl } : {}) },
});
