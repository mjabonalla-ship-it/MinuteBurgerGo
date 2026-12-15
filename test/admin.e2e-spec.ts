import { createTestApp, type TestApp } from './helpers.js';

const API = '/api/v1';

describe('Admin: menu, store and dashboard (e2e)', () => {
  let t: TestApp;
  let admin: Awaited<ReturnType<TestApp['userWithToken']>>;
  let menu: Awaited<ReturnType<TestApp['seedMenu']>>;
  beforeAll(async () => {
    t = await createTestApp();
    menu = await t.seedMenu();
    admin = await t.userWithToken('admin');
  });
  afterAll(() => t?.close());

  it('adds, edits and soft-deletes a product', async () => {
    const created = await t
      .http()
      .post(`${API}/products`)
      .set(admin.auth)
      .send({
        categoryId: menu.categoryId,
        name: 'Double Cheese Beef',
        price: 149,
        description: 'Two patties',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Double Cheese Beef',
      price: '149.00',
      isAvailable: true,
    });

    const edited = await t
      .http()
      .patch(`${API}/products/${created.body.id}`)
      .set(admin.auth)
      .send({ price: '155.50', isAvailable: false })
      .expect(200);
    expect(edited.body).toMatchObject({ price: '155.50', isAvailable: false });

    await t
      .http()
      .delete(`${API}/products/${created.body.id}`)
      .set(admin.auth)
      .expect(204);
    await t.http().get(`${API}/products/${created.body.id}`).expect(404);
    await t
      .http()
      .delete(`${API}/products/${created.body.id}`)
      .set(admin.auth)
      .expect(404);
  });

  it('removes a deleted product from carts, keeps it on past orders', async () => {
    const product = (
      await t
        .http()
        .post(`${API}/products`)
        .set(admin.auth)
        .send({
          categoryId: menu.categoryId,
          name: 'Limited Burger',
          price: '200.00',
        })
        .expect(201)
    ).body;
    const customer = await t.userWithToken('customer');
    await t
      .http()
      .put(`${API}/cart/items/${product.id}`)
      .set(customer.auth)
      .send({ quantity: 1 })
      .expect(200);
    const order = (
      await t
        .http()
        .post(`${API}/orders`)
        .set(customer.auth)
        .send({})
        .expect(201)
    ).body;
    await t
      .http()
      .put(`${API}/cart/items/${product.id}`)
      .set(customer.auth)
      .send({ quantity: 1 })
      .expect(200);

    await t
      .http()
      .delete(`${API}/products/${product.id}`)
      .set(admin.auth)
      .expect(204);
    const cart = await t
      .http()
      .get(`${API}/cart`)
      .set(customer.auth)
      .expect(200);
    expect(cart.body.items).toHaveLength(0);
    const past = await t
      .http()
      .get(`${API}/orders/${order.id}`)
      .set(customer.auth)
      .expect(200);
    expect(past.body.items[0]).toMatchObject({
      productName: 'Limited Burger',
      unitPrice: '200.00',
    });
  });

  it('serves menu photos and accepts them as product images', async () => {
    const photo = await t
      .http()
      .get('/images/pork-sisig-burger.png')
      .expect(200);
    expect(photo.headers['content-type']).toBe('image/png');
    await t.http().get('/images/nope.png').expect(404);
    const created = await t
      .http()
      .post(`${API}/products`)
      .set(admin.auth)
      .send({
        categoryId: menu.categoryId,
        name: 'Photo Burger',
        price: '10',
        imageUrl: '/images/pork-sisig-burger.png',
      })
      .expect(201);
    expect(created.body.imageUrl).toBe('/images/pork-sisig-burger.png');
    for (const imageUrl of [
      '/images/../.env',
      '/etc/passwd',
      'javascript:alert(1)',
      '/images/a/b.png',
    ]) {
      await t
        .http()
        .patch(`${API}/products/${created.body.id}`)
        .set(admin.auth)
        .send({ imageUrl })
        .expect(400);
    }
  });

  it('validates product input', async () => {
    const send = (body: object) =>
      t.http().post(`${API}/products`).set(admin.auth).send(body);
    await send({
      categoryId: menu.categoryId,
      name: 'Bad',
      price: '-1',
    }).expect(400);
    await send({
      categoryId: menu.categoryId,
      name: 'Bad',
      price: '1.999',
    }).expect(400);
    await send({ categoryId: 9999, name: 'No category', price: '10' }).expect(
      400,
    );
    await send({ categoryId: menu.categoryId, name: null, price: '10' }).expect(
      400,
    );
  });

  it('keeps menu management for admins', async () => {
    const employee = await t.userWithToken('employee');
    await t
      .http()
      .post(`${API}/products`)
      .set(employee.auth)
      .send({ categoryId: menu.categoryId, name: 'X', price: '1' })
      .expect(403);
    await t
      .http()
      .patch(`${API}/products/${menu.burgerId}`)
      .send({ price: '1' })
      .expect(401);
  });

  it('creates categories, 409 on a duplicate name', async () => {
    await t
      .http()
      .post(`${API}/categories`)
      .set(admin.auth)
      .send({ name: 'Combos', sortOrder: 4 })
      .expect(201);
    await t
      .http()
      .post(`${API}/categories`)
      .set(admin.auth)
      .send({ name: 'Combos' })
      .expect(409);
    const list = await t.http().get(`${API}/categories`).expect(200);
    expect(list.body.map((c: { name: string }) => c.name)).toContain('Combos');
  });

  it('renames and reorders a category, 409 on a taken name, 404 when missing', async () => {
    const made = await t
      .http()
      .post(`${API}/categories`)
      .set(admin.auth)
      .send({ name: 'Snacks', sortOrder: 5 })
      .expect(201);
    const id = made.body.id;
    const renamed = await t
      .http()
      .patch(`${API}/categories/${id}`)
      .set(admin.auth)
      .send({ name: 'Sides', sortOrder: 6 })
      .expect(200);
    expect(renamed.body).toEqual({ id, name: 'Sides', sortOrder: 6 });
    await t
      .http()
      .patch(`${API}/categories/${id}`)
      .set(admin.auth)
      .send({ name: 'Drinks' })
      .expect(409);
    await t
      .http()
      .patch(`${API}/categories/${id}`)
      .set(admin.auth)
      .send({})
      .expect(400);
    await t
      .http()
      .patch(`${API}/categories/9999`)
      .set(admin.auth)
      .send({ name: 'Nope' })
      .expect(404);
  });

  it('deletes a category only when no menu product uses it', async () => {
    const http = () => t.http();
    const cat = await http()
      .post(`${API}/categories`)
      .set(admin.auth)
      .send({ name: 'Desserts' })
      .expect(201);
    const id = cat.body.id;
    const product = await http()
      .post(`${API}/products`)
      .set(admin.auth)
      .send({ categoryId: id, name: 'Halo-halo', price: '79' })
      .expect(201);

    const blocked = await http()
      .delete(`${API}/categories/${id}`)
      .set(admin.auth)
      .expect(409);
    expect(blocked.body.message).toContain('still has 1 product');

    // Once its only product is deleted (it stays for past orders), the category can go.
    await http()
      .delete(`${API}/products/${product.body.id}`)
      .set(admin.auth)
      .expect(204);
    await http().delete(`${API}/categories/${id}`).set(admin.auth).expect(204);
    await http().delete(`${API}/categories/${id}`).set(admin.auth).expect(404);

    const list = await http().get(`${API}/categories`).expect(200);
    expect(list.body.map((c: { name: string }) => c.name)).not.toContain(
      'Desserts',
    );
    await http()
      .post(`${API}/products`)
      .set(admin.auth)
      .send({ categoryId: id, name: 'Leche flan', price: '60' })
      .expect(400);
    await http()
      .patch(`${API}/categories/${id}`)
      .set(admin.auth)
      .send({ name: 'Back again' })
      .expect(404);

    // Adding the same name again brings the category back.
    const again = await http()
      .post(`${API}/categories`)
      .set(admin.auth)
      .send({ name: 'Desserts', sortOrder: 7 })
      .expect(201);
    expect(again.body).toEqual({ id, name: 'Desserts', sortOrder: 7 });
  });

  it('keeps category changes for admins only', async () => {
    const customer = await t.userWithToken('customer');
    const employee = await t.userWithToken('employee');
    for (const who of [customer, employee]) {
      await t
        .http()
        .patch(`${API}/categories/${menu.categoryId}`)
        .set(who.auth)
        .send({ name: 'Hacked' })
        .expect(403);
      await t
        .http()
        .delete(`${API}/categories/${menu.categoryId}`)
        .set(who.auth)
        .expect(403);
    }
    await t.http().delete(`${API}/categories/${menu.categoryId}`).expect(401);
  });

  it('reads and updates store settings; the pickup fee reaches the cart', async () => {
    const store = await t.http().get(`${API}/store`).expect(200);
    expect(store.body).toMatchObject({
      storeName: "Mark's FoodHub",
      pickupFee: '0.00',
      prepMinutes: 15,
    });
    await t
      .http()
      .patch(`${API}/store`)
      .set(admin.auth)
      .send({ pickupFee: '15.00', prepMinutes: 20 })
      .expect(200);

    const customer = await t.userWithToken('customer');
    const cart = await t
      .http()
      .put(`${API}/cart/items/${menu.burgerId}`)
      .set(customer.auth)
      .send({ quantity: 1 })
      .expect(200);
    expect(cart.body).toMatchObject({
      subtotal: '99.00',
      pickupFee: '15.00',
      total: '114.00',
    });
    const order = await t
      .http()
      .post(`${API}/orders`)
      .set(customer.auth)
      .send({})
      .expect(201);
    expect(order.body).toMatchObject({ pickupFee: '15.00', total: '114.00' });

    await t
      .http()
      .patch(`${API}/store`)
      .set(customer.auth)
      .send({ pickupFee: '0.00' })
      .expect(403);
    await t
      .http()
      .patch(`${API}/store`)
      .set(admin.auth)
      .send({ pickupFee: '0.00' })
      .expect(200);
  });

  it('shows the dashboard numbers', async () => {
    const res = await t
      .http()
      .get(`${API}/dashboard`)
      .set(admin.auth)
      .expect(200);
    expect(res.body).toMatchObject({
      totalOrders: expect.any(Number),
      totalProducts: expect.any(Number),
      unavailableItems: expect.any(Number),
      ordersByStatus: expect.objectContaining({ pending: expect.any(Number) }),
    });
    expect(res.body.totalOrders).toBeGreaterThanOrEqual(2);
    expect(res.body.unavailableItems).toBeGreaterThanOrEqual(1);
    expect(res.body.latestOrders.length).toBeLessThanOrEqual(5);
    const employee = await t.userWithToken('employee');
    await t.http().get(`${API}/dashboard`).set(employee.auth).expect(403);
  });

  it('lets an admin set any status, as the Order Detail chips do', async () => {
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
    await t
      .http()
      .patch(`${API}/orders/${order.id}/status`)
      .set(admin.auth)
      .send({ status: 'ready_for_pickup' })
      .expect(200);
    await t
      .http()
      .patch(`${API}/orders/${order.id}/status`)
      .set(admin.auth)
      .send({ status: 'ready_for_pickup' })
      .expect(422);
    await t
      .http()
      .patch(`${API}/orders/999999/status`)
      .set(admin.auth)
      .send({ status: 'confirmed' })
      .expect(404);
  });
});
