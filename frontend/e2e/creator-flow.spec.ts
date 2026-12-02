import { expect, test, type Page } from '@playwright/test';

/**
 * The creator journey the plan calls the main flow: register -> generate -> download.
 * `banner-pengumuman-layanan-publik` supports both modes, so the run needs no reference photo.
 */
const TEMPLATE = 'banner-pengumuman-layanan-publik';

/**
 * Every template asks for its own slot values (title, body, contact — the fields the poster prints), so
 * the spec must not hard-code one template's labels. It walks the visible slot fields and fills whatever
 * is empty, honouring each field's own maxlength.
 */
async function fillTemplateSlots(page: Page): Promise<void> {
  const fields = page.locator('[data-field^="slot_values."]');
  const total = await fields.count();

  for (let i = 0; i < total; i += 1) {
    const field = fields.nth(i);
    if (!(await field.isVisible()) || (await field.isDisabled())) continue;

    const tag = await field.evaluate((el) => el.tagName.toLowerCase());
    if (tag === 'select') {
      if (!(await field.inputValue())) {
        const firstValue = await field.evaluate((el) => {
          const options = Array.from((el as HTMLSelectElement).options).filter((o) => o.value !== '');
          return options[0]?.value ?? '';
        });
        if (firstValue) await field.selectOption(firstValue);
      }
      continue;
    }

    if (await field.inputValue()) continue;

    const placeholder = (await field.getAttribute('placeholder')) ?? '';
    if (placeholder.includes('#2563EB')) {
      await field.fill('#2563EB');
      continue;
    }

    const max = Number((await field.getAttribute('maxlength')) ?? 0);
    const text = 'Layanan posyandu desa Sukamenak, gratis untuk warga, setiap Rabu pagi di balai desa.';
    await field.fill(max > 0 ? text.slice(0, max) : text);
  }
}

test('a new creator registers, generates a poster and downloads it', async ({ page }) => {
  const email = `e2e-${Date.now()}@test.local`;

  await page.goto('/register');
  await page.getByPlaceholder('Nama Anda').fill('E2E Kreator');
  await page.getByPlaceholder('nama@email.com').fill(email);
  await page.getByPlaceholder('Minimal 8 karakter').fill('E2e-kreator-pass-1');
  await page.getByRole('button', { name: 'Daftar Sekarang' }).click();

  await expect(page).toHaveURL(/\/creator\//, { timeout: 30_000 });

  // Seed images must actually be servable. They were not: the storage folder was emptied after the seed
  // had copied the images into it, so every `/files/seed/...` answered 404 and no spec noticed. One
  // request for a real template preview keeps that hole closed.
  const templatesResponse = await page.request.get('/api/v1/templates');
  expect(templatesResponse.ok()).toBeTruthy();
  const { data: templates } = (await templatesResponse.json()) as { data: { preview_url: string | null }[] };
  const previewUrl = templates.map((t) => t.preview_url).find((url): url is string => Boolean(url));
  expect(previewUrl).toBeTruthy();
  const previewResponse = await page.request.get(previewUrl as string);
  expect(previewResponse.status()).toBe(200);
  expect((await previewResponse.body()).byteLength).toBeGreaterThan(0);

  await page.goto(`/creator/studio?template=${TEMPLATE}&mode=t2i`);
  await expect(page.locator('[data-field^="slot_values."]').first()).toBeVisible({ timeout: 30_000 });
  // The deep link has to win over the template default (i2i); without that the form demands a photo and
  // the submit never happens. Covered by a unit test too, checked here end to end.
  // The studio renders the mode as a <select id="studio-mode">; this spec used to look for a radio group
  // that no longer exists, which kept the whole job red without anyone noticing.
  const modeSelect = page.locator('#studio-mode');
  await expect(modeSelect).toHaveValue('t2i');
  await expect(modeSelect.locator('option[value="t2i"]')).toHaveText('Teks ke Gambar');
  await fillTemplateSlots(page);
  await page.locator('#studio-remarks').fill('Pengumuman layanan posyandu, suasana cerah, warna biru muda.');

  const submit = page.getByRole('button', { name: 'Buat Poster Instan' });
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await submit.click();

  const download = page.getByRole('button', { name: /Unduh Gambar/ });
  await expect(download).toBeEnabled({ timeout: 120_000 });

  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toMatch(/\.(png|jpe?g|webp)$/i);
  expect(await file.path()).toBeTruthy();

  // The video prompt page became the prompt generator; the old link is in shared bookmarks and must still land.
  await page.goto('/creator/video-prompt');
  await expect(page).toHaveURL(/\/creator\/prompt-generator$/);
  await expect(page.getByRole('heading', { name: 'Prompt Generator' })).toBeVisible();
});
