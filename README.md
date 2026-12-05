# Minute Burger Go — API

Backend for the Minute Burger Go ordering app: customers order ahead and pay
cash at pickup, employees run the order queue, admins manage the menu and the
store. NestJS 12 (ESM), MySQL 8 through Drizzle, bearer tokens from
`@nestjs/authentication`, role checks with `@nestjs/authorization`.

The schema follows the "Minute Burger Go — Database Design" doc, plus two
tables for refresh tokens (`refresh_tokens`, `revoked_token_families`).

## Setup

Needs Node.js 22+ and MySQL 8.0.16 or later (CHECK constraints are enforced from 8.0.16).

```bash
npm install
cp .env.example .env          # then fill in the DB_* values and JWT_ACCESS_TOKEN_SECRET
```

On Aiven, the database (`defaultdb`) already exists. Download the service's
**CA certificate** from its Overview page and save it as `ca.pem` in the
project folder (a CA certificate is public, so it may be committed); `DB_SSL_CA` points at it, and the connection is
refused if the server's certificate doesn't match. For a local MySQL instead,
create the database and set `DB_SSL=false`:

```sql
CREATE DATABASE minute_burger_go CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Then:

```bash
npm run build
npm run db:seed               # menu, store settings, first admin (SEED_ADMIN_* in .env)
npm run start:dev             # http://localhost:3000
```

Migrations in `drizzle/` run on startup (`MIGRATE_ON_START=true`). To run them
as a release step instead, set it to `false` and run `npm run db:migrate`.
After changing `src/database/schema.ts`, run `npm run db:generate -- --name=<change>`
and commit the new folder in `drizzle/` after reading its SQL.

## Tests

```bash
npm test                      # unit tests: money, order status rules, cart totals, health
npm run test:e2e              # every route against a real MySQL
```

The e2e suite creates and drops a throwaway database per test file, so it
needs a MySQL user that may `CREATE DATABASE`. It uses `mysql://root@localhost:3306`
unless you set `TEST_DATABASE_URL` (no database name in it), e.g.
`TEST_DATABASE_URL=mysql://root:secret@localhost:3306 npm run test:e2e`.
It also runs `@nestjs/authentication`'s own contract suite on the MySQL
refresh-token store, concurrency cases included.

## API

Everything is under `/api/v1` except `GET /health`. Send `Authorization: Bearer <accessToken>`.
Money is a string with two decimals (`"99.00"`), never a float.
Errors are `{ statusCode, error, message }`; business conflicts (409) add a
stable `code` the app can branch on, and sometimes `details`.

| Method and path | Who | Screen | Notes |
| --- | --- | --- | --- |
| `POST /auth/register` | anyone | Register | Creates a customer. 201 `{ user, tokens }`. 409 if the email is taken. |
| `POST /auth/token` | anyone | Login | 200 `{ user, tokens }`; route on `user.role`. 401 for any wrong email or password. |
| `POST /auth/token/refresh` | anyone | (background) | `{ refreshToken }` → a new pair. Each refresh token works once. |
| `POST /auth/token/revoke` | anyone | Logout | 204. |
| `GET /me`, `PATCH /me` | signed in | Profile, Edit Profile | Name, email, phone, `avatarUrl` (http/https). |
| `PUT /me/password` | signed in | Change password | `{ currentPassword, newPassword }`. 204; signs out other devices. |
| `GET /categories` | anyone | Home chips | |
| `GET /products` | anyone | Home, Products | `?categoryId=&available=true&search=`. Unavailable items are listed with `isAvailable: false`. |
| `GET /products/:id` | anyone | Product | |
| `GET /store` | anyone | Checkout, Tracking | Store name, pickup address, prep minutes, pickup fee. |
| `GET /cart` | customer | Cart | Lines, `subtotal`, `pickupFee`, `total`, `hasUnavailableItems`. |
| `PUT /cart/items/:productId` | customer | Product, Cart | `{ quantity }` (1–99): adds or sets. 409 `PRODUCT_UNAVAILABLE`. |
| `DELETE /cart/items/:productId`, `DELETE /cart` | customer | Cart | 204. |
| `POST /orders` | customer | Checkout | `{ notes? }`. 201 with the order. 409 `CART_EMPTY` or `ITEMS_UNAVAILABLE` (`details.productIds`). |
| `GET /orders` | signed in | Order History, staff Orders | Customers get their own; staff get all. `?status=&limit=&cursor=`, newest first; `nextCursor` for the next page. |
| `GET /orders/:id` | signed in | Confirmation, Tracking, Order Detail | Items, status history, and `allowedNextStatuses` for the staff buttons. Another customer's order is a 404. |
| `PATCH /orders/:id/status` | employee, admin | Order Detail | `{ status, note? }`. Employees move one step forward; admins may set any status. 409 `ORDER_STATUS_CHANGED` if someone else moved it first. |
| `GET /orders/summary` | employee, admin | Employee Home | Count per status. |
| `GET /dashboard` | admin | Dashboard | Total orders, per status, total products, unavailable items, latest 5 orders. |
| `POST /products`, `PATCH /products/:id`, `DELETE /products/:id` | admin | Add/Edit Product, Products | Delete is soft: past orders keep the item, carts drop it. |
| `POST /categories` | admin | | 409 on a duplicate name. |
| `PATCH /store` | admin | | Pickup fee, prep time, address. |
| `GET /staff`, `POST /staff`, `PATCH /staff/:id` | admin | | Employee accounts; `isActive: false` locks one out at once. |
| `GET /health` | anyone | | 200 when the database answers, 503 if not. |
| `GET /images/<file>` | anyone | menu photos | Files in `public/images`. A product's `imageUrl` is an https link or `/images/<file>`. |

### Order lifecycle

`pending` → `confirmed` → `preparing` → `ready_for_pickup`. Each change is one
transaction that updates `orders` only if the status is still the one read
(so two staff can't both advance it) and adds an `order_status_history` row.
Checkout locks the customer's cart row, copies names and prices into
`order_items`, and empties the cart, so a double tap on Place Order makes
one order.

## Security notes

- Passwords are hashed with scrypt (`PasswordHasher`). Sign-in checks a dummy
  hash for unknown emails, so timing doesn't reveal which emails are registered.
- Access tokens last `ACCESS_TOKEN_EXPIRES_IN` (15 minutes by default). Refresh tokens rotate and are stored as
  SHA-256 hashes in MySQL. Reusing one revokes its whole sign-in.
- The user and role are reloaded on every request: deactivating an employee
  or changing a role takes effect immediately.
- Every route needs a token unless it is marked public. A route with no role
  check is refused, never silently opened.
- Request bodies are validated with strict Zod schemas: unknown fields such
  as `role` or `shiftLabel` are a 400, not silently ignored.
- The whole API is limited to 120 requests a minute per IP. Sign-in and
  sign-up are limited to 10 a minute.
- `JWT_ACCESS_TOKEN_SECRET` must be at least 32 bytes (`openssl rand -base64 32`).
  Refresh tokens are random values stored hashed, so they need no secret.
  The app won't start without a valid configuration.
- The database connection uses TLS verified against `DB_SSL_CA`.
