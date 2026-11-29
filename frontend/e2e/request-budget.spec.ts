import { expect, test, type Page } from '@playwright/test';

/**
 * REQ-1: one page view must not ask `GET /me` twice.
 *
 * The report claimed every creator page fetched the profile twice. React Query should dedupe: the auth
 * bootstrap writes the profile into the cache and `staleTime` is 30 s. This spec keeps that promise
 * measured instead of assumed — a future `staleTime: 0` or a second query key would show up here.
 */
const PAGES = ['/creator/dashboard', '/creator/history', '/creator/studio'];

async function registerCreator(page: Page): Promise<void> {
  await page.goto('/register');
  await page.getByPlaceholder('Nama Anda').fill('Uji Budget');
  await page.getByPlaceholder('nama@email.com').fill(`budget.${Date.now()}@test.local`);
  await page.getByPlaceholder('Minimal 8 karakter').fill('Str0ng-pass-word');
  await page.getByRole('button', { name: 'Daftar Sekarang' }).click();
  await expect(page).toHaveURL(/\/creator\//, { timeout: 30_000 });
}

function countMeCalls(page: Page): { reset: () => void; count: () => number } {
  let calls = 0;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === '/api/v1/me') calls += 1;
  });
  return { reset: () => (calls = 0), count: () => calls };
}

test('a creator page asks for the profile at most once', async ({ page }) => {
  await registerCreator(page);
  const me = countMeCalls(page);

  for (const path of PAGES) {
    me.reset(); // the counter is per navigation, not cumulative across the loop
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    expect(me.count(), `GET /me calls on ${path}`).toBeLessThanOrEqual(1);
  }
});
