import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { AuthProvider } from '../../auth/AuthProvider';
import { Login, pickRedirect } from './Login';

const user = { id: 'u1', email: 'siti@x.id', name: 'Siti', role: 'creator', last_login_at: null, created_at: '2026-01-01T00:00:00Z', avatar_url: null };
const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data: unknown) => res(200, { status: 'success', message: 'ok', data });
const pathOf = (input: RequestInfo | URL) => String(input).replace(/^.*\/api\/v1/, '').split('?')[0];

/** Anonymous visitor (no refresh cookie). */
function stubBackend(resetEnabled = false) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const path = pathOf(input);
    if (path === '/auth/refresh') return res(401, { status: 'error', message: 'x', error_code: 'UNAUTHORIZED' });
    if (path === '/auth/login') return ok({ user, access_token: 'tok', token_type: 'Bearer', expires_in: 3600 });
    if (path === '/auth/password-reset-availability') return ok({ enabled: resetEnabled });
    if (path === '/me') return ok({ user, usage: { date: '2026-11-14', daily_limit: 10, used_today: 0, in_flight: 0, remaining_today: 10 } });
    return res(404, { status: 'error', message: 'x', error_code: 'NOT_FOUND' });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderLogin() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/creator/dashboard" element={<div>CREATOR DASHBOARD</div>} />
            <Route path="/creator/studio" element={<div>CREATOR STUDIO</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  apiClient.clearSession();
  vi.unstubAllGlobals();
});

describe('Login', () => {
  it('lands a creator on the dashboard, not the studio', async () => {
    stubBackend();
    renderLogin();
    fireEvent.change(await screen.findByPlaceholderText('nama@email.com'), { target: { value: 'siti@x.id' } });
    fireEvent.change(screen.getByPlaceholderText('Masukkan kata sandi'), { target: { value: 'rahasia123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));
    await screen.findByText('CREATOR DASHBOARD');
    expect(screen.queryByText('CREATOR STUDIO')).toBeNull();
  });

  it('does not offer password reset while email delivery is unavailable', async () => {
    stubBackend();
    renderLogin();
    expect(screen.queryByRole('button', { name: 'Lupa kata sandi?' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Lupa kata sandi?' })).toBeNull();
  });

  it('shows the reset page link when mail is enabled', async () => {
    stubBackend(true);
    renderLogin();
    expect((await screen.findByRole('link', { name: 'Lupa kata sandi?' })).getAttribute('href')).toBe('/forgot-password');
  });
});

describe('pickRedirect', () => {
  it('honours a page from the same role area', () => {
    expect(pickRedirect({ pathname: '/creator/studio', search: '?mode=t2i' }, 'creator')).toBe('/creator/studio?mode=t2i');
    expect(pickRedirect({ pathname: '/admin/users' }, 'admin')).toBe('/admin/users');
  });

  it('ignores a page left behind by the previous user of the browser', () => {
    // A creator was on /creator/history, the session ended, an admin signs in on the same tab.
    expect(pickRedirect({ pathname: '/creator/history' }, 'admin')).toBe('/admin/dashboard');
    expect(pickRedirect({ pathname: '/admin/models' }, 'creator')).toBe('/creator/dashboard');
  });

  it('keeps public pages and falls back for nothing useful', () => {
    expect(pickRedirect({ pathname: '/galeri' }, 'creator')).toBe('/galeri');
    expect(pickRedirect(undefined, 'admin')).toBe('/admin/dashboard');
    expect(pickRedirect({ pathname: '/login' }, 'creator')).toBe('/creator/dashboard');
    expect(pickRedirect({ pathname: 'https://evil.test' }, 'creator')).toBe('/creator/dashboard');
  });
});
