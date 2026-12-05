import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTestApp, type TestApp } from './helpers.js';

const API = '/api/v1';
// A real 1×1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('Photo uploads (e2e)', () => {
  let t: TestApp;
  let folder: string;
  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'mb-images-'));
    process.env.IMAGES_DIR = folder;
    t = await createTestApp();
  });
  afterAll(async () => {
    await t?.close();
    delete process.env.IMAGES_DIR;
    rmSync(folder, { recursive: true, force: true });
  });

  it('stores a photo from the phone and serves it back', async () => {
    const { auth } = await t.userWithToken('customer');
    const res = await t
      .http()
      .post(`${API}/uploads/images`)
      .set(auth)
      .attach('file', PNG, 'photo.png')
      .expect(201);
    expect(res.body.url).toMatch(/^\/images\/u-[0-9a-f-]{36}\.png$/);
    const served = await t.http().get(res.body.url).expect(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(readdirSync(folder)).toHaveLength(1);

    // The url works as a profile photo.
    const me = await t
      .http()
      .patch(`${API}/me`)
      .set(auth)
      .send({ avatarUrl: res.body.url })
      .expect(200);
    expect(me.body.avatarUrl).toBe(res.body.url);
  });

  it('judges the file by its bytes, not its name', async () => {
    const { auth } = await t.userWithToken('customer');
    await t
      .http()
      .post(`${API}/uploads/images`)
      .set(auth)
      .attach('file', Buffer.from('<?php echo 1;'), 'evil.png')
      .expect(415);
    await t
      .http()
      .post(`${API}/uploads/images`)
      .set(auth)
      .attach('file', Buffer.from('<svg onload=alert(1)>'), 'x.svg')
      .expect(415);
  });

  it('refuses files over 5 MB, missing files and anonymous uploads', async () => {
    const { auth } = await t.userWithToken('customer');
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    await t
      .http()
      .post(`${API}/uploads/images`)
      .set(auth)
      .attach('file', big, 'big.png')
      .expect(413);
    await t
      .http()
      .post(`${API}/uploads/images`)
      .set(auth)
      .field('note', 'no file')
      .expect(400);
    await t
      .http()
      .post(`${API}/uploads/images`)
      .attach('file', PNG, 'photo.png')
      .expect(401);
  });
});
