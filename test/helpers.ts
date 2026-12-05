import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import mysql from 'mysql2/promise';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/configure-app.js';
import type { Database } from '../src/database/database.js';
import { categories, products, users } from '../src/database/schema.js';

/**
 * A MySQL server for tests (the user needs CREATE/DROP DATABASE). Each test
 * file gets its own database, so files can run in parallel.
 */
const SERVER_URL =
  process.env.TEST_DATABASE_URL ?? 'mysql://root@localhost:3306';

export interface TestApp {
  app: INestApplication<App>;
  db: Database;
  http: () => ReturnType<typeof request>;
  /** Creates a user and returns a bearer header for it. */
  userWithToken(
    role: 'customer' | 'employee' | 'admin',
    overrides?: Partial<typeof users.$inferInsert>,
  ): Promise<{
    id: number;
    email: string;
    auth: { Authorization: string };
  }>;
  seedMenu(): Promise<{
    categoryId: number;
    burgerId: number;
    colaId: number;
    chickenId: number;
  }>;
  close(): Promise<void>;
}

export async function createTestApp(): Promise<TestApp> {
  const dbName = `mb_test_${randomBytes(6).toString('hex')}`;
  const admin = await mysql.createConnection(SERVER_URL);
  await admin.query(
    `CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
  );

  const server = new URL(SERVER_URL);
  Object.assign(process.env, {
    DB_HOST: server.hostname,
    DB_PORT: server.port || '3306',
    DB_USER: decodeURIComponent(server.username),
    DB_PASSWORD: decodeURIComponent(server.password),
    DB_NAME: dbName,
    DB_SSL: 'false',
  });
  process.env.JWT_ACCESS_TOKEN_SECRET ??= randomBytes(32).toString('base64');
  process.env.MIGRATE_ON_START = 'true';
  // Read when AppModule is evaluated, so import it after the env is set.
  const { AppModule } = await import('../src/app.module.js');

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = configureApp(
    moduleRef.createNestApplication<INestApplication<App>>(),
  );
  await app.init();

  const db = app.get<Database>(getDrizzleToken());
  const hasher = app.get(PasswordHasher);
  const http = () => request(app.getHttpServer());
  let n = 0;

  return {
    app,
    db,
    http,
    async userWithToken(role, overrides = {}) {
      const email = `${role}${++n}@test.ph`;
      const password = 'correct-horse-battery';
      await db.insert(users).values({
        role,
        fullName: `${role} ${n}`,
        email,
        passwordHash: await hasher.hash(password),
        ...overrides,
      });
      const res = await http()
        .post('/api/v1/auth/token')
        .send({ email, password })
        .expect(200);
      return {
        id: res.body.user.id,
        email,
        auth: { Authorization: `Bearer ${res.body.tokens.accessToken}` },
      };
    },
    async seedMenu() {
      const [{ id: categoryId }] = await db
        .insert(categories)
        .values({ name: 'Beef', sortOrder: 1 })
        .$returningId();
      const [{ id: drinksId }] = await db
        .insert(categories)
        .values({ name: 'Drinks', sortOrder: 2 })
        .$returningId();
      const [{ id: burgerId }] = await db
        .insert(products)
        .values({ categoryId, name: 'Classic Beef Burger', price: '99.00' })
        .$returningId();
      const [{ id: colaId }] = await db
        .insert(products)
        .values({ categoryId: drinksId, name: 'Iced Cola', price: '49.00' })
        .$returningId();
      const [{ id: chickenId }] = await db
        .insert(products)
        .values({
          categoryId,
          name: 'Crispy Chicken Burger',
          price: '129.00',
          isAvailable: false,
        })
        .$returningId();
      return { categoryId, burgerId, colaId, chickenId };
    },
    async close() {
      await app.close();
      await admin.query(`DROP DATABASE \`${dbName}\``);
      await admin.end();
    },
  };
}
