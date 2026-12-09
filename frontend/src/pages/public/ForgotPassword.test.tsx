import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ForgotPassword } from './ForgotPassword';

const response = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data: unknown) => response(200, { status: 'success', data });

function renderPage(enabled: boolean, sendStatus = 200) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/password-reset-availability')) return ok({ enabled });
    if (path.endsWith('/auth/forgot-password')) {
      return sendStatus === 200 ? ok({ sent: true }) : response(sendStatus, { status: 'error', error_code: 'MAIL_UNAVAILABLE' });
    }
    return response(404, { status: 'error', error_code: 'NOT_FOUND' });
  });
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes><Route path="/forgot-password" element={<ForgotPassword />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('ForgotPassword', () => {
  it('does not submit when mail is disabled', async () => {
    const fetchMock = renderPage(false);
    expect(await screen.findByText(/belum tersedia/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kirim tautan reset' })).toBeNull();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/auth/forgot-password'))).toBe(false);
  });

  it('validates email and shows a conditional confirmation after the request succeeds', async () => {
    const fetchMock = renderPage(true);
    const submit = await screen.findByRole('button', { name: 'Kirim tautan reset' });
    fireEvent.click(submit);
    expect(screen.getByRole('alert').textContent).toContain('valid');
    fireEvent.change(screen.getByLabelText('Email akun'), { target: { value: 'siti@gmail.com' } });
    fireEvent.click(submit);
    expect((await screen.findByRole('status')).textContent).toContain('Jika email tersebut terdaftar');
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/auth/forgot-password'))).toHaveLength(1);
  });

  it('does not show success when SMTP rejects delivery', async () => {
    renderPage(true, 503);
    fireEvent.change(await screen.findByLabelText('Email akun'), { target: { value: 'siti@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim tautan reset' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Email belum dapat dikirim');
  });
});
