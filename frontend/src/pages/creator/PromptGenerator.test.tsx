import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PromptGenerator } from './PromptGenerator';

const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const answer = {
  prompt: 'Sebuah video 9:16 berdurasi 8 detik untuk keripik tempe, iklan produk bersih.',
  negative_prompt: 'tanpa teks di layar, tanpa watermark',
  shot_list: [
    { index: 1, seconds: 3, beat: 'Pembuka', shot: 'produk penuh dalam bingkai', camera: 'kamera mendekat pelan ke produk', action: 'produk bergerak sedikit', light: 'lampu lembut dari atas' },
    { index: 2, seconds: 5, beat: 'Ajakan', shot: 'detail keripik', camera: 'close-up detail tekstur', action: 'satu gerakan jelas saja', light: 'lampu lembut dari atas' },
  ],
  settings: { model: 'veo3', aspect_ratio: '9:16', duration_seconds: 8, resolution: '1080x1920', audio: true, sweet_spot: '4–8 s' },
  tips: ['Veo 3 paling suka satu paragraf mengalir.'],
  kind: 'video',
  source: 'model',
  model_name: 'DeepSeek V4.1 Flash',
};

/** The image-kind answer: no shot plan, no settings, no negative prompt. */
const imageAnswer = {
  ...answer,
  prompt: 'Komposisi 9:16 iklan produk untuk keripik tempe, latar tidak ramai.',
  negative_prompt: '',
  shot_list: [],
  settings: null,
  tips: ['Sebut satu subjek utama saja.'],
  kind: 'image',
  source: 'template',
  model_name: null,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PromptGenerator />
    </QueryClientProvider>,
  );
}

const stubFetch = (payload: unknown = answer) => {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input).replace(/^.*\/api\/v1/, '').split('?')[0] ?? '';
      calls.push({ path, body: JSON.parse(String(init?.body ?? '{}')) });
      return res(200, { status: 'success', message: 'ok', data: payload });
    }),
  );
  return calls;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PromptGenerator', () => {
  it('keeps the button disabled until the brief has something in it', () => {
    stubFetch();
    renderPage();
    const button = screen.getByRole('button', { name: /Buat Prompt$/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Produk atau acara/), { target: { value: 'tem' } });
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Produk atau acara/), { target: { value: 'keripik tempe renyah' } });
    expect(button.disabled).toBe(false);
  });

  it('sends the chosen kind, model and duration, then shows the prompt and the shot list', async () => {
    const calls = stubFetch();
    renderPage();
    fireEvent.change(screen.getByLabelText(/Produk atau acara/), { target: { value: 'keripik tempe renyah 250 gram' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sora 2/ }));
    fireEvent.click(screen.getByRole('button', { name: /^15s$/ }));
    fireEvent.click(screen.getByRole('button', { name: /Buat Prompt$/ }));

    await screen.findByText(/Sebuah video 9:16 berdurasi 8 detik/);
    const body = calls.find((c) => c.path === '/prompts/generate')!.body;
    expect(body).toMatchObject({ brief: 'keripik tempe renyah 250 gram', kind: 'video', model: 'sora2', duration_seconds: 15, aspect: '9:16', language: 'id' });

    expect(screen.getByText(/tanpa teks di layar/)).toBeTruthy();
    expect(screen.getByText(/Pembuka/)).toBeTruthy();
    expect(screen.getByText(/Veo 3 paling suka satu paragraf/)).toBeTruthy();
    expect(screen.getByText(/ditulis DeepSeek V4.1 Flash/)).toBeTruthy();
  });

  it('drops the video-only controls for an image prompt and hides the empty shot plan', async () => {
    const calls = stubFetch(imageAnswer);
    renderPage();
    fireEvent.change(screen.getByLabelText(/Produk atau acara/), { target: { value: 'keripik tempe renyah 250 gram' } });
    fireEvent.click(screen.getByRole('button', { name: /^Gambar/ }));
    expect(screen.queryByRole('button', { name: /^Veo 3/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^15s$/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Buat Prompt$/ }));
    await screen.findByText(/Komposisi 9:16 iklan produk/);
    const body = calls.find((c) => c.path === '/prompts/generate')!.body;
    expect(body).toMatchObject({ kind: 'image' });
    expect(screen.queryByText(/Rencana shot/)).toBeNull();
    expect(screen.getByText(/template bawaan/)).toBeTruthy();
  });

  it('shows the server message when the prompt is refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        res(422, {
          status: 'error',
          message: 'Konten melanggar kebijakan penggunaan',
          error_code: 'CONTENT_POLICY_VIOLATION',
          errors: [{ field: 'brief', message: 'Mengandung istilah yang tidak diizinkan' }],
        }),
      ),
    );
    renderPage();
    fireEvent.change(screen.getByLabelText(/Produk atau acara/), { target: { value: 'sesuatu yang dilarang' } });
    fireEvent.click(screen.getByRole('button', { name: /Buat Prompt$/ }));
    // The client maps CONTENT_POLICY_VIOLATION to its own Indonesian sentence.
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('tidak diizinkan'));
  });
});
