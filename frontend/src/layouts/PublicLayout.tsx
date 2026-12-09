import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Mail, Instagram } from 'lucide-react';
import { LogoIcon } from '../components/common/Logo';
import { homePathForRole, useAuth } from '../auth/AuthProvider';

export const PublicLayout: React.FC = () => {
  // Signed-in visitors kept seeing "Masuk" on the landing page, which is wrong and confusing.
  const { user, status } = useAuth();
  const signedIn = status === 'authenticated' && user !== null;
  const { pathname } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/register';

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
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-2xs">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between gap-6">
          {/* Logo 'Sukamenak Studio' dengan HD Vector Logo (Electric Blue #203B5D) */}
          <div className="flex-1 flex justify-start">
            <Link to="/" className="inline-flex items-center gap-3 select-none group">
              <LogoIcon className="w-10 h-10 group-hover:scale-105 transition-transform" color="#203B5D" />
              <div className="leading-tight">
                <span className="font-extrabold text-xl tracking-tight text-[#0F172A]">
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

      {/* ─────────────────────────────────────────────────────────────
          4. EXACT LANDING PAGE TOP-CURVED FOOTER:
          - Deep Slate Navy (#0F172A) with prominent curved top border (rounded-t-[2.25rem])
          - Balanced 3-column micro layout
      ───────────────────────────────────────────────────────────── */}
      <footer id="faq-footer" className="mt-0 bg-[#17243A] text-white border-t border-slate-800 pt-8 pb-6 px-6 sm:px-8 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-10">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-800">
            {/* Column 1 (Branding & Identity) */}
            <div className="md:col-span-5 space-y-3.5">
              <div className="flex items-center gap-2.5">
                <LogoIcon className="w-9 h-9" color="#FFFFFF" stroke="#203B5D" />
                <span className="text-xl font-black text-white tracking-tight">
                  Sukamenak <span className="text-white">Studio</span>
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-sm font-normal">
                Platform studio visual modern untuk membantu promosi produk UMKM secara mandiri, praktis, dan profesional.
              </p>

              <div className="pt-1 flex items-center gap-3.5 max-w-md">
                <img
                  src="/logo-kabupaten-bandung.png"
                  alt="Lambang Kabupaten Bandung"
                  className="w-10 h-10 object-contain shrink-0 drop-shadow-sm"
                />
                <div className="leading-snug">
                  <div className="text-xs font-extrabold text-white tracking-wide">
                    Desa Sukamenak
                  </div>
                  <div className="text-xs text-slate-400 font-medium mt-0.5">
                    Jl. Sukamenak No. 137, Kec. Margahayu, Kab. Bandung, Jawa Barat 40227
                  </div>
                </div>
              </div>
            </div>

            {/* Column 2 (Quick Navigation) */}
            <div className="md:col-span-3 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
                NAVIGASI RINGKAS
              </h4>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                <li>
                  <a
                    href="/#beranda"
                    onClick={(e) => handleNavClick(e, 'beranda')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Beranda
                  </a>
                </li>
                <li>
                  <a
                    href="/#layanan"
                    onClick={(e) => handleNavClick(e, 'layanan')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Layanan
                  </a>
                </li>
                <li>
                  <Link to="/creator/gallery" className="hover:text-white transition-colors">
                    Galeri Template
                  </Link>
                </li>
                <li>
                  <a
                    href="/#faq"
                    onClick={(e) => handleNavClick(e, 'faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Tanya Jawab (FAQ)
                  </a>
                </li>
                <li>
                  <Link to="/creator/tutorials" className="hover:text-white transition-colors">
                    Panduan
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3 (Direct Contact Channels) */}
            <div className="md:col-span-4 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
                HUBUNGI KAMI
              </h4>
              <div className="flex flex-col gap-2.5 text-xs text-slate-300">
                <a
                  href="mailto:kontak@sukamenak.org"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-slate-700 transition-colors w-fit"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-300" />
                  <span>Email: <strong className="text-white">kontak@sukamenak.org</strong></span>
                </a>
                <a
                  href="https://instagram.com/sukamenak.studio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-slate-700 transition-colors w-fit"
                >
                  <Instagram className="w-3.5 h-3.5 text-slate-300" />
                  <span>Instagram: <strong className="text-white">@sukamenak.studio</strong></span>
                </a>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Divider */}
          <div className="text-center text-xs text-slate-400 font-normal">
            &copy; 2026 Sukamenak Studio. Bebas Biaya untuk Kemajuan Bersama.
          </div>
        </div>
      </footer>
    </div>
  );
};
export default PublicLayout;
