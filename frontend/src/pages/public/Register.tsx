import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Lock, Mail, User, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth, homePathForRole } from '../../auth/AuthProvider';
import { getErrorMessage, isApiError } from '../../api/errors';

export const Register: React.FC = () => {
  const { user, status, register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Signed in (including right after registering): go to the role's home.
  if (status === 'authenticated' && user) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const local: Record<string, string> = {};
    if (!fullName.trim()) local.name = 'Wajib diisi';
    if (!email.trim()) local.email = 'Wajib diisi';
    if (!password) local.password = 'Wajib diisi';
    setFieldErrors(local);
    if (Object.keys(local).length > 0) return;

    setSubmitting(true);
    try {
      // Only name, email and password are sent. The server always creates a creator account.
      await register({ name: fullName.trim(), email: email.trim(), password });
    } catch (err) {
      if (isApiError(err)) {
        const fields = { ...err.fieldErrors };
        // An already registered email belongs under the email field.
        if (err.code === 'EMAIL_EXISTS') fields.email = err.message;
        setFieldErrors(fields);
        // Field-level problems are shown next to the fields; anything else goes in the banner.
        setErrorMsg(Object.keys(fields).length > 0 ? '' : err.message);
      } else {
        setErrorMsg(getErrorMessage(err));
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page min-h-[72vh] flex items-center justify-center px-4 sm:px-6 py-10 bg-[#f6f7f8]">
      {/* 2-Column Split Card Container (Kompak & Serasi dengan Halaman Login) */}
      <div className="auth-card auth-split w-full max-w-3xl bg-white rounded-3xl border border-[#E2E8F0] shadow-xl shadow-slate-900/10 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        
        {/* ═══════════════════════════════════════════════════════════════════
            KOLOM KIRI: WELCOME + ILUSTRASI (PANEL PUTIH, FRAME NAVY)
        ═══════════════════════════════════════════════════════════════════ */}
        <div className="relative bg-white p-6 sm:p-8 flex flex-col justify-center items-center text-center overflow-hidden min-h-[260px] md:min-h-[460px]">
          {/* Ilustrasi + Teks Sambutan (tanpa bingkai) */}
          <div className="relative z-10 flex flex-col items-center gap-6">
            <img
              src="/product-presentation.gif"
              alt="Ilustrasi membuat konten promosi produk"
              className="w-full max-w-[300px] h-auto"
            />
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight leading-tight">
                Daftar Akun Baru
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed max-w-xs mx-auto font-normal">
                Mulai buat materi promosi dan katalog produk berkualitas studio.
              </p>
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════
            KOLOM KANAN: FORM REGISTRASI
        ═══════════════════════════════════════════════════════════════════ */}
        <div className="bg-white p-6 sm:p-8 flex flex-col justify-center">
          
          {/* Header Form */}
          <div className="mb-5">
            <h1 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              Buat Akun
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 leading-relaxed font-normal">
              Isi data singkat berikut untuk memulai.
            </p>
          </div>

          {/* Form Utama */}
          <form onSubmit={handleRegister} noValidate className="space-y-3.5">
            
            {/* Field 1: Nama Lengkap */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Nama Lengkap
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B]">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full pl-10 pr-4 py-2 sm:py-2.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#203B5D] focus:border-[#203B5D] transition-all"
                />
              </div>
              {fieldErrors.name && <p className="mt-1 text-[11px] font-semibold text-[#EA580C]">{fieldErrors.name}</p>}
            </div>

            {/* Field 2: Alamat Email */}
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Alamat Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2 sm:py-2.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#203B5D] focus:border-[#203B5D] transition-all"
                />
              </div>
              {fieldErrors.email && <p className="mt-1 text-[11px] font-semibold text-[#EA580C]">{fieldErrors.email}</p>}
            </div>

            {/* Field 4: Kata Sandi */}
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
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full pl-10 pr-10 py-2 sm:py-2.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#203B5D] focus:border-[#203B5D] transition-all"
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

            {errorMsg && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-[#EA580C] font-semibold">
                {errorMsg}
              </div>
            )}

            <p className="text-[11px] text-[#64748B] leading-relaxed">
              Dengan mendaftar, Anda menyetujui{' '}
              <Link to="/syarat" target="_blank" rel="noopener noreferrer" className="font-bold text-[#203B5D] hover:underline">
                Syarat Layanan
              </Link>{' '}
              dan memahami{' '}
              <Link to="/privasi" target="_blank" rel="noopener noreferrer" className="font-bold text-[#203B5D] hover:underline">
                Kebijakan Privasi
              </Link>{' '}
              kami.
            </p>

            {/* Tombol Aksi Utama: Daftar Sekarang → */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 sm:py-3.5 rounded-full bg-[#203B5D] hover:bg-[#16304F] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-700/25 transition-all hover:shadow-xl hover:shadow-blue-700/35 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer mt-1 disabled:opacity-70 disabled:pointer-events-none"
            >
              <span>{submitting ? 'Memproses...' : 'Daftar Sekarang'}</span>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Tautan Masuk ke Akun Lama */}
          <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] text-center">
            <p className="text-xs text-[#64748B]">
              Sudah punya akun?{' '}
              <Link to="/login" className="font-extrabold text-[#203B5D] hover:underline">
                Masuk di sini
              </Link>
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
