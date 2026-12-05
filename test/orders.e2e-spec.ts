import { createTestApp, type TestApp } from './helpers.js';

const API = '/api/v1';

describe('Menu, cart and orders (e2e)', () => {
  let t: TestApp;
  let menu: Awaited<ReturnType<TestApp['seedMenu']>>;
  beforeAll(async () => {
    t = await createTestApp();
    menu = await t.seedMenu();
  });
  afterAll(() => t?.close());

  describe('menu', () => {
    it('is public and shows unavailable items with their flag', async () => {
      const res = await t.http().get(`${API}/products`).expect(200);
      expect(res.body.map((p: { name: string }) => p.name)).toEqual(
        expect.arrayContaining([
          'Classic Beef Burger',
          'Iced Cola',
          'Crispy Chicken Burger',
        ]),
      );
      const chicken = res.body.find(
        (p: { id: number }) => p.id === menu.chickenId,
      );
      expect(chicken).toMatchObject({
        isAvailable: false,
        price: '129.00',
        category: 'Beef',
      });
    });

    it('filters by category, availability and search (LIKE wildcards match literally)', async () => {
      const beef = await t
        .http()
        .get(`${API}/products?categoryId=${menu.categoryId}&available=true`)
        .expect(200);
      expect(beef.body.map((p: { name: string }) => p.name)).toEqual([
        'Classic Beef Burger',
      ]);
      const search = await t
        .http()
        .get(`${API}/products?search=cola`)
        .expect(200);
      expect(search.body).toHaveLength(1);
      const wildcard = await t
        .http()
        .get(`${API}/products?search=%25`)
        .expect(200);
      expect(wildcard.body).toHaveLength(0);
    });

    it('answers 404 and 400 for bad product ids', async () => {
      await t.http().get(`${API}/products/999999`).expect(404);
      await t.http().get(`${API}/products/abc`).expect(400);
    });
  });

  describe('cart', () => {
    it('is for customers only', async () => {
      const employee = await t.userWithToken('employee');
      await t.http().get(`${API}/cart`).set(employee.auth).expect(403);
      await t.http().get(`${API}/cart`).expect(401);
    });

    it('adds, sets and removes lines with totals in pesos', async () => {
      const { auth } = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 1 })
        .expect(200);
      const res = await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 2 })
        .expect(200);
      expect(res.body).toMatchObject({
        subtotal: '198.00',
        total: '198.00',
        itemCount: 2,
      });
      expect(res.body.items).toHaveLength(1);
      await t
        .http()
        .delete(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .expect(204);
      await t
        .http()
        .delete(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .expect(404);
    });

    it('refuses unavailable items and bad quantities', async () => {
      const { auth } = await t.userWithToken('customer');
      const res = await t
        .http()
        .put(`${API}/cart/items/${menu.chickenId}`)
        .set(auth)
        .send({ quantity: 1 })
        .expect(409);
      expect(res.body.code).toBe('PRODUCT_UNAVAILABLE');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 0 })
        .expect(400);
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 100 })
        .expect(400);
      await t
        .http()
        .put(`${API}/cart/items/999999`)
        .set(auth)
        .send({ quantity: 1 })
        .expect(404);
    });
  });

  describe('checkout and the order lifecycle', () => {
    it('places an order from the cart, copies prices and empties the cart', async () => {
      const { auth, id } = await t.userWithToken('customer', {
        phone: '+63 912 345 6789',
      });
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 2 });
      await t
        .http()
        .put(`${API}/cart/items/${menu.colaId}`)
        .set(auth)
        .send({ quantity: 1 });

      const res = await t
        .http()
        .post(`${API}/orders`)
        .set(auth)
        .send({ notes: 'No onions' })
        .expect(201);
      expect(res.body).toMatchObject({
        orderNumber: `MB-${res.body.id}`,
        status: 'pending',
        customerId: id,
        contactPhone: '+63 912 345 6789',
        subtotal: '247.00',
        total: '247.00',
        itemCount: 3,
        notes: 'No onions',
      });
      expect(res.body.id).toBeGreaterThanOrEqual(1001);
      expect(res.body.items).toEqual([
        expect.objectContaining({
          productName: 'Classic Beef Burger',
          unitPrice: '99.00',
          quantity: 2,
          lineTotal: '198.00',
        }),
        expect.objectContaining({
          productName: 'Iced Cola',
          unitPrice: '49.00',
          quantity: 1,
          lineTotal: '49.00',
        }),
      ]);
      expect(res.body.history).toEqual([
        expect.objectContaining({ fromStatus: null, toStatus: 'pending' }),
      ]);

      const cart = await t.http().get(`${API}/cart`).set(auth).expect(200);
      expect(cart.body.items).toHaveLength(0);
      await t.http().post(`${API}/orders`).set(auth).send({}).expect(409);
    });

    it('refuses checkout while the cart holds an item that went unavailable', async () => {
      const admin = await t.userWithToken('admin');
      const { auth } = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.colaId}`)
        .set(auth)
        .send({ quantity: 1 })
        .expect(200);
      await t
        .http()
        .patch(`${API}/products/${menu.colaId}`)
        .set(admin.auth)
        .send({ isAvailable: false })
        .expect(200);

      const res = await t
        .http()
        .post(`${API}/orders`)
        .set(auth)
        .send({})
        .expect(409);
      expect(res.body).toMatchObject({
        code: 'ITEMS_UNAVAILABLE',
        details: { productIds: [menu.colaId] },
      });
      const cart = await t.http().get(`${API}/cart`).set(auth).expect(200);
      expect(cart.body).toMatchObject({
        hasUnavailableItems: true,
        total: '0.00',
      });

      await t
        .http()
        .patch(`${API}/products/${menu.colaId}`)
        .set(admin.auth)
        .send({ isAvailable: true })
        .expect(200);
    });

    it('places one order for two simultaneous taps on Place Order', async () => {
      const { auth } = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(auth)
        .send({ quantity: 1 });
      const [a, b] = await Promise.all([
        t.http().post(`${API}/orders`).set(auth).send({}),
        t.http().post(`${API}/orders`).set(auth).send({}),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    });

    it('lets staff step an order forward, one status at a time', async () => {
      const customer = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(customer.auth)
        .send({ quantity: 1 });
      const order = (
        await t
          .http()
          .post(`${API}/orders`)
          .set(customer.auth)
          .send({})
          .expect(201)
      ).body;
      const employee = await t.userWithToken('employee');

      await t
        .http()
        .patch(`${API}/orders/${order.id}/status`)
        .set(customer.auth)
        .send({ status: 'confirmed' })
        .expect(403);
      const skip = await t
        .http()
        .patch(`${API}/orders/${order.id}/status`)
        .set(employee.auth)
        .send({ status: 'preparing' });
      expect(skip.status).toBe(422);

      for (const status of ['confirmed', 'preparing', 'ready_for_pickup']) {
        const res = await t
          .http()
          .patch(`${API}/orders/${order.id}/status`)
          .set(employee.auth)
          .send({ status })
          .expect(200);
        expect(res.body).toMatchObject({ status, handledBy: employee.id });
      }
      const detail = await t
        .http()
        .get(`${API}/orders/${order.id}`)
        .set(customer.auth)
        .expect(200);
      expect(
        detail.body.history.map((h: { toStatus: string }) => h.toStatus),
      ).toEqual(['pending', 'confirmed', 'preparing', 'ready_for_pickup']);
      expect(detail.body.allowedNextStatuses).toEqual([]);
    });

    it('lets only one of two staff advance the same order', async () => {
      const customer = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(customer.auth)
        .send({ quantity: 1 });
      const order = (
        await t
          .http()
          .post(`${API}/orders`)
          .set(customer.auth)
          .send({})
          .expect(201)
      ).body;
      const [e1, e2] = await Promise.all([
        t.userWithToken('employee'),
        t.userWithToken('employee'),
      ]);
      const results = await Promise.all(
        [e1, e2].map((e) =>
          t
            .http()
            .patch(`${API}/orders/${order.id}/status`)
            .set(e.auth)
            .send({ status: 'confirmed' }),
        ),
      );
      expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
        200, 409,
      ]);
      const detail = await t
        .http()
        .get(`${API}/orders/${order.id}`)
        .set(e1.auth)
        .expect(200);
      expect(detail.body.history).toHaveLength(2);
    });

    it("hides other customers' orders as 404", async () => {
      const owner = await t.userWithToken('customer');
      await t
        .http()
        .put(`${API}/cart/items/${menu.burgerId}`)
        .set(owner.auth)
        .send({ quantity: 1 });
      const order = (
        await t
          .http()
          .post(`${API}/orders`)
          .set(owner.auth)
          .send({})
          .expect(201)
      ).body;
      const other = await t.userWithToken('customer');
      await t
        .http()
        .get(`${API}/orders/${order.id}`)
        .set(other.auth)
        .expect(404);
      const mine = await t
        .http()
        .get(`${API}/orders`)
        .set(other.auth)
        .expect(200);
      expect(mine.body.items).toHaveLength(0);
    });

    it('pages order history newest first with a cursor', async () => {
      const { auth } = await t.userWithToken('customer');
      for (let i = 0; i < 3; i++) {
        await t
          .http()
          .put(`${API}/cart/items/${menu.burgerId}`)
          .set(auth)
          .send({ quantity: 1 });
        await t.http().post(`${API}/orders`).set(auth).send({}).expect(201);
      }
      const page1 = await t
        .http()
        .get(`${API}/orders?limit=2`)
        .set(auth)
        .expect(200);
      expect(page1.body.items).toHaveLength(2);
      expect(page1.body.items[0].id).toBeGreaterThan(page1.body.items[1].id);
      const page2 = await t
        .http()
        .get(`${API}/orders?limit=2&cursor=${page1.body.nextCursor}`)
        .set(auth)
        .expect(200);
      expect(page2.body).toMatchObject({ nextCursor: null });
      expect(page2.body.items).toHaveLength(1);
    });

    it('gives staff the queue by status and the summary counts', async () => {
      const employee = await t.userWithToken('employee');
      const queue = await t
        .http()
        .get(`${API}/orders?status=pending`)
        .set(employee.auth)
        .expect(200);
      expect(
        queue.body.items.every(
          (o: { status: string }) => o.status === 'pending',
        ),
      ).toBe(true);
      const summary = await t
        .http()
        .get(`${API}/orders/summary`)
        .set(employee.auth)
        .expect(200);
      expect(Object.keys(summary.body).sort()).toEqual([
        'confirmed',
        'pending',
        'preparing',
        'ready_for_pickup',
      ]);
      const customer = await t.userWithToken('customer');
      await t
        .http()
        .get(`${API}/orders/summary`)
        .set(customer.auth)
        .expect(403);
    });
  });
});
