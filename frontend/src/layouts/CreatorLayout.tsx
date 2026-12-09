import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  type LucideIcon, BookOpen, ChevronDown, Clapperboard, FolderOpen, Grid2X2, Home,
  Lightbulb, LogOut, Menu, PenLine, User, X,
} from 'lucide-react';
import { useAuth, useMe } from '../auth/AuthProvider';
import { LogoIcon } from '../components/common/Logo';
import { UserAvatar } from '../components/common/UserAvatar';
import { StudioDraftProvider } from '../components/creator/StudioDraft';

const primary = [
  { to: '/creator/dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: Home },
  { to: '/creator/gallery', label: 'Katalog Desain', mobileLabel: 'Katalog', icon: Grid2X2 },
  { to: '/creator/studio', label: 'Buat Gambar', mobileLabel: 'Buat', icon: PenLine },
  { to: '/creator/history', label: 'My Assets', mobileLabel: 'Aset', icon: FolderOpen },
];

const more = [
  { to: '/creator/prompt-generator', label: 'Prompt Generator', icon: Clapperboard },
  { to: '/creator/advisor', label: 'Perapi Prompt', icon: Lightbulb },
  { to: '/creator/tutorials', label: 'Panduan', icon: BookOpen },
  { to: '/creator/profile', label: 'Profil Saya', icon: User },
];

export const CreatorLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { data: me } = useMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const displayName = user?.name ?? 'Akun saya';

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(`${to}/`);
  const navItem = (item: { to: string; label: string; mobileLabel?: string; icon: LucideIcon }, mobile = false) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMenuOpen(false)}
        aria-current={isActive(item.to) ? 'page' : undefined}
        className={mobile
          ? `creator-mobile-link ${isActive(item.to) ? 'is-active' : ''}`
          : `creator-side-link ${isActive(item.to) ? 'is-active' : ''}`}
      >
        <Icon size={mobile ? 21 : 19} strokeWidth={1.8} aria-hidden="true" />
        <span>{mobile ? item.mobileLabel ?? item.label : item.label}</span>
      </Link>
    );
  };

  const signOut = async () => {
    setAccountOpen(false);
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="creator-shell">
      <header className="creator-header">
        <Link to="/creator/dashboard" className="creator-brand" aria-label="Sukamenak Studio, buka dashboard">
          <LogoIcon className="h-8 w-8" />
          <span>Sukamenak <strong>Studio</strong></span>
        </Link>
        <div className="creator-header-actions">
          {me?.usage && !isActive('/creator/dashboard') && <span className="creator-usage" aria-label={`Sisa kuota ${me.usage.remaining_today} dari ${me.usage.daily_limit}`}>
            <span className="creator-usage-full">{me.usage.remaining_today} dari {me.usage.daily_limit} gambar tersisa</span>
            <span className="creator-usage-compact">Sisa {me.usage.remaining_today}/{me.usage.daily_limit}</span>
          </span>}
          <div className="relative">
            <button type="button" className="creator-account" aria-expanded={accountOpen} aria-label={`Menu akun ${displayName}`} onClick={() => setAccountOpen((open) => !open)}>
              <UserAvatar name={displayName} avatarUrl={user?.avatar_url} className="h-8 w-8 rounded-full bg-blue-50 text-blue-700 text-xs" />
              <span className="creator-account-name">{displayName}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {accountOpen && <div className="creator-account-menu">
              <Link to="/creator/profile" onClick={() => setAccountOpen(false)}><User size={17} /> Profil Saya</Link>
              <button type="button" onClick={signOut}><LogOut size={17} /> Keluar</button>
            </div>}
          </div>
        </div>
      </header>

      <div className="creator-workspace">
        <aside className="creator-sidebar" aria-label="Navigasi creator">
          <div className="creator-sidebar-group">
            <span className="creator-sidebar-heading">RUANG KERJA</span>
            {primary.map((item) => navItem(item))}
          </div>
          <div className="creator-sidebar-group">
            <span className="creator-sidebar-heading">BANTUAN & ALAT</span>
            {more.map((item) => navItem(item))}
          </div>
        </aside>
        <main className="creator-main" id="main-content">
          <div className="creator-content"><StudioDraftProvider key={user?.id}><Outlet /></StudioDraftProvider></div>
          <footer className="creator-footer">
            <span>© 2026 Sukamenak Studio</span>
            <nav aria-label="Informasi hukum"><Link to="/privasi">Privasi</Link><Link to="/syarat">Syarat layanan</Link></nav>
          </footer>
        </main>
      </div>

      <nav className="creator-mobile-nav" aria-label="Navigasi utama">
        {primary.map((item) => navItem(item, true))}
        <button type="button" className={`creator-mobile-link ${menuOpen ? 'is-active' : ''}`} onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="creator-more-menu">
          {menuOpen ? <X size={21} strokeWidth={1.8} /> : <Menu size={21} strokeWidth={1.8} />}
          <span>Lainnya</span>
        </button>
      </nav>
      {menuOpen && <div className="creator-mobile-overlay" id="creator-more-menu">
        <button type="button" className="creator-overlay-backdrop" onClick={() => setMenuOpen(false)} aria-label="Tutup menu" />
        <div className="creator-more-panel">
          <h2>Menu lainnya</h2>
          {more.map((item) => navItem(item))}
        </div>
      </div>}
    </div>
  );
};

export default CreatorLayout;
