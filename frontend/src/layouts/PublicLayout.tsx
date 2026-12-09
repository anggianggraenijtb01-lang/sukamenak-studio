import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { LogoIcon } from '../components/common/Logo';
import { homePathForRole, useAuth } from '../auth/AuthProvider';

export const PublicLayout: React.FC = () => {
  // Signed-in visitors kept seeing "Masuk" on the landing page, which is wrong and confusing.
  const { user, status } = useAuth();
  const signedIn = status === 'authenticated' && user !== null;
  const { pathname } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password' || pathname === '/reset-password';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (window.location.pathname === '/') {
      e.preventDefault();
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        window.history.pushState(null, '', `#${id}`);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* 1. HEADER NAVIGASI (Clean Modern SaaS) */}
      <header className="public-header sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-2xs">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between gap-6">
          {/* Logo 'Sukamenak Studio' dengan HD Vector Logo (Electric Blue #203B5D) */}
          <div className="flex-1 flex justify-start">
            <Link to="/" className="inline-flex items-center gap-3 select-none group">
              <LogoIcon className="w-10 h-10 group-hover:scale-105 transition-transform" />
              <div className="leading-tight">
                <span className="public-wordmark font-extrabold text-xl tracking-tight text-[#0F172A]">
                  Sukamenak <span className="text-[#203B5D]">Studio</span>
                </span>
              </div>
            </Link>
          </div>

          {/* Menu Ringkas: 'Beranda', 'Layanan', 'Katalog Contoh', 'Cara Kerja', 'FAQ' */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#475569]">
            <a
              href="/#beranda"
              onClick={(e) => handleNavClick(e, 'beranda')}
              className="text-[#203B5D] font-bold hover:text-[#16304F] transition-colors cursor-pointer"
            >
              Beranda
            </a>
            <a
              href="/#layanan"
              onClick={(e) => handleNavClick(e, 'layanan')}
              className="hover:text-[#203B5D] transition-colors cursor-pointer"
            >
              Layanan
            </a>
            <a
              href="/#katalog-contoh"
              onClick={(e) => handleNavClick(e, 'katalog-contoh')}
              className="hover:text-[#203B5D] transition-colors cursor-pointer"
            >
              Katalog Contoh
            </a>
            <a
              href="/#cara-kerja"
              onClick={(e) => handleNavClick(e, 'cara-kerja')}
              className="hover:text-[#203B5D] transition-colors cursor-pointer"
            >
              Cara Kerja
            </a>
            <a
              href="/#faq"
              onClick={(e) => handleNavClick(e, 'faq')}
              className="hover:text-[#203B5D] transition-colors cursor-pointer"
            >
              FAQ
            </a>
          </nav>

          {/* Kolom kanan: tombol masuk (disembunyikan di login/daftar). Kolom tetap ada agar nav tetap di tengah. */}
          <div className="flex-1 flex items-center justify-end gap-3">
            {!isAuthPage && (
              <Link
                to={signedIn && user ? homePathForRole(user.role) : '/login'}
                className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-[#203B5D] hover:bg-[#16304F] shadow-sm transition-all"
              >
                {signedIn && user ? (user.role === 'admin' ? 'Panel Admin' : 'Buka Studio') : 'Masuk'}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {!isAuthPage && (
        <footer id="faq-footer" className="bg-[#17243A] text-white px-6 sm:px-8 py-8">
          <div className="max-w-7xl mx-auto grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <LogoIcon className="w-9 h-9" onDark />
                <span className="text-lg font-bold">Sukamenak Studio</span>
              </div>
              <p className="max-w-md text-sm text-slate-300">Studio visual untuk membantu usaha lokal membuat materi promosi.</p>
            </div>
            <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-300">
              <a href="/#beranda" onClick={(e) => handleNavClick(e, 'beranda')} className="hover:text-white">Beranda</a>
              <a href="/#faq" onClick={(e) => handleNavClick(e, 'faq')} className="hover:text-white">Tanya Jawab</a>
              <Link to="/privasi" className="hover:text-white">Privasi</Link>
              <Link to="/syarat" className="hover:text-white">Syarat layanan</Link>
            </nav>
          </div>
          <div className="max-w-7xl mx-auto mt-8 pt-4 border-t border-slate-700 text-xs text-slate-400">© 2026 Sukamenak Studio</div>
        </footer>
      )}
    </div>
  );
};
export default PublicLayout;
