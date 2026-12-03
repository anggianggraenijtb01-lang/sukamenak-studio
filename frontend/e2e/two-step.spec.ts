import { expect, test, type Page } from '@playwright/test';

/**
 * The two-step studio: the description is translated first and shown to the creator, and only the second
 * click spends a generation. `/prompts/translate` is stubbed so the spec is deterministic — the E2E database
 * is seeded with mock models, and the real endpoint is covered by the backend integration spec.
 */
const TEMPLATE = 'banner-pengumuman-layanan-publik';
const INDONESIAN = 'Pengumuman layanan posyandu, suasana cerah, warna biru muda.';
const ENGLISH = 'Posyandu service announcement, bright atmosphere, light blue colour palette, empty space at the top.';

/** Fill every empty slot field the template shows, honouring each field's own maxlength. */
async function fillTemplateSlots(page: Page): Promise<void> {
  const fields = page.locator('[data-field^="slot_values."]');
  const total = await fields.count();
  for (let i = 0; i < total; i += 1) {
    const field = fields.nth(i);
    if (!(await field.isVisible()) || (await field.isDisabled())) continue;
    if ((await field.evaluate((el) => el.tagName.toLowerCase())) === 'select') {
      if (!(await field.inputValue())) {
        const first = await field.evaluate((el) => (el as HTMLSelectElement).options[0]?.value ?? '');
        if (first) await field.selectOption(first);
      }
      continue;
    }
    if (await field.inputValue()) continue;
    const max = Number((await field.getAttribute('maxlength')) ?? 0);
    const text = 'Layanan posyandu desa Sukamenak, gratis untuk warga.';
    await field.fill(max > 0 ? text.slice(0, max) : text);
  }
}

test('the studio shows the English brief before it spends a generation', async ({ page }) => {
  const email = `e2e-two-step-${Date.now()}@test.local`;
  await page.goto('/register');
  await page.getByPlaceholder('Nama Anda').fill('E2E Dua Langkah');
  await page.getByPlaceholder('nama@email.com').fill(email);
  await page.getByPlaceholder('Minimal 8 karakter').fill('E2e-kreator-pass-1');
  await page.getByRole('button', { name: 'Daftar Sekarang' }).click();
  await expect(page).toHaveURL(/\/creator\//, { timeout: 30_000 });

  await page.route('**/api/v1/prompts/translate', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'success', message: 'ok', data: { translated: ENGLISH, source: 'model', model_name: 'stub' } }),
    }),
  );

  const generationRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/v1/generations')) generationRequests.push(request.postData() ?? '');
  });

  await page.goto(`/creator/studio?template=${TEMPLATE}`);
  await expect(page.locator('[data-field^="slot_values."]').first()).toBeVisible({ timeout: 30_000 });
  await fillTemplateSlots(page);
  await page.locator('#studio-remarks').fill(INDONESIAN);

  await page.getByRole('button', { name: 'Buat Poster Instan' }).click();

  const english = page.getByLabel('Deskripsi dalam bahasa Inggris untuk model gambar');
  await expect(english).toHaveValue(ENGLISH, { timeout: 30_000 });
  // Nothing was spent yet: no generation request, and the button now asks for the second click.
  expect(generationRequests).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Buat Poster dengan Deskripsi Ini' })).toBeEnabled();

  await page.getByRole('button', { name: 'Buat Poster dengan Deskripsi Ini' }).click();

  await expect(page.getByRole('button', { name: /Unduh Gambar/ })).toBeEnabled({ timeout: 120_000 });
  expect(generationRequests).toHaveLength(1);
  expect(JSON.parse(generationRequests[0] ?? '{}')).toMatchObject({ remarks: ENGLISH });
});
