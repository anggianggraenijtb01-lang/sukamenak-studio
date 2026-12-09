import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import { AuthProvider } from './auth/AuthProvider';
import { RequireRole } from './auth/guards';
import { PublicLayout } from './layouts/PublicLayout';
import { CreatorLayout } from './layouts/CreatorLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { LandingPage } from './pages/public/LandingPage';
import { Login } from './pages/public/Login';
import { Register } from './pages/public/Register';
import { ForgotPassword } from './pages/public/ForgotPassword';
import { ResetPassword } from './pages/public/ResetPassword';
import { PrivacyPolicy } from './pages/public/PrivacyPolicy';
import { TermsOfService } from './pages/public/TermsOfService';

/**
 * Every signed-in page is loaded on demand: the landing page carried the creator studio, the prompt
 * advisor and all twelve admin screens in one bundle, which a first-time visitor never opens.
 * The public entry points stay eager — they are what the first paint needs.
 */
const named = <T extends Record<string, unknown>, K extends keyof T>(loader: () => Promise<T>, key: K) =>
  lazy(() => loader().then((module) => ({ default: module[key] as React.ComponentType })));

const CreatorDashboard = named(() => import('./pages/creator/Dashboard'), 'Dashboard');
const StudioGenerator = named(() => import('./pages/creator/StudioGenerator'), 'StudioGenerator');
const PromptGenerator = named(() => import('./pages/creator/PromptGenerator'), 'PromptGenerator');
const Gallery = named(() => import('./pages/creator/Gallery'), 'Gallery');
const HistoryPage = named(() => import('./pages/creator/HistoryPage'), 'HistoryPage');
const ProfilePage = named(() => import('./pages/creator/ProfilePage'), 'ProfilePage');
const Advisor = named(() => import('./pages/creator/Advisor'), 'Advisor');
const Tutorials = named(() => import('./pages/creator/Tutorials'), 'Tutorials');
const AdminDashboard = named(() => import('./pages/admin/AdminDashboard'), 'AdminDashboard');
const AdminUsers = named(() => import('./pages/admin/AdminUsers'), 'AdminUsers');
const ModelManager = named(() => import('./pages/admin/ModelManager'), 'ModelManager');
const CorePromptManager = named(() => import('./pages/admin/CorePromptManager'), 'CorePromptManager');
const AdminTemplates = named(() => import('./pages/admin/AdminTemplates'), 'AdminTemplates');
const AdminReferences = named(() => import('./pages/admin/AdminReferences'), 'AdminReferences');
const AdminCuration = named(() => import('./pages/admin/AdminCuration'), 'AdminCuration');
const AdminLogs = named(() => import('./pages/admin/AdminLogs'), 'AdminLogs');
const AdminAudit = named(() => import('./pages/admin/AdminAudit'), 'AdminAudit');
const AdminPolicy = named(() => import('./pages/admin/AdminPolicy'), 'AdminPolicy');
const AdminSettings = named(() => import('./pages/admin/AdminSettings'), 'AdminSettings');
const AdminProfile = named(() => import('./pages/admin/AdminProfile'), 'AdminProfile');

/** One line of text, no spinner: a chunk that arrives in 50 ms should not flash a loading state. */
const PageFallback: React.FC = () => (
  <div role="status" className="min-h-[50vh] flex items-center justify-center text-xs font-semibold text-slate-500">
    Memuat halaman...
  </div>
);

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
            {/* 1. LAYOUT 1 - PINTU MASUK PUBLIK & AUTENTIKASI (#F8FAFC) */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privasi" element={<PrivacyPolicy />} />
              <Route path="/syarat" element={<TermsOfService />} />
            </Route>

            {/* 2. LAYOUT 2 - HALAMAN CREATOR / USER (#F8FAFC): semua pengguna yang sudah masuk (admin juga boleh) */}
            <Route element={<RequireRole role="creator" />}>
              <Route path="/creator" element={<CreatorLayout />}>
                <Route index element={<Navigate to="/creator/dashboard" replace />} />
                <Route path="dashboard" element={<CreatorDashboard />} />
                <Route path="studio" element={<StudioGenerator />} />
                <Route path="prompt-generator" element={<PromptGenerator />} />
                {/* The old video-prompt link is in shared bookmarks and screenshots; keep it working. */}
                <Route path="video-prompt" element={<Navigate to="/creator/prompt-generator" replace />} />
                <Route path="gallery" element={<Gallery />} />
                <Route path="templates" element={<Navigate to="/creator/gallery" replace />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="advisor" element={<Advisor />} />
                <Route path="tutorials" element={<Tutorials />} />
                <Route path="tutorials/:slug" element={<Tutorials />} />
                <Route path="education" element={<Navigate to="/creator/tutorials" replace />} />
              </Route>
            </Route>

            {/* 3. LAYOUT 3 - PANEL CONTROL ADMIN / OPERATOR (#F8FAFC / #0F172A): hanya admin, creator mendapat 403 */}
            <Route element={<RequireRole role="admin" />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="models" element={<ModelManager />} />
                <Route path="core-prompt" element={<CorePromptManager />} />
                <Route path="templates" element={<AdminTemplates />} />
                <Route path="references" element={<AdminReferences />} />
                <Route path="curation" element={<AdminCuration />} />
                <Route path="logs" element={<AdminLogs />} />
                <Route path="audit" element={<AdminAudit />} />
                <Route path="policy" element={<AdminPolicy />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="profile" element={<AdminProfile />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
