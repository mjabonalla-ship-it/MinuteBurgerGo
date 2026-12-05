import { z } from 'zod';

/**
 * Every setting the app reads, validated once at startup: a missing or bad
 * value stops the app instead of failing at the first request.
 */
/** `900s`, `15m`, `7d`, ... (ms, s, m, h, d, w), as @nestjs/authentication reads them. */
const duration = z
  .string()
  .regex(/^\d+(ms|s|m|h|d|w)$/, 'Must be a duration like 900s, 15m or 7d');

/** The database connection, from DB_* variables. Used by the app, the seed script and drizzle-kit. */
export const databaseEnvSchema = z
  .object({
    DB_HOST: z.string().min(1),
    DB_PORT: z.coerce.number().int().positive().default(3306),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().default(''),
    DB_NAME: z.string().min(1),
    /** TLS to the server, verified against DB_SSL_CA. On by default: managed MySQL (Aiven) requires it. */
    DB_SSL: z.stringbool().default(true),
    /** The server's CA certificate: a path to the file (Aiven's ca.pem) or the PEM text itself. */
    DB_SSL_CA: z.string().optional(),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  })
  .refine((env) => !env.DB_SSL || !!env.DB_SSL_CA, {
    path: ['DB_SSL_CA'],
    message:
      'Set DB_SSL_CA to the CA certificate (or DB_SSL=false for a local server)',
  });
export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Run pending migrations on startup. Turn off when a release step runs them. */
  MIGRATE_ON_START: z.stringbool().default(true),
  /** HS256 signing key for access tokens: at least 32 bytes (openssl rand -base64 32). */
  JWT_ACCESS_TOKEN_SECRET: z
    .string()
    .refine(
      (s) => Buffer.byteLength(s) >= 32,
      'JWT_ACCESS_TOKEN_SECRET needs at least 32 bytes',
    ),
  ACCESS_TOKEN_EXPIRES_IN: duration.default('15m'),
  /** Refresh tokens are random and stored hashed in MySQL, so they need no signing secret. */
  REFRESH_TOKEN_EXPIRES_IN: duration.default('7d'),
  /** Comma-separated browser origins allowed by CORS. Empty: CORS off (the mobile app doesn't need it). */
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((s) =>
      s
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema> & DatabaseEnv;

export function validateEnv(raw: Record<string, unknown>): Env {
  return parseEnv(envSchema.and(databaseEnvSchema), raw);
}

export function parseEnv<T extends z.ZodType>(
  schema: T,
  raw: Record<string, unknown>,
): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
