import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Check,
  ChevronDown,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { deletePrompt, generatePrompt, listPrompts } from '../../api/creator';
import type {
  Aspect,
  ContentType,
  GeneratePromptRequest,
  GeneratePromptResult,
  PromptKind,
  SocialPlatform,
  SavedPrompt,
  VideoEnergy,
  VideoModel,
  VideoStyle,
} from '../../api/types';
import { getErrorMessage } from '../../api/errors';
import { queryKeys } from '../../api/queryKeys';
import { relativeTime } from '../../components/creator/format';
import { ConfirmDialog } from '../../components/creator/Modal';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../../components/creator/StateViews';

/**
 * Prompt generator: no rendering happens here. A brief plus a few choices become a prompt the user can paste
 * into a video model, an image model, a social post or a short ad. The text model writes it; when no text
 * model answers, the server's deterministic builder does and the result says so.
 */
const KINDS: { value: PromptKind; label: string }[] = [
  { value: 'video', label: 'Video' },
  { value: 'image', label: 'Gambar' },
  { value: 'social', label: 'Caption' },
  { value: 'copy', label: 'Teks iklan' },
];

const MODELS: { value: VideoModel; label: string; note: string }[] = [
  { value: 'veo3', label: 'Veo 3', note: 'paragraf + audio' },
  { value: 'sora2', label: 'Sora 2', note: 'shot list fisik' },
  { value: 'kling', label: 'Kling', note: 'gerakan dulu' },
  { value: 'runway', label: 'Runway Gen-4', note: 'kalimat pendek' },
  { value: 'pika', label: 'Pika', note: 'klip 3–5 detik' },
  { value: 'generic', label: 'Model lain', note: 'urutan aman' },
];

const STYLES: { value: VideoStyle; label: string }[] = [
  { value: 'product', label: 'Iklan produk' },
  { value: 'ugc', label: 'UGC / ponsel' },
  { value: 'cinematic', label: 'Sinematik' },
  { value: 'documentary', label: 'Dokumenter' },
  { value: 'animasi', label: 'Animasi' },
];

const ENERGIES: { value: VideoEnergy; label: string }[] = [
  { value: 'hangat', label: 'Hangat' },
  { value: 'tenang', label: 'Tenang' },
  { value: 'energik', label: 'Energik' },
];

/** A platform is a social network. Reels and Shorts are formats *inside* a network, so they live below. */
const PLATFORMS: { value: SocialPlatform; label: string }[] = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'threads', label: 'Threads' },
  { value: 'youtube', label: 'YouTube' },
];

const CONTENT_TYPES: { value: ContentType; label: string; note: string }[] = [
  { value: 'reels', label: 'Reels', note: 'video pendek' },
  { value: 'shorts', label: 'Shorts', note: 'video pendek' },
  { value: 'feed', label: 'Feed', note: 'postingan biasa' },
  { value: 'story', label: 'Story', note: 'hilang 24 jam' },
  { value: 'long', label: 'Video panjang', note: 'YouTube biasa' },
];

const DURATIONS = [5, 8, 10, 15, 30];

/** Ratio list, described by what people actually call them instead of the numbers alone. */
const ASPECTS: { value: Aspect; label: string }[] = [
  { value: '9:16', label: '9:16 · portrait video' },
  { value: '4:5', label: '4:5 · portrait feed' },
  { value: '1:1', label: '1:1 · square' },
  { value: '16:9', label: '16:9 · landscape' },
  { value: '3:4', label: '3:4 · portrait' },
  { value: '2:3', label: '2:3 · tall portrait' },
  { value: '4:3', label: '4:3 · landscape foto' },
];

/**
 * What most people mean when they pick a network: TikTok means Reels-shaped vertical video, Instagram means a
 * 4:5 feed post. Picking a platform pre-fills the two choices below it; changing them afterwards still wins.
 */
const PLATFORM_PRESET: Record<SocialPlatform, { content: ContentType; aspect: Aspect }> = {
  instagram: { content: 'feed', aspect: '4:5' },
  facebook: { content: 'feed', aspect: '1:1' },
  tiktok: { content: 'reels', aspect: '9:16' },
  threads: { content: 'feed', aspect: '4:5' },
  youtube: { content: 'shorts', aspect: '9:16' },
};

const chip = (active: boolean) =>
  `px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
    active
      ? 'bg-[#203B5D] text-white border-[#203B5D]'
      : 'bg-white text-slate-700 border-[#CBD5E1] hover:border-[#93C5FD] hover:bg-[#F8FAFC]'
  }`;

const CopyButton: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        });
      }}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] hover:border-[#93C5FD] hover:bg-[#F8FAFC] transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
      <span>{copied ? 'Tersalin' : label}</span>
    </button>
  );
};

const ResultBlock: React.FC<{ title: string; body: string; hint?: string; mono?: boolean }> = ({ title, body, hint, mono }) => (
  <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-2">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h4 className="text-sm font-black text-[#0F172A]">{title}</h4>
        {hint && <p className="text-[11px] text-slate-500 leading-relaxed">{hint}</p>}
      </div>
      <CopyButton value={body} label="Salin" />
    </div>
    <p className={`text-[13px] leading-relaxed text-[#0F172A] whitespace-pre-wrap ${mono ? 'font-mono text-[12px]' : ''}`}>{body}</p>
  </div>
);

export const PromptGenerator: React.FC = () => {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'create' | 'history'>('create');
  const [historyPage, setHistoryPage] = useState(1);
  const [viewing, setViewing] = useState<SavedPrompt | null>(null);
  const [deleting, setDeleting] = useState<SavedPrompt | null>(null);
  const historyQuery = { page: historyPage, limit: 10, source: 'generated' as const };
  const history = useQuery({
    queryKey: queryKeys.prompts.list(historyQuery),
    queryFn: ({ signal }) => listPrompts(historyQuery, signal),
    enabled: tab === 'history',
  });
  const removeHistory = useMutation({
    mutationFn: (id: string) => deletePrompt(id),
    onSuccess: () => {
      setDeleting(null);
      setViewing(null);
      if (history.data?.items.length === 1 && historyPage > 1) setHistoryPage(historyPage - 1);
      void queryClient.invalidateQueries({ queryKey: queryKeys.prompts.all });
    },
  });
  const [brief, setBrief] = useState('');
  const [kind, setKind] = useState<PromptKind>('video');
  const [model, setModel] = useState<VideoModel>('veo3');
  // Opens on the same combination the Instagram chip would give you, so nothing looks out of sync.
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [contentType, setContentType] = useState<ContentType>(PLATFORM_PRESET.instagram.content);
  const [duration, setDuration] = useState(8);
  const [aspect, setAspect] = useState<Aspect>(PLATFORM_PRESET.instagram.aspect);
  const [style, setStyle] = useState<VideoStyle>('product');
  const [energy, setEnergy] = useState<VideoEnergy>('hangat');
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [withAudio, setWithAudio] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const mutation = useMutation<GeneratePromptResult, unknown, GeneratePromptRequest>({
    mutationFn: (body) => generatePrompt(body),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.prompts.all }),
  });

  const briefTooShort = brief.trim().length < 5;
  const isVideo = kind === 'video';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (briefTooShort) return;
    mutation.mutate({
      brief: brief.trim(),
      kind,
      model,
      platform,
      content_type: contentType,
      duration_seconds: duration,
      aspect,
      style,
      energy,
      language,
      with_audio: withAudio,
    });
  };

  const result = mutation.data;
  const resultKind = result ? KINDS.find((k) => k.value === result.kind) : undefined;

  return (
    <div className="prompt-generator-page space-y-5">
      <div className="feature-header">
        <h1>Prompt Generator</h1>
        <p>Tulis ide Anda untuk mendapatkan teks yang siap dipakai di alat AI lain.</p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#CBD5E1] bg-white p-1" role="tablist" aria-label="Prompt Generator">
        <button id="pg-create-tab" type="button" role="tab" aria-controls="pg-create-panel" aria-selected={tab === 'create'} onClick={() => setTab('create')} className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${tab === 'create' ? 'bg-[#203B5D] text-white' : 'text-[#475569]'}`}>Buat Prompt</button>
        <button id="pg-history-tab" type="button" role="tab" aria-controls="pg-history-panel" aria-selected={tab === 'history'} onClick={() => setTab('history')} className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${tab === 'history' ? 'bg-[#203B5D] text-white' : 'text-[#475569]'}`}>Riwayat Prompt</button>
      </div>

      {tab === 'history' ? (
        <section id="pg-history-panel" role="tabpanel" aria-labelledby="pg-history-tab" className="space-y-4">
          {history.isLoading ? <LoadingBlock label="Memuat riwayat prompt..." /> : history.isError ? (
            <ErrorBlock error={history.error} onRetry={() => void history.refetch()} title="Riwayat prompt tidak dapat dimuat" />
          ) : !history.data?.items.length ? (
            <EmptyBlock title="Belum ada prompt" hint="Prompt yang Anda buat akan tersimpan otomatis di sini." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {history.data.items.map((item) => (
                <article key={item.id} className="min-w-0 rounded-2xl border border-[#CBD5E1] bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 break-words text-sm font-semibold text-[#0F172A]">{item.title}</h2><span className="shrink-0 text-xs text-slate-500">{relativeTime(item.created_at)}</span></div>
                  <p className="line-clamp-3 break-words whitespace-pre-wrap text-sm leading-relaxed text-[#526478]">{item.body}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setViewing(item)} className="min-h-11 rounded-lg bg-[#203B5D] px-4 text-sm font-semibold text-white">Lihat prompt</button>
                    <CopyButton value={item.body} label="Salin" />
                    <button type="button" onClick={() => { removeHistory.reset(); setDeleting(item); }} aria-label={`Hapus ${item.title}`} className="min-h-11 min-w-11 rounded-lg border border-[#CBD5E1] text-slate-600 inline-flex items-center justify-center"><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {(history.data?.meta.total_pages ?? 0) > 1 && <nav aria-label="Halaman riwayat prompt" className="flex items-center gap-3">
            <button type="button" disabled={historyPage <= 1} onClick={() => setHistoryPage((page) => page - 1)} className="min-h-11 rounded-lg border px-4 disabled:opacity-50">Sebelumnya</button>
            <span className="text-sm">{historyPage} / {history.data?.meta.total_pages}</span>
            <button type="button" disabled={historyPage >= (history.data?.meta.total_pages ?? 1)} onClick={() => setHistoryPage((page) => page + 1)} className="min-h-11 rounded-lg border px-4 disabled:opacity-50">Berikutnya</button>
          </nav>}
          {viewing && <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5 space-y-3" aria-label="Detail prompt tersimpan">
            <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{viewing.title}</h2><button type="button" onClick={() => setViewing(null)} className="min-h-11 px-3 text-sm">Tutup</button></div>
            <ResultBlock title="Prompt" body={viewing.body} />
          </div>}
          {deleting && <ConfirmDialog title="Hapus prompt ini?" message={<>Prompt <strong>{deleting.title}</strong> akan dihapus dari riwayat.</>} confirmLabel="Hapus" danger busy={removeHistory.isPending} error={removeHistory.isError ? getErrorMessage(removeHistory.error) : null} onConfirm={() => removeHistory.mutate(deleting.id)} onCancel={() => setDeleting(null)} />}
        </section>
      ) : <div id="pg-create-panel" role="tabpanel" aria-labelledby="pg-create-tab" className="space-y-5">

      <form onSubmit={submit} className="prompt-generator-form rounded-2xl border border-[#CBD5E1] bg-white p-5 sm:p-7 space-y-6">
        {/* 1 — what to make. Four chips, plain words, no jargon. */}
        <fieldset>
          <legend className="text-sm font-semibold text-[#0F172A] mb-3">1. Apa yang ingin Anda buat?</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => {
              return (
                <button key={k.value} type="button" onClick={() => setKind(k.value)} className={chip(kind === k.value)} aria-pressed={kind === k.value}>{k.label}</button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-2">Hasilnya berupa teks, bukan gambar atau video jadi.</p>
        </fieldset>

        {/* 2 — the only field a beginner must fill. */}
        <div>
          <label htmlFor="pg-brief" className="block text-sm font-semibold text-[#0F172A] mb-2">
            2. Produk atau acara apa yang ingin ditampilkan?
          </label>
          <textarea
            id="pg-brief"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={3}
            maxLength={600}
            placeholder="Contoh: keripik tempe renyah kemasan 250 gram, dijual di warung desa, ingin terlihat renyah saat digigit"
            className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus-visible:border-[#203B5D] focus-visible:ring-4 focus-visible:ring-blue-200"
          />
          <p className="text-xs text-slate-500 mt-1.5">Sebutkan nama, ciri, dan detail penting produk.</p>
        </div>

        {/* 3 — where it goes. One tap fills the two choices under it. */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-[#0F172A] mb-2">3. Di mana akan dipakai?</legend>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => {
                  setPlatform(p.value);
                  setContentType(PLATFORM_PRESET[p.value].content);
                  setAspect(PLATFORM_PRESET[p.value].aspect);
                }}
                className={chip(platform === p.value)}
                aria-pressed={platform === p.value}
              >
                {p.label}
              </button>
            ))}
          </div>

          <details className="prompt-generator-options">
            <summary>Atur format dan ukuran · {CONTENT_TYPES.find((item) => item.value === contentType)?.label}, {aspect}</summary>
            <div className="space-y-4 pt-4">
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] mb-1.5">Format konten</span>
                <div className="flex flex-wrap gap-2">
                  {CONTENT_TYPES.map((c) => (
                    <button key={c.value} type="button" onClick={() => setContentType(c.value)} className={chip(contentType === c.value)} aria-pressed={contentType === c.value}>{c.label}</button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-semibold text-[#0F172A] mb-1.5">Ukuran gambar atau video</span>
                <div className="flex flex-wrap gap-2">
                  {ASPECTS.map((a) => (
                    <button key={a.value} type="button" onClick={() => setAspect(a.value)} className={chip(aspect === a.value)} aria-pressed={aspect === a.value}>{a.label}</button>
                  ))}
                </div>
              </div>
            </div>
          </details>
        </fieldset>

        {/* 4 — everything else is optional and stays folded away. */}
        <div className="prompt-generator-options">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            aria-expanded={advancedOpen}
            aria-controls="pg-advanced"
            className="flex w-full items-center gap-2 cursor-pointer text-sm font-semibold text-[#0F172A]"
          >
            <span>Pengaturan lanjutan (opsional)</span>
            <ChevronDown className={`w-4 h-4 ml-auto text-slate-500 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div id="pg-advanced" hidden={!advancedOpen} className="space-y-4 pt-3">
            {isVideo && (
              <div>
                <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Model video tujuan</span>
                <div className="flex flex-wrap gap-2">
                  {MODELS.map((m) => (
                    <button key={m.value} type="button" onClick={() => setModel(m.value)} className={chip(model === m.value)} aria-pressed={model === m.value}>
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {isVideo && (
              <div>
                <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Durasi</span>
                <div className="flex flex-wrap gap-2">
                  {DURATIONS.map((d) => (
                    <button key={d} type="button" onClick={() => setDuration(d)} className={chip(duration === d)} aria-pressed={duration === d}>
                      {d} detik
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Gaya</span>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((st) => (
                  <button key={st.value} type="button" onClick={() => setStyle(st.value)} className={chip(style === st.value)} aria-pressed={style === st.value}>
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Tempo</span>
              <div className="flex flex-wrap gap-2">
                {ENERGIES.map((en) => (
                  <button key={en.value} type="button" onClick={() => setEnergy(en.value)} className={chip(energy === en.value)} aria-pressed={energy === en.value}>
                    {en.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Bahasa prompt</span>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setLanguage('id')} className={chip(language === 'id')} aria-pressed={language === 'id'}>
                  Indonesia
                </button>
                <button type="button" onClick={() => setLanguage('en')} className={chip(language === 'en')} aria-pressed={language === 'en'}>
                  Inggris
                </button>
                {isVideo && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 ml-1">
                    <input type="checkbox" checked={withAudio} onChange={(e) => setWithAudio(e.target.checked)} className="w-4 h-4 rounded border-[#CBD5E1] text-[#203B5D]" />
                    Sertakan audio
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={briefTooShort || mutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2756a5] hover:bg-[#17468c] text-white text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed transition"
          >
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Sparkles className="w-4 h-4" aria-hidden="true" />}
            <span>{mutation.isPending ? 'Menyusun prompt...' : 'Buat Prompt'}</span>
          </button>
          {briefTooShort && <span className="text-[11px] font-semibold text-slate-500">Tulis minimal 5 karakter dulu.</span>}
        </div>

        {mutation.isError && (
          <p role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
            {getErrorMessage(mutation.error)}
          </p>
        )}
      </form>

      {result && (
        <div className="space-y-5">
          <div className="prompt-generator-form rounded-2xl border border-[#CBD5E1] bg-white p-5 sm:p-7 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-[#17243a]">Prompt {resultKind?.label ?? result.kind} siap digunakan</h2>
              <p className="text-sm text-[#526478]">Salin teks di bawah ke alat pilihan Anda.</p>
            </div>

            <ResultBlock title="Prompt" hint="Tempel apa adanya ke tool tujuan." body={result.prompt} />

            <details className="prompt-generator-options">
              <summary>Rincian dan catatan</summary>
              <div className="space-y-4 pt-4">
              {result.negative_prompt && <ResultBlock title="Negative prompt" hint="Isi ke kolom negatif bila alatnya punya." body={result.negative_prompt} mono />}
              <p className="text-xs text-[#526478]">{result.source === 'model' ? `ditulis ${result.model_name ?? 'model teks'}` : 'template bawaan'}</p>
              {result.settings && <p className="text-xs text-[#526478]">{MODELS.find((m) => m.value === result.settings?.model)?.label ?? result.settings.model} · {result.settings.aspect_ratio} · {result.settings.resolution} · {result.settings.duration_seconds} detik</p>}
            {result.shot_list.length > 0 && (
              <div>
                <h4 className="text-sm font-black text-[#0F172A] mb-2">Rencana shot</h4>
                <ol className="space-y-2">
                  {result.shot_list.map((shot) => (
                    <li key={shot.index} className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="grid place-items-center w-6 h-6 rounded-lg bg-[#203B5D] text-white text-[11px] font-semibold">{shot.index}</span>
                        <span className="text-xs font-extrabold text-[#0F172A]">{shot.beat}</span>
                        <span className="text-[10px] font-mono font-bold text-slate-500">{shot.seconds}s</span>
                      </div>
                      <p className="text-[12px] text-slate-700 leading-relaxed">
                        {shot.shot} · {shot.camera} · {shot.action} · {shot.light}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {result.tips.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-[#0F172A] mb-2">Catatan</h4>
                <ul className="space-y-1.5">
                  {result.tips.map((tip) => (
                    <li key={tip} className="text-[12px] text-slate-700 leading-relaxed flex gap-2">
                      <span className="text-[#203B5D] font-black">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
              </div>
            </details>
          </div>
        </div>
      )}
      </div>}
    </div>
  );
};

export default PromptGenerator;
