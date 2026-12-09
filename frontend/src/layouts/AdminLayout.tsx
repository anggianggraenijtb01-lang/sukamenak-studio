import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { LogoIcon } from '../components/common/Logo';
import {
  Activity,
  Users,
  Cpu,
  ShieldAlert,
  Layers,
  FolderArchive,
  Award,
  Terminal,
  FileCheck,
  Sliders,
  LogOut,
  ChevronDown,
  User,
  ScrollText,
  Menu,
  X,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const displayName = user?.name ?? '';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'A';
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  useEffect(() => {
    if (!showMobileMenu) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setShowMobileMenu(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showMobileMenu]);
  // Standard Admin Navigation Menus (Consistent rows)
  const adminMenus = [
    { to: '/admin/dashboard', label: 'Dashboard Analitik', icon: Activity },
    { to: '/admin/users', label: 'Manajemen Pengguna', icon: Users },
    { to: '/admin/models', label: 'Model LLM', icon: Cpu },
    { to: '/admin/core-prompt', label: 'Core Prompt Engine', icon: ShieldAlert },
    { to: '/admin/templates', label: 'Template & Slot', icon: Layers },
    { to: '/admin/references', label: 'Library Referensi', icon: FolderArchive },
    { to: '/admin/curation', label: 'Kurasi Galeri', icon: Award },
    { to: '/admin/logs', label: 'Log & Trace Generasi', icon: Terminal },
    { to: '/admin/audit', label: 'Audit Log Admin', icon: ScrollText },
    { to: '/admin/policy', label: 'Content Policy', icon: FileCheck },
    { to: '/admin/settings', label: 'Pengaturan Global', icon: Sliders },
    { to: '/admin/profile', label: 'Profil Admin', icon: User },
  ];
  const mobileMenus = [adminMenus[0], adminMenus[1], adminMenus[4], adminMenus[2]];
  const moreMenus = adminMenus.filter((item) => !mobileMenus.some((mobile) => mobile.to === item.to));
  const moreActive = moreMenus.some((item) => item.to === location.pathname);

  const handleAdminLogout = async () => {
    setShowAdminMenu(false);
    await logout();
    navigate('/login', { replace: true });
  };

  // Access is enforced by <RequireRole role="admin"> in App.tsx: this layout only ever renders for a signed-in admin.
  // ─────────────────────────────────────────────────────────────
  // HALAMAN OPERATOR ADMIN AKTIF (STANDARDIZED MINIMALIST HEADER)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="admin-shell min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] selection:bg-[#203B5D] selection:text-white">
      
      {/* ─────────────────────────────────────────────────────────────
          1. GLOBAL TOP NAVBAR (STANDARDIZED MINIMALIST HEADER)
          - Left: Crisp 'Sukamenak Studio' wordmark with geometric Royal Blue glyph emblem.
          - Middle: Wide, clean negative space (Completely empty).
          - Right: Circular avatar (initial) with the signed-in admin's name.
      ───────────────────────────────────────────────────────────── */}
      <header className="admin-header sticky top-0 z-40 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-2 shadow-2xs">
        
        {/* Left: Crisp 'Sukamenak Studio' wordmark */}
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 select-none group">
            <LogoIcon className="w-9 h-9 group-hover:scale-105 transition-transform" />
            <div className="leading-tight">
              <span className="font-black text-base sm:text-xl tracking-tight text-[#0F172A]">
                Sukamenak <span className="text-[#203B5D]">Studio</span>
              </span>
            </div>
          </Link>
          <span className="admin-brand-badge ml-0 sm:ml-2 px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
            ADMIN
          </span>
        </div>

        {/* Middle: Wide clean negative space */}
        <div className="flex-1" />

        {/* Right: Circular avatar (initial) with the signed-in admin's name */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAdminMenu(!showAdminMenu)}
            aria-haspopup="menu"
            aria-label={`Menu akun ${displayName}`}
            aria-expanded={showAdminMenu}
            className="flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#203B5D] shadow-xs hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white flex items-center justify-center text-xs font-black" aria-hidden="true">
              {initial}
            </div>
            <span className="hidden sm:inline text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#203B5D] transition-colors">
              {displayName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#203B5D] transition-colors" />
          </button>

          {showAdminMenu && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-50">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <div className="text-xs font-black text-[#0F172A]">{displayName}</div>
                <div className="text-[11px] text-[#64748B] truncate">{user?.email}</div>
              </div>
              <Link
                to="/admin/profile"
                onClick={() => setShowAdminMenu(false)}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#203B5D] rounded-xl transition-colors"
              >
                <User className="w-4 h-4 text-[#203B5D]" />
                <span>Profil Admin</span>
              </Link>
              
              <button
                type="button"
                onClick={handleAdminLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer text-left"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. WORKSPACE BODY: SIDEBAR FLUSH ATTACHED (TOUCHING HEADER & FOOTER)
          - Tidak ngambang (attached edge-to-edge from header to footer)
          - Border-r divider continuous
      ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex">
        
        {/* Left Sidebar Dock (Attached flush to header & footer) */}
        <aside className="w-64 shrink-0 bg-white border-r border-[#CBD5E1] py-6 px-3.5 hidden lg:flex flex-col">
          <div className="space-y-1 flex-1">
            {adminMenus.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`h-11 px-3.5 rounded-xl flex items-center gap-3 text-xs sm:text-sm font-bold transition-all duration-200 select-none ${
                    isActive
                      ? 'bg-[#203B5D] text-white shadow-md shadow-blue-600/25'
                      : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#203B5D]'
                  }`}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </aside>

        {/* Main Content Area (Scaled down 10% for high density) */}
        <main className="admin-main flex-1 min-w-0 p-6 lg:p-8 bg-[#F8FAFC]" >
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#dce3e9] bg-white px-6 lg:px-8 py-4 text-xs text-[#526478]">
        <span>© 2026 Sukamenak Studio · Panel Admin</span>
        <nav aria-label="Informasi hukum" className="flex gap-5">
          <Link to="/privasi" className="hover:text-[#203B5D]">Privasi</Link>
          <Link to="/syarat" className="hover:text-[#203B5D]">Syarat layanan</Link>
        </nav>
      </footer>

      <nav className="admin-mobile-nav" aria-label="Navigasi utama admin">
        {mobileMenus.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return <Link key={item.to} to={item.to} onClick={() => setShowMobileMenu(false)} className={`admin-mobile-link ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
            <Icon size={21} strokeWidth={1.8} aria-hidden="true" /><span>{item.to === '/admin/dashboard' ? 'Home' : item.to === '/admin/users' ? 'Pengguna' : item.to === '/admin/templates' ? 'Template' : 'Model'}</span>
          </Link>;
        })}
        <button type="button" className={`admin-mobile-link ${showMobileMenu || moreActive ? 'is-active' : ''}`} aria-expanded={showMobileMenu} aria-controls="admin-more-menu" onClick={() => setShowMobileMenu((open) => !open)}>
          {showMobileMenu ? <X size={21} strokeWidth={1.8} aria-hidden="true" /> : <Menu size={21} strokeWidth={1.8} aria-hidden="true" />}<span>Lainnya</span>
        </button>
      </nav>
      {showMobileMenu && <div className="admin-mobile-overlay" id="admin-more-menu">
        <button type="button" className="admin-mobile-backdrop" onClick={() => setShowMobileMenu(false)} aria-label="Tutup menu lainnya" />
        <div className="admin-mobile-panel">
          <h2>Menu admin lainnya</h2>
          {moreMenus.map((item) => {
            const Icon = item.icon;
            return <Link key={item.to} to={item.to} onClick={() => setShowMobileMenu(false)} className={location.pathname === item.to ? 'is-active' : ''}>
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span>
            </Link>;
          })}
        </div>
      </div>}

    </div>
  );
};
export default AdminLayout;
