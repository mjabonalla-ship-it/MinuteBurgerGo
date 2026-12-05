import { createTestApp, type TestApp } from './helpers.js';

describe('Health and routing (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t?.close());

  it('GET /health answers without a token, outside /api', async () => {
    await t.http().get('/health').expect(200).expect({ status: 'ok' });
  });

  it('puts every other route under /api/v1 behind sign-in', async () => {
    const res = await t.http().get('/api/v1/me').expect(401);
    expect(res.headers['www-authenticate']).toMatch(/Bearer/);
  });

  it('answers 404 for unknown routes', async () => {
    await t.http().get('/api/v1/nope').expect(404);
  });
});
