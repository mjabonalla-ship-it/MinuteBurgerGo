import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { MySqlRefreshTokenStore } from '../src/auth/refresh-token.store.js';
import { createTestApp, type TestApp } from './helpers.js';

/**
 * The package's own contract for refresh-token stores, on real MySQL, with
 * the concurrency cases: a store that reads then writes fails them.
 */
describe('MySqlRefreshTokenStore contract', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t?.close());

  it('passes every refresh-token case, concurrent ones included', async () => {
    const cases = authenticationStoreContract(
      () => ({
        refreshTokens: new MySqlRefreshTokenStore(
          t.db,
          new AuthenticationStorage(),
        ),
      }),
      { contracts: ['refreshTokens'], concurrent: true },
    );
    expect(cases.length).toBeGreaterThan(0);
    const failures: string[] = [];
    for (const c of cases) {
      await c
        .run()
        .catch((error: Error) => failures.push(`${c.name}: ${error.message}`));
    }
    expect(failures).toEqual([]);
  });
});
