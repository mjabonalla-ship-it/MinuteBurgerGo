import { createTestApp, type TestApp } from './helpers.js';

const API = '/api/v1';

describe('Auth and profile (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t?.close());

  const register = (body: Record<string, unknown>) =>
    t.http().post(`${API}/auth/register`).send(body);

  it('registers a customer and never returns the password hash', async () => {
    const res = await register({
      fullName: 'Alex Reyes',
      email: 'Alex.Reyes@Email.com',
      phone: '+63 912 345 6789',
      password: 'burger-lover-1',
    }).expect(201);
    expect(res.body.user).toMatchObject({
      role: 'customer',
      email: 'alex.reyes@email.com',
      fullName: 'Alex Reyes',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.tokens).toEqual(
      expect.objectContaining({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      }),
    );
  });

  it('ignores a role in the sign-up body: strict schema answers 400', async () => {
    await register({
      fullName: 'Eve',
      email: 'eve@x.ph',
      password: 'password-123',
      role: 'admin',
    }).expect(400);
  });

  it('answers 409 for a taken email', async () => {
    await register({
      fullName: 'Alex Again',
      email: 'alex.reyes@email.com',
      password: 'another-pass-1',
    }).expect(409);
  });

  it('validates the body', async () => {
    await register({
      fullName: 'A',
      email: 'not-an-email',
      password: 'short',
    }).expect(400);
  });

  it('signs in with 200, and answers a wrong password and an unknown email the same way', async () => {
    const ok = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'alex.reyes@email.com', password: 'burger-lover-1' });
    expect(ok.status).toBe(200);
    const wrong = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'alex.reyes@email.com', password: 'nope-nope' });
    const unknown = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'ghost@email.com', password: 'nope-nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('rotates refresh tokens and rejects a reused one', async () => {
    const signIn = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'alex.reyes@email.com', password: 'burger-lover-1' });
    const first = signIn.body.tokens.refreshToken;
    const refreshed = await t
      .http()
      .post(`${API}/auth/token/refresh`)
      .send({ refreshToken: first })
      .expect(200);
    expect(refreshed.body.refreshToken).not.toBe(first);
    await t
      .http()
      .post(`${API}/auth/token/refresh`)
      .send({ refreshToken: first })
      .expect(401);
    // Reuse revoked the whole family: the newer token stops working too.
    await t
      .http()
      .post(`${API}/auth/token/refresh`)
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(401);
  });

  it('signs out by revoking the refresh token', async () => {
    const signIn = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'alex.reyes@email.com', password: 'burger-lover-1' });
    const { refreshToken } = signIn.body.tokens;
    await t
      .http()
      .post(`${API}/auth/token/revoke`)
      .send({ refreshToken })
      .expect(204);
    await t
      .http()
      .post(`${API}/auth/token/refresh`)
      .send({ refreshToken })
      .expect(401);
  });

  describe('Edit Profile', () => {
    it('returns and updates the signed-in user', async () => {
      const { auth } = await t.userWithToken('customer');
      await t.http().get(`${API}/me`).set(auth).expect(200);
      const res = await t
        .http()
        .patch(`${API}/me`)
        .set(auth)
        .send({
          fullName: 'Alex R. Reyes',
          avatarUrl: 'https://cdn.example.com/a.png',
          phone: null,
        })
        .expect(200);
      expect(res.body).toMatchObject({
        fullName: 'Alex R. Reyes',
        avatarUrl: 'https://cdn.example.com/a.png',
        phone: null,
      });
    });

    it('refuses fields that only an admin may set', async () => {
      const { auth } = await t.userWithToken('employee');
      await t
        .http()
        .patch(`${API}/me`)
        .set(auth)
        .send({ shiftLabel: 'Night' })
        .expect(400);
      await t
        .http()
        .patch(`${API}/me`)
        .set(auth)
        .send({ role: 'admin' })
        .expect(400);
    });

    it('refuses a javascript: avatar URL', async () => {
      const { auth } = await t.userWithToken('customer');
      await t
        .http()
        .patch(`${API}/me`)
        .set(auth)
        .send({ avatarUrl: 'javascript:alert(1)' })
        .expect(400);
    });

    it('answers 409 when changing to an email in use', async () => {
      const { auth } = await t.userWithToken('customer');
      await t
        .http()
        .patch(`${API}/me`)
        .set(auth)
        .send({ email: 'alex.reyes@email.com' })
        .expect(409);
    });

    it('changes the password only with the current one, and signs other devices out', async () => {
      const reg = await register({
        fullName: 'Pat Cruz',
        email: 'pat@email.com',
        password: 'first-pass-1',
      }).expect(201);
      const auth = { Authorization: `Bearer ${reg.body.tokens.accessToken}` };
      await t
        .http()
        .put(`${API}/me/password`)
        .set(auth)
        .send({ currentPassword: 'wrong', newPassword: 'second-pass-2' })
        .expect(401);
      await t
        .http()
        .put(`${API}/me/password`)
        .set(auth)
        .send({ currentPassword: 'first-pass-1', newPassword: 'second-pass-2' })
        .expect(204);
      await t
        .http()
        .post(`${API}/auth/token/refresh`)
        .send({ refreshToken: reg.body.tokens.refreshToken })
        .expect(401);
      await t
        .http()
        .post(`${API}/auth/token`)
        .send({ email: 'pat@email.com', password: 'first-pass-1' })
        .expect(401);
      await t
        .http()
        .post(`${API}/auth/token`)
        .send({ email: 'pat@email.com', password: 'second-pass-2' })
        .expect(200);
    });
  });

  it('locks a deactivated account out at once, even with a valid token', async () => {
    const admin = await t.userWithToken('admin');
    const created = await t
      .http()
      .post(`${API}/staff`)
      .set(admin.auth)
      .send({
        fullName: 'Marco Cruz',
        email: 'marco@minuteburger.ph',
        password: 'marco-pass-1',
        employeeCode: 'EMP-014',
        shiftLabel: 'Morning shift',
      })
      .expect(201);
    const signIn = await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'marco@minuteburger.ph', password: 'marco-pass-1' })
      .expect(200);
    const marco = { Authorization: `Bearer ${signIn.body.tokens.accessToken}` };
    await t.http().get(`${API}/me`).set(marco).expect(200);

    await t
      .http()
      .patch(`${API}/staff/${created.body.id}`)
      .set(admin.auth)
      .send({ isActive: false })
      .expect(200);
    await t.http().get(`${API}/me`).set(marco).expect(401);
    await t
      .http()
      .post(`${API}/auth/token`)
      .send({ email: 'marco@minuteburger.ph', password: 'marco-pass-1' })
      .expect(401);
  });

  it('keeps staff management for admins', async () => {
    const employee = await t.userWithToken('employee');
    await t.http().get(`${API}/staff`).set(employee.auth).expect(403);
    const admin = await t.userWithToken('admin');
    await t
      .http()
      .post(`${API}/staff`)
      .set(admin.auth)
      .send({
        fullName: 'Dup Code',
        email: 'dup@minuteburger.ph',
        password: 'dup-pass-12',
        employeeCode: 'EMP-014',
      })
      .expect(409);
  });
});
