import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Lock, ArrowRight, Eye, EyeOff, User, Loader2 } from 'lucide-react';
import { useAuth, homePathForRole } from '../../auth/AuthProvider';
import { loginWithGoogle, passwordResetAvailability } from '../../api/auth';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { getErrorMessage, isApiError } from '../../api/errors';
import type { Role } from '../../api/types';

/**
 * Where to go after signing in: the page the visitor came from, if their role may open it, else their home.
 *
 * The `from` state is written by the route guards and survives on the `/login` entry for as long as the tab
 * is open, so it can belong to a *previous* user of the same browser. It is therefore only honoured when it
 * matches the role that just signed in: an admin never lands on a creator page and a creator never lands on
 * an admin page.
 */
export function pickRedirect(from: unknown, role: Role): string {
  const path =
    typeof from === 'object' && from !== null && typeof (from as { pathname?: unknown }).pathname === 'string'
      ? ((from as { pathname: string; search?: string; hash?: string }).pathname +
          ((from as { search?: string }).search ?? '') +
          ((from as { hash?: string }).hash ?? ''))
      : null;
  if (!path || path === '/login' || path === '/register' || !path.startsWith('/')) return homePathForRole(role);
  const inAdminArea = path === '/admin' || path.startsWith('/admin/');
  const inCreatorArea = path === '/creator' || path.startsWith('/creator/');
  if (inAdminArea) return role === 'admin' ? path : homePathForRole(role);
  if (inCreatorArea) return role === 'admin' ? homePathForRole(role) : path;
  return path;
}

export const Login: React.FC = () => {
  const { user, status, login, sessionNotice, clearSessionNotice } = useAuth();
  const location = useLocation();
  // A page can hand the login screen one sentence (for example "akun Anda telah dihapus").
  const locationNotice = (location.state as { notice?: unknown } | null)?.notice;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const resetAvailability = useQuery({ queryKey: ['password-reset-availability'], queryFn: passwordResetAvailability, retry: false, staleTime: 60_000 });

  // Already signed in (or just signed in): go to the page asked for, or to the role's home.
  if (status === 'authenticated' && user) {
    return <Navigate to={pickRedirect((location.state as { from?: unknown } | null)?.from, user.role)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    clearSessionNotice();

    const local: Record<string, string> = {};
    if (!email.trim()) local.email = 'Wajib diisi';
    if (!password) local.password = 'Wajib diisi';
    setFieldErrors(local);
    if (Object.keys(local).length > 0) return;

    setSubmitting(true);
    try {
      // One form serves both roles; the server decides the role and the redirect follows it.
      await login(email.trim(), password);
    } catch (err) {
      if (isApiError(err) && err.errors.length > 0) setFieldErrors(err.fieldErrors);
      setErrorMsg(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    if (submitting) return;
    setErrorMsg('');
    clearSessionNotice();
    setSubmitting(true);
    try {
      // The session lands in the auth layer, so the redirect below (status === 'authenticated') takes over.
      await loginWithGoogle(credential);
    } catch (err) {
      setErrorMsg(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page min-h-[72vh] flex items-center justify-center px-4 sm:px-6 py-10 bg-[#f6f7f8]">
      {/* 2-Column Split Card Container (Kompak, Proporsional, dan Bersih) */}
      <div className="auth-card auth-split w-full max-w-3xl bg-white rounded-3xl border border-[#E2E8F0] shadow-xl shadow-slate-900/10 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        
        {/* ═══════════════════════════════════════════════════════════════════
            KOLOM KIRI: WELCOME + ILUSTRASI (PANEL PUTIH, FRAME NAVY)
        ═══════════════════════════════════════════════════════════════════ */}
        <div className="relative bg-white p-6 sm:p-8 flex flex-col justify-center items-center text-center overflow-hidden min-h-[260px] md:min-h-[460px]">
          {/* Ilustrasi + Teks Sambutan (tanpa bingkai) */}
          <div className="relative z-10 flex flex-col items-center gap-6">
            <img
              src="/product-presentation.gif"
              alt="Ilustrasi presentasi produk"
              className="w-full max-w-[300px] h-auto"
            />
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight leading-tight">
                Selamat Datang!
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed max-w-xs mx-auto font-normal">
                Masuk untuk membuat poster promosi dan katalog produk usaha Anda.
              </p>
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════
            KOLOM KANAN: FORM MASUK (SIGN IN PANEL)
        ═══════════════════════════════════════════════════════════════════ */}
        <div className="bg-white p-6 sm:p-8 flex flex-col justify-center">
          
          {/* Header Form */}
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              Masuk ke Akun
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 leading-relaxed font-normal">
              Masukkan email dan kata sandi Anda.
            </p>
            {typeof locationNotice === 'string' && locationNotice !== '' && (
              <div role="status" className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                {locationNotice}
              </div>
            )}
          </div>

          {/* Form Utama */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            
            {/* Input 1: Email */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B]">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#203B5D] focus:border-[#203B5D] transition-all"
                />
              </div>
              {fieldErrors.email && <p className="mt-1 text-[11px] font-semibold text-[#EA580C]">{fieldErrors.email}</p>}
            </div>

            {/* Input 2: Kata Sandi */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#203B5D] focus:border-[#203B5D] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#203B5D] cursor-pointer"
                  title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="mt-1 text-[11px] font-semibold text-[#EA580C]">{fieldErrors.password}</p>}
            </div>

            {resetAvailability.data?.enabled && (
              <div className="flex justify-end">
                <Link to="/forgot-password" state={{ email: email.trim() }} className="text-sm font-semibold text-[#203B5D] hover:underline">Lupa kata sandi?</Link>
              </div>
            )}

            {/* Pesan Kesalahan jika ada */}
            {(errorMsg || sessionNotice) && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-[#EA580C] font-semibold"
              >
                {errorMsg || sessionNotice}
              </div>
            )}

            {/* Tombol Aksi Utama: Masuk → */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#203B5D] hover:bg-[#16304F] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-700/25 transition-all hover:shadow-xl hover:shadow-blue-700/35 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-70 disabled:pointer-events-none"
            >
              <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Masuk dengan Google — disembunyikan bila VITE_GOOGLE_CLIENT_ID kosong */}
          <GoogleSignInButton onCredential={handleGoogleCredential} />

          {/* Tautan Daftar Akun Baru */}
          <div className="mt-5 pt-4 border-t border-[#E2E8F0] text-center">
            <p className="text-xs text-[#64748B]">
              Belum punya akun?{' '}
              <Link to="/register" className="font-extrabold text-[#203B5D] hover:underline">
                Daftar Akun Baru
              </Link>
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};
