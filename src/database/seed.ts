/**
 * Seeds the menu, the store settings and the first admin account. Safe to
 * run more than once: existing rows (by unique name or email) are kept.
 *
 *   SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... npm run db:seed
 */
import { PasswordHasher } from '@nestjs/authentication';
import { eq, inArray } from 'drizzle-orm';
import { databaseEnvSchema, parseEnv } from '../config/env.js';
import { createDatabase } from './database.js';
import { categories, products, storeSettings, users } from './schema.js';

const MENU: {
  category: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  isAvailable?: boolean;
}[] = [
  {
    category: 'Burgers',
    name: 'Buy 1 Take 1 Pork Sisig Burger',
    description: 'The spicy, sizzly, and crispy Buy1Take1 Pork Sisig Burger',
    price: '146.00',
    imageUrl: '/images/pork-sisig-burger.png',
  },
  {
    category: 'Sandwiches',
    name: 'Buy 1 Take 1 Beef Hungarian',
    description:
      "The juicy, smoky, and mildly spicy Buy1Take1 Beef Hungarian Sandwich with Mayo and Catsup Sauce and your favorite choice of Leslie's Chips",
    price: '161.00',
    imageUrl: '/images/beef-hungarian.png',
  },
  {
    category: 'Drinks',
    name: 'Hot Choco Mallows (With Cinnamon)',
    description:
      'Sip the season with cinnamon, sweet Mallows and Warm hugs in every cup',
    price: '35.00',
    imageUrl: '/images/hot-choco-mallows.png',
  },
];
const CATEGORIES = ['Burgers', 'Sandwiches', 'Drinks'];

async function seed() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword || adminPassword.length < 8) {
    throw new Error(
      'Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (8+ characters)',
    );
  }

  const db = await createDatabase({
    env: parseEnv(databaseEnvSchema, {
      ...process.env,
      DATABASE_POOL_SIZE: '2',
    }),
    migrate: true,
  });
  try {
    await db.insert(storeSettings).ignore().values({
      id: 1,
      storeName: "Mark's FoodHub",
      pickupAddress: "Mark's FoodHub · Main store",
      prepMinutes: 15,
      pickupFee: '0.00',
    });

    await db
      .insert(categories)
      .ignore()
      .values(CATEGORIES.map((name, i) => ({ name, sortOrder: i + 1 })));
    const categoryIds = new Map(
      (
        await db
          .select()
          .from(categories)
          .where(inArray(categories.name, CATEGORIES))
      ).map((c) => [c.name, c.id]),
    );

    await db
      .insert(users)
      .ignore()
      .values({
        role: 'admin',
        fullName: process.env.SEED_ADMIN_NAME ?? 'Store Admin',
        email: adminEmail,
        passwordHash: await new PasswordHasher().hash(adminPassword),
      });
    const [admin] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail));

    const existing = new Set(
      (await db.select({ name: products.name }).from(products)).map(
        (p) => p.name,
      ),
    );
    const missing = MENU.filter((m) => !existing.has(m.name));
    if (missing.length > 0) {
      await db.insert(products).values(
        missing.map((m) => ({
          categoryId: categoryIds.get(m.category)!,
          name: m.name,
          description: m.description,
          imageUrl: m.imageUrl,
          price: m.price,
          isAvailable: m.isAvailable ?? true,
          createdBy: admin.id,
        })),
      );
    }
    console.log(
      `Seeded: ${CATEGORIES.length} categories, ${missing.length} new products, admin ${adminEmail}`,
    );
  } finally {
    await db.$client.end();
  }
}

await seed();
