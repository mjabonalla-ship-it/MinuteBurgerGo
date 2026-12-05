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
  isAvailable?: boolean;
}[] = [
  {
    category: 'Beef',
    name: 'Classic Beef Burger',
    description:
      'A juicy flame-grilled beef patty with crisp lettuce and tomato.',
    price: '99.00',
  },
  {
    category: 'Beef',
    name: 'Double Cheese Beef',
    description: 'Two beef patties stacked with melted cheese.',
    price: '149.00',
  },
  {
    category: 'Chicken',
    name: 'Crispy Chicken Burger',
    description: 'Golden fried chicken fillet with creamy mayo.',
    price: '129.00',
    isAvailable: false,
  },
  {
    category: 'Cheese',
    name: 'Cheese Melt Burger',
    description: 'Beef patty smothered in melted cheddar.',
    price: '119.00',
  },
  {
    category: 'Combos',
    name: 'Burger Meal Combo',
    description: 'Classic burger, fries and a cold drink.',
    price: '179.00',
  },
  {
    category: 'Drinks',
    name: 'Iced Cola',
    description: 'Ice-cold cola, served with ice.',
    price: '49.00',
  },
];
const CATEGORIES = ['Beef', 'Chicken', 'Cheese', 'Combos', 'Drinks'];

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
      storeName: 'Minute Burger',
      pickupAddress: 'Minute Burger · Main store',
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
