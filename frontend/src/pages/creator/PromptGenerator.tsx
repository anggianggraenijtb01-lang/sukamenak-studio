import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Copy,
  Check,
  ChevronDown,
  Loader2,
  Sparkles,
  Info,
  Clock,
  MonitorPlay,
  Languages,
  Settings2,
  Volume2,
  Wand2,
  Image as ImageIcon,
  Megaphone,
  PenLine,
} from 'lucide-react';
import { generatePrompt } from '../../api/creator';
import type {
  Aspect,
  ContentType,
  GeneratePromptRequest,
  GeneratePromptResult,
  PromptKind,
  SocialPlatform,
  VideoEnergy,
  VideoModel,
  VideoStyle,
} from '../../api/types';
import { getErrorMessage } from '../../api/errors';

/**
 * Prompt generator: no rendering happens here. A brief plus a few choices become a prompt the user can paste
 * into a video model, an image model, a social post or a short ad. The text model writes it; when no text
 * model answers, the server's deterministic builder does and the result says so.
 */
const KINDS: { value: PromptKind; label: string; note: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'video', label: 'Video', note: 'Veo, Sora, Kling', icon: MonitorPlay },
  { value: 'image', label: 'Gambar', note: 'text-to-image', icon: ImageIcon },
  { value: 'social', label: 'Caption', note: 'Reels, TikTok', icon: Megaphone },
  { value: 'copy', label: 'Teks iklan', note: 'judul + isi', icon: PenLine },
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
  { value: '9:16', label: '9:16 · vertikal penuh' },
  { value: '4:5', label: '4:5 · potret feed' },
  { value: '1:1', label: '1:1 · kotak' },
  { value: '16:9', label: '16:9 · lebar' },
  { value: '3:4', label: '3:4 · potret' },
  { value: '2:3', label: '2:3 · potret jangkung' },
  { value: '4:3', label: '4:3 · foto biasa' },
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
      ? 'bg-gradient-to-br from-[#1800ad] to-[#2563EB] text-white border-transparent shadow-sm shadow-blue-500/25'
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
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#CBD5E1] bg-gradient-to-br from-[#1800ad] via-[#1d2fbd] to-[#2563EB] p-6 sm:p-8 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <span className="grid place-items-center w-11 h-11 rounded-2xl bg-white/15 border border-white/25">
            <Wand2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">Prompt Generator</h1>
            <p className="text-[13px] text-blue-100 leading-relaxed">
              Tulis singkat produk atau acaranya, pilih mau jadi apa, lalu salin prompt siap tempel — video, gambar, caption, atau teks iklan.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="rounded-3xl border border-[#CBD5E1] bg-white p-6 sm:p-8 shadow-sm space-y-6">
        {/* 1 — what to make. Four chips, plain words, no jargon. */}
        <fieldset>
          <legend className="text-xs font-bold text-[#0F172A] mb-2">1. Mau dibuatkan apa?</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => {
              const Icon = k.icon;
              return (
                <button key={k.value} type="button" onClick={() => setKind(k.value)} className={chip(kind === k.value)} aria-pressed={kind === k.value}>
                  <Icon className="inline w-3.5 h-3.5 mr-1" />
                  {k.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            {KINDS.find((k) => k.value === kind)?.note} — bukan hasil gambar, hanya teks prompt yang bisa disalin.
          </p>
        </fieldset>

        {/* 2 — the only field a beginner must fill. */}
        <div>
          <label htmlFor="pg-brief" className="block text-xs font-bold text-[#0F172A] mb-2">
            2. Ceritakan produk atau acaranya
          </label>
          <textarea
            id="pg-brief"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={3}
            maxLength={600}
            placeholder="Contoh: keripik tempe renyah kemasan 250 gram, dijual di warung desa, ingin terlihat renyah saat digigit"
            className="w-full rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus-visible:border-[#2563EB] focus-visible:ring-4 focus-visible:ring-blue-200"
          />
          <div className="flex items-center justify-between mt-1.5">
            <p className="text-[11px] text-slate-500">Sebutkan bahan, ukuran, dan siapa pembelinya bila perlu.</p>
            <span className="text-[11px] font-mono text-slate-400">{brief.length}/600</span>
          </div>
        </div>

        {/* 3 — where it goes. One tap fills the two choices under it. */}
        <fieldset className="space-y-3">
          <legend className="text-xs font-bold text-[#0F172A] mb-2">3. Mau dipakai di mana?</legend>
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

          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-3">
            <div>
              <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Bentuk kontennya</span>
              <div className="flex flex-wrap gap-2">
                {CONTENT_TYPES.map((c) => (
                  <button key={c.value} type="button" onClick={() => setContentType(c.value)} className={chip(contentType === c.value)} aria-pressed={contentType === c.value}>
                    {c.label}
                    <span className={`ml-1.5 font-medium ${contentType === c.value ? 'text-blue-100' : 'text-slate-500'}`}>{c.note}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Ukuran gambar / video</span>
              <div className="flex flex-wrap gap-2">
                {ASPECTS.map((a) => (
                  <button key={a.value} type="button" onClick={() => setAspect(a.value)} className={chip(aspect === a.value)} aria-pressed={aspect === a.value}>
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </fieldset>

        {/* 4 — everything else is optional and stays folded away. */}
        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            aria-expanded={advancedOpen}
            aria-controls="pg-advanced"
            className="flex w-full items-center gap-2 cursor-pointer text-xs font-bold text-[#0F172A]"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Pengaturan lanjutan (opsional)</span>
            <ChevronDown className={`w-4 h-4 ml-auto text-slate-500 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div id="pg-advanced" hidden={!advancedOpen} className="space-y-4 pt-3">
            <p className="text-[11px] text-slate-500">
              Boleh dibiarkan apa adanya. Semua pilihan di sini sudah punya nilai awal yang aman.
            </p>
            {isVideo && (
              <div>
                <span className="block text-[11px] font-bold text-[#0F172A] mb-1.5">Model video tujuan</span>
                <div className="flex flex-wrap gap-2">
                  {MODELS.map((m) => (
                    <button key={m.value} type="button" onClick={() => setModel(m.value)} className={chip(model === m.value)} aria-pressed={model === m.value}>
                      {m.label}
                      <span className={`ml-1.5 font-medium ${model === m.value ? 'text-blue-100' : 'text-slate-500'}`}>{m.note}</span>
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
                  <Languages className="inline w-3.5 h-3.5 mr-1" aria-hidden="true" />
                  Indonesia
                </button>
                <button type="button" onClick={() => setLanguage('en')} className={chip(language === 'en')} aria-pressed={language === 'en'}>
                  Inggris
                </button>
                {isVideo && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 ml-1">
                    <input type="checkbox" checked={withAudio} onChange={(e) => setWithAudio(e.target.checked)} className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB]" />
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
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
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-br from-[#1800ad] to-[#2563EB] text-white text-sm font-extrabold shadow-md shadow-blue-500/25 hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed transition"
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
          <div className="rounded-3xl border border-[#CBD5E1] bg-white p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              <span className="px-2.5 py-1 rounded-full bg-[#0F172A] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                {resultKind?.label ?? result.kind}
              </span>
              {result.settings && (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[10px] font-bold text-slate-700">
                    <MonitorPlay className="w-3 h-3" aria-hidden="true" />
                    {MODELS.find((m) => m.value === result.settings?.model)?.label ?? result.settings.model} · {result.settings.aspect_ratio} · {result.settings.resolution}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[10px] font-bold text-slate-700">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {result.settings.duration_seconds}s · paling stabil {result.settings.sweet_spot}
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[10px] font-bold text-slate-700">
                {result.source === 'model' ? `ditulis ${result.model_name ?? 'model teks'}` : 'template bawaan'}
              </span>
            </div>

            <ResultBlock title="Prompt" hint="Tempel apa adanya ke tool tujuan." body={result.prompt} />
            {result.negative_prompt && (
              <ResultBlock title="Negative prompt" hint="Isi ke kolom negatif bila tool-nya punya." body={result.negative_prompt} mono />
            )}

            {result.shot_list.length > 0 && (
              <div>
                <h4 className="text-sm font-black text-[#0F172A] mb-2">Rencana shot</h4>
                <ol className="space-y-2">
                  {result.shot_list.map((shot) => (
                    <li key={shot.index} className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="grid place-items-center w-6 h-6 rounded-lg bg-gradient-to-br from-[#1800ad] to-[#2563EB] text-white text-[11px] font-black">{shot.index}</span>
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
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
                <h4 className="text-sm font-black text-[#0F172A] flex items-center gap-2 mb-2">
                  <Info className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  Catatan
                </h4>
                <ul className="space-y-1.5">
                  {result.tips.map((tip) => (
                    <li key={tip} className="text-[12px] text-slate-700 leading-relaxed flex gap-2">
                      <span className="text-[#2563EB] font-black">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PromptGenerator;
