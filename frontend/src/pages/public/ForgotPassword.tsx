import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { Loader2, Mail } from 'lucide-react';
import { forgotPassword, passwordResetAvailability } from '../../api/auth';
import { getErrorMessage } from '../../api/errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPassword: React.FC = () => {
  const location = useLocation();
  const initialEmail = (location.state as { email?: unknown } | null)?.email;
  const [email, setEmail] = useState(typeof initialEmail === 'string' ? initialEmail : '');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const availability = useQuery({
    queryKey: ['password-reset-availability'],
    queryFn: passwordResetAvailability,
    retry: false,
    staleTime: 60_000,
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const address = email.trim();
    if (!EMAIL_RE.test(address)) return setError('Masukkan alamat email yang valid.');
    setError('');
    setBusy(true);
    try {
      await forgotPassword(address);
      setSent(true);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page min-h-[72vh] flex items-center justify-center px-4 sm:px-6 py-10 bg-[#f6f7f8]">
      <section className="auth-card w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#203B5D] flex items-center justify-center"><Mail size={22} aria-hidden="true" /></div>
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Atur ulang kata sandi</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Masukkan email akun Anda. Jika terdaftar, kami akan mengirim tautan untuk membuat kata sandi baru.</p>
        </div>
        {availability.isLoading ? (
          <p role="status" className="text-sm text-slate-600">Memeriksa layanan email...</p>
        ) : !availability.data?.enabled ? (
          <p role="alert" className="text-sm text-slate-700">Layanan atur ulang kata sandi belum tersedia. Silakan hubungi pengelola akun.</p>
        ) : sent ? (
          <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-[#203B5D]">Jika email tersebut terdaftar, periksa kotak masuk dan folder Spam untuk tautan reset. Tautan berlaku sementara dan hanya bisa dipakai sekali.</p>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block mb-1.5 text-sm font-semibold text-[#0F172A]">Email akun</label>
              <input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@gmail.com" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#203B5D]" />
            </div>
            {error && <p role="alert" className="text-sm text-orange-700">{error}</p>}
            <button type="submit" disabled={busy} className="w-full min-h-12 rounded-xl bg-[#203B5D] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
              {busy && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
              {busy ? 'Mengirim...' : 'Kirim tautan reset'}
            </button>
          </form>
        )}
        <Link to="/login" className="inline-flex items-center text-sm font-semibold text-[#203B5D] hover:underline">Kembali ke halaman masuk</Link>
      </section>
    </div>
  );
};
