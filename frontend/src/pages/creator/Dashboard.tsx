import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText, FolderOpen, Grid2X2, PenLine } from 'lucide-react';
import { useAuth, useMe } from '../../auth/AuthProvider';
import { listGenerations, listPrompts } from '../../api/creator';
import { queryKeys } from '../../api/queryKeys';
import type { MyGenerationsQuery } from '../../api/types';
import { generationTitle, imageSrc, relativeTime } from '../../components/creator/format';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/creator/StateViews';

const completedQuery: MyGenerationsQuery = { status: 'done', limit: 4, page: 1 };
const activityQuery: MyGenerationsQuery = { limit: 5, page: 1 };

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const me = useMe();
  const completed = useQuery({ queryKey: queryKeys.generations.list(completedQuery), queryFn: ({ signal }) => listGenerations(completedQuery, signal) });
  const activity = useQuery({ queryKey: queryKeys.generations.list(activityQuery), queryFn: ({ signal }) => listGenerations(activityQuery, signal) });
  const prompts = useQuery({ queryKey: queryKeys.prompts.list({ limit: 1, page: 1 }), queryFn: ({ signal }) => listPrompts({ limit: 1, page: 1 }, signal) });
  const firstName = (user?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const usage = me.data?.usage;
  const posters = (completed.data?.items ?? []).filter((item) => item.result_url);
  const latestPrompt = prompts.data?.items[0];

  return <div className="creator-dashboard">
    <section className="dashboard-intro">
      <div>
        <h1>Halo{firstName ? `, ${firstName}` : ''}.</h1>
        <p>Mulai dari katalog untuk memilih tampilan, atau jelaskan gambar yang ingin Anda buat.</p>
      </div>
      <div className="dashboard-quota" data-testid="quota-pill" aria-live="polite">
        <strong>{me.isLoading ? '…' : usage?.remaining_today ?? '—'}</strong>
        <span>gambar tersisa hari ini{usage ? ` dari ${usage.daily_limit}` : ''}</span>
      </div>
    </section>

    {usage && usage.remaining_today <= 0 && <p className="dashboard-notice" role="status">Jatah gambar hari ini sudah habis. Anda masih bisa membaca panduan dan menyiapkan prompt untuk besok.</p>}

    <section className="dashboard-actions" aria-label="Mulai bekerja">
      <Link to="/creator/gallery"><Grid2X2 size={23} strokeWidth={1.8} /><span><strong>Lihat Katalog Desain</strong><small>Pilih contoh tampilan yang paling cocok untuk usaha Anda.</small></span><ArrowRight size={18} /></Link>
      <Link to="/creator/studio"><PenLine size={23} strokeWidth={1.8} /><span><strong>Buat Gambar</strong><small>Tulis deskripsi produk, lalu periksa hasil sebelum membuat gambar.</small></span><ArrowRight size={18} /></Link>
    </section>

    <div className="dashboard-lower">
      <section className="dashboard-section" aria-labelledby="recent-heading">
        <div className="dashboard-section-head"><div><h2 id="recent-heading">Gambar terbaru</h2><p>Hasil yang sudah siap dilihat atau diunduh.</p></div><Link to="/creator/history">Semua aset <ArrowRight size={16} /></Link></div>
        {completed.isLoading ? <LoadingBlock label="Memuat gambar terbaru..." /> : completed.isError ? <ErrorBlock error={completed.error} onRetry={() => void completed.refetch()} title="Gambar tidak dapat dimuat" /> : posters.length === 0 ? <EmptyBlock title="Belum ada gambar" hint="Pilih desain di katalog atau mulai dari deskripsi Anda sendiri." /> :
          <div className="dashboard-image-grid">{posters.map((poster) => <Link to="/creator/history" key={poster.id} data-testid="recent-card" className="dashboard-image-item"><img src={imageSrc(poster.thumbnail_url ?? poster.result_url)} alt={generationTitle(poster)} loading="lazy" /><span>{generationTitle(poster)}</span></Link>)}</div>}
      </section>
      <div className="dashboard-side">
        <section className="dashboard-section" aria-labelledby="prompt-heading">
          <div className="dashboard-section-head"><h2 id="prompt-heading">Prompt terakhir</h2><Link to="/creator/advisor?tab=saved">Lihat semua <ArrowRight size={16} /></Link></div>
          {prompts.isLoading ? <LoadingBlock label="Memuat prompt..." /> : prompts.isError ? <ErrorBlock error={prompts.error} onRetry={() => void prompts.refetch()} title="Prompt tidak dapat dimuat" /> : latestPrompt ? <Link to="/creator/advisor?tab=saved" className="dashboard-text-link"><FileText size={19} /><span><strong>{latestPrompt.title}</strong><small>{latestPrompt.body}</small></span></Link> : <p className="dashboard-empty">Belum ada prompt tersimpan. Anda bisa menyimpan hasil dari Perapi Prompt.</p>}
        </section>
        <section className="dashboard-section" aria-labelledby="activity-heading">
          <div className="dashboard-section-head"><h2 id="activity-heading">Aktivitas terakhir</h2><Link to="/creator/history">My Assets <ArrowRight size={16} /></Link></div>
          {activity.isLoading ? <LoadingBlock label="Memuat aktivitas..." /> : activity.isError ? <ErrorBlock error={activity.error} onRetry={() => void activity.refetch()} title="Aktivitas tidak dapat dimuat" /> : (activity.data?.items.length ?? 0) === 0 ? <p className="dashboard-empty">Belum ada aktivitas pembuatan gambar.</p> : <ul className="dashboard-activity">{activity.data?.items.map((item) => <li key={item.id}><FolderOpen size={17} /><span><strong>{generationTitle(item)}</strong><small>{item.status === 'done' ? 'Selesai' : item.status === 'failed' ? 'Gagal' : 'Sedang diproses'} · {relativeTime(item.created_at)}</small></span></li>)}</ul>}
        </section>
      </div>
    </div>
  </div>;
};

export default Dashboard;
