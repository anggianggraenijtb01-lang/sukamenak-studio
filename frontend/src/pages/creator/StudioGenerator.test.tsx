import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { AuthProvider } from '../../auth/AuthProvider';
import { StudioGenerator } from './StudioGenerator';

const user = { id: 'u1', email: 'u@x.id', name: 'Siti', role: 'creator', last_login_at: null, created_at: '2026-01-01T00:00:00Z' };
const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data: unknown) => res(200, { status: 'success', message: 'ok', data });
const ok200Page = (items: unknown[]) => res(200, { status: 'success', message: 'ok', data: items, meta: { page: 1, limit: 20, total: items.length, total_pages: 1 } });

const slot = (key: string, over: Record<string, unknown> = {}) => ({
  key,
  label: key,
  type: 'text',
  target: 'image',
  required: false,
  default_value: null,
  options: null,
  max_length: null,
  reference_role: null,
  ...over,
});

const productList = {
  id: 't1', slug: 'poster-promo-produk', name: 'Poster Promo Produk', description: 'Poster', category: 'poster', mode: 't2i',
  subject: 'product', aspect_ratio: '4:5', requires_consent: false, preview_url: null,
};
const humanList = {
  id: 't2', slug: 'model-manusia-studio', name: 'Model Manusia Studio', description: 'Potret', category: 'human_model', mode: 't2i',
  subject: 'human_model', aspect_ratio: '4:5', requires_consent: true, preview_url: null,
};
const details: Record<string, unknown> = {
  'poster-promo-produk': {
    ...productList,
    slots: [slot('product', { label: 'Produk', required: true }), slot('remarks', { type: 'textarea' }), slot('title', { label: 'Judul', target: 'overlay', required: true })],
    text_zones: [], example_references: [], disclaimer: null,
  },
  'model-manusia-studio': {
    ...humanList,
    slots: [slot('model', { label: 'Model', required: true, reference_role: 'human_model' })],
    text_zones: [], example_references: [], disclaimer: 'Gambar ini dihasilkan AI dan bukan foto asli.',
  },
};

const finishedPoster = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  id, status: 'done', progress_step: 'done', template: { id: 't1', slug: 'poster-promo-produk', name: 'Poster Promo Produk' }, mode: 'i2i', subject: 'product',
  publication: 'poster', slot_values: { title }, remarks: null, references: [], used_reference_image: true, reference_count_used: 1, composited_text: true,
  degraded: false, error_code: null, result_url: `http://localhost/api/v1/files/results/${id}.png?token=t`, thumbnail_url: `http://localhost/api/v1/files/thumbs/${id}.jpg?token=t`,
  width: 1080, height: 1350, duration_ms: 1000, archived: false, created_at: '2026-11-20T00:00:00Z', updated_at: '2026-11-20T00:00:00Z', ...over,
});

interface Backend {
  remaining: number;
  generationBodies: unknown[];
  translateBodies: unknown[];
  translateAnswer: () => Response;
  generationAnswer: () => Response;
}

function stubBackend(over: Partial<Backend> = {}) {
  const state: Backend = {
    remaining: 5,
    generationBodies: [],
    translateBodies: [],
    translateAnswer: () => ok({ translated: 'chicken satay skewers with peanut sauce', source: 'model', model_name: 'stub' }),
    generationAnswer: () => res(202, { status: 'success', message: 'ok', data: { id: 'g1', status: 'queued' } }),
    ...over,
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.replace(/^.*\/api\/v1/, '').split('?')[0];
    const method = (init?.method ?? 'GET').toUpperCase();
    // ---- image mode ----
    if (path === '/auth/refresh') return ok({ user, access_token: 'tok', token_type: 'Bearer', expires_in: 3600 });
    if (path === '/me') return ok({ user, usage: { date: '2026-11-14', daily_limit: 10, used_today: 10 - state.remaining, in_flight: 0, remaining_today: state.remaining } });
    if (path === '/templates') return ok([productList, humanList]);
    if (path.startsWith('/templates/')) return ok(details[decodeURIComponent(path.slice('/templates/'.length))]);
    if (path === '/prompts/analyze') return ok({ score: 70, word_count: 5, char_count: 30, breakdown: {}, filler_words: [], repeated_terms: [], covered_aspects: [], missing_aspects: [], suggestions: [] });
    if (path === '/prompts/translate' && method === 'POST') {
      state.translateBodies.push(JSON.parse(String(init?.body)));
      return state.translateAnswer();
    }
    if (path === '/generations' && init?.method === 'POST') {
      state.generationBodies.push(JSON.parse(String(init.body)));
      return state.generationAnswer();
    }
    if (path.startsWith('/generations/')) return ok({ id: 'g1', status: 'running', progress_step: 'compose', template: null, mode: 't2i', subject: 'product', publication: 'poster', slot_values: {}, remarks: null, references: [], used_reference_image: false, reference_count_used: 0, composited_text: false, degraded: false, error_code: null, result_url: null, thumbnail_url: null, width: null, height: null, duration_ms: null, archived: false, created_at: '2026-11-14T00:00:00Z', updated_at: '2026-11-14T00:00:00Z' });
    return res(404, { status: 'error', message: 'x', error_code: 'NOT_FOUND' });
  });
  vi.stubGlobal('fetch', fetchMock);
  return state;
}

function renderStudio(initial: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initial]}>
          <StudioGenerator />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  apiClient.clearSession();
  vi.unstubAllGlobals();
});

const submitButton = () => screen.getByRole('button', { name: /Buat Poster|Sedang Memproses|Menerjemahkan/ }) as HTMLButtonElement;

describe('StudioGenerator', () => {
  it('builds the form from the template and offers text-to-image only', async () => {
    stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk');
    expect(await screen.findByLabelText(/Produk/)).toBeTruthy();
    // Foto ke Gambar is gone, so there is no method to choose any more: one note explains the only path.
    expect(screen.queryByRole('combobox', { name: 'Metode Pembuatan' })).toBeNull();
    expect(screen.getByText(/Metode Teks ke Gambar/)).toBeTruthy();
    // The remarks slot is fed by the free remarks field, not shown twice.
    expect(screen.getAllByLabelText(/Deskripsi Visual/)).toHaveLength(1);
    expect(screen.queryByLabelText('remarks')).toBeNull();
  });

  it('lets a human-model template run from text alone, and still asks for consent', async () => {
    stubBackend();
    renderStudio('/creator/studio?template=model-manusia-studio');
    // It used to be blocked for wanting a reference photo; now the only gate left is the consent box.
    expect(await screen.findByRole('checkbox', { name: /Persetujuan foto orang/ })).toBeTruthy();
    await screen.findByLabelText(/Model/);
    await waitFor(() => expect(submitButton().disabled).toBe(true));
    fireEvent.click(screen.getByRole('checkbox', { name: /Persetujuan foto orang/ }));
    // Consent was the only block: the empty slot is caught when the button is pressed, not by disabling it.
    await waitFor(() => expect(submitButton().disabled).toBe(false));
  });

  it('does not show the consent box for an ordinary product template', async () => {
    stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk');
    await screen.findByLabelText(/Produk/);
    expect(screen.queryByRole('checkbox', { name: /Persetujuan foto orang/ })).toBeNull();
  });

  it('blocks the button and explains it when the daily limit is used up', async () => {
    stubBackend({ remaining: 0 });
    renderStudio('/creator/studio?template=poster-promo-produk');
    await screen.findByLabelText(/Produk/);
    await waitFor(() => expect(submitButton().disabled).toBe(true));
    expect(screen.getByText('Batas harian tercapai. Hubungi admin.')).toBeTruthy();
  });

  it('sends a t2i request without references and starts polling', async () => {
    const backend = stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: ' keripik ' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Keripik Enak' } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(backend.generationBodies).toHaveLength(1));
    expect(backend.generationBodies[0]).toEqual({
      template_slug: 'poster-promo-produk',
      mode: 't2i',
      slot_values: { product: 'keripik', title: 'Keripik Enak' },
    });
    await waitFor(() => expect(document.querySelector('[data-step-state="running"]')).toBeTruthy());
  });

  it('ignores a leftover ?mode= deep link and still sends a text-to-image request', async () => {
    const backend = stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk&mode=i2i');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: 'keripik' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Hai' } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(backend.generationBodies).toHaveLength(1));
    expect(backend.generationBodies[0]).toMatchObject({ mode: 't2i' });
    expect(backend.generationBodies[0]).not.toHaveProperty('reference_ids');
  });

  it('shows a clear state for DAILY_LIMIT_REACHED answered by the server and keeps the form filled', async () => {
    stubBackend({
      generationAnswer: () => res(429, { status: 'error', message: 'x', error_code: 'DAILY_LIMIT_REACHED' }),
    });
    renderStudio('/creator/studio?template=poster-promo-produk');
    const product = (await screen.findByLabelText(/Produk/)) as HTMLInputElement;
    fireEvent.change(product, { target: { value: 'keripik' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Hai' } });
    fireEvent.click(submitButton());
    const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(alert.getAttribute('data-error-code')).toBe('DAILY_LIMIT_REACHED');
    expect(product.value).toBe('keripik');
  });

  it('shows field errors from the server next to the input', async () => {
    stubBackend({
      generationAnswer: () =>
        res(400, { status: 'error', message: 'x', error_code: 'VALIDATION_ERROR', errors: [{ field: 'slot_values.title', message: 'Terlalu panjang dari server' }] }),
    });
    renderStudio('/creator/studio?template=poster-promo-produk');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: 'keripik' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Hai' } });
    fireEvent.click(submitButton());
    expect(await screen.findByText('Terlalu panjang dari server')).toBeTruthy();
  });

  it('asks for the English description first, then generates with it', async () => {
    const backend = stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: 'sate ayam' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Sate Enak' } });
    fireEvent.change(screen.getByLabelText(/Deskripsi Visual/), { target: { value: 'sate ayam bumbu kacang, meja kayu' } });

    fireEvent.click(submitButton());

    await waitFor(() => expect(backend.translateBodies).toEqual([{ text: 'sate ayam bumbu kacang, meja kayu' }]));
    const english = (await screen.findByLabelText(/Deskripsi dalam bahasa Inggris/)) as HTMLTextAreaElement;
    expect(english.value).toBe('chicken satay skewers with peanut sauce');
    // The generation is not spent until the creator confirms the English text.
    expect(backend.generationBodies).toHaveLength(0);

    fireEvent.click(submitButton());

    await waitFor(() => expect(backend.generationBodies).toHaveLength(1));
    expect(backend.generationBodies[0]).toMatchObject({ remarks: 'chicken satay skewers with peanut sauce' });
    expect(backend.translateBodies).toHaveLength(1);
  });

  it('generates on the typed words when there is no English copy to confirm', async () => {
    const backend = stubBackend({
      translateAnswer: () => ok({ translated: 'sate ayam bumbu kacang', source: 'none', model_name: null }),
    });
    renderStudio('/creator/studio?template=poster-promo-produk');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: 'sate ayam' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Sate Enak' } });
    fireEvent.change(screen.getByLabelText(/Deskripsi Visual/), { target: { value: 'sate ayam bumbu kacang' } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(backend.generationBodies).toHaveLength(1));
    expect(backend.generationBodies[0]).toMatchObject({ remarks: 'sate ayam bumbu kacang' });
    expect(screen.queryByLabelText(/Deskripsi dalam bahasa Inggris/)).toBeNull();
    // Sending Indonesian silently would hide why the picture ignores the description.
    expect(screen.getByText(/Terjemahan otomatis tidak tersedia/)).toBeTruthy();
  });

  it('has no reference upload control at all', async () => {
    const backend = stubBackend();
    renderStudio('/creator/studio?template=poster-promo-produk');
    fireEvent.change(await screen.findByLabelText(/Produk/), { target: { value: 'keripik' } });
    fireEvent.change(screen.getByLabelText(/Judul/), { target: { value: 'Hai' } });
    // No upload control exists, so the request can only ever be a text-to-image one.
    expect(screen.queryByText(/Unggah foto referensi/)).toBeNull();
    fireEvent.click(submitButton());
    await waitFor(() => expect(backend.generationBodies).toHaveLength(1));
    expect(backend.generationBodies[0]).toMatchObject({ mode: 't2i' });
  });

});
