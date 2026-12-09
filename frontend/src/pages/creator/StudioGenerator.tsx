import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Loader2, RotateCcw, Sliders, Sparkles, ImageIcon, UserCheck } from 'lucide-react';
import { useMe } from '../../auth/AuthProvider';
import { createGeneration, getTemplate, listTemplates, translateBrief, uploadReference, promptFromImage } from '../../api/creator';
import { fileUrl } from '../../api/client';
import { getErrorMessage, isApiError } from '../../api/errors';
import { queryKeys } from '../../api/queryKeys';
import { useGenerationPolling } from '../../api/useGenerationPolling';
import { CompactnessBar } from '../../components/creator/CompactnessMeter';
import { downloadImage } from '../../components/creator/download';
import { aspectRatioValue, dimensionsLabel, generationTitle, resultFileName } from '../../components/creator/format';
import { DegradedNotice, GenerationErrorNotice, GenerationStepper } from '../../components/creator/GenerationNotices';
import { readStudioHandoff } from '../../components/creator/handoff';
import { categoryLabel } from '../../components/creator/labels';
import { usePromptAnalysis } from '../../components/creator/promptAnalysis';
import { RemarksField } from '../../components/creator/RemarksField';
import { SlotField } from '../../components/creator/SlotField';
import { ErrorBlock, FieldError, LoadingBlock } from '../../components/creator/StateViews';
import {
  MAX_REMARKS_LENGTH,
  SUBMIT_BLOCK_HINTS,
  briefForModel,
  buildGenerationRequest,
  initialSlotValues,
  needsBriefTranslation,
  needsConsent,
  overlaySlots,
  pickDefaultTemplate,
  referenceBadge,
  remarksAdvice,
  slotFieldName,
  submitBlock,
  validateSubmission,
  type BriefTranslation,
} from '../../components/creator/studioLogic';
import { TemplatePicker } from '../../components/creator/TemplatePicker';
import type { Reference, ReferenceRole, TemplateSlot } from '../../api/types';

interface SubmitProblem {
  code: string;
}

export const StudioGenerator: React.FC = () => {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { data: me } = useMe();
  const remaining = me?.usage.remaining_today ?? null;

  const requestedSlug = searchParams.get('template');

  // ---- template ----------------------------------------------------------------------------------------
  const templatesQuery = useQuery({
    queryKey: queryKeys.templates.list(),
    queryFn: ({ signal }) => listTemplates(undefined, signal),
    staleTime: 5 * 60_000,
  });
  const templates = templatesQuery.data ?? [];
  const [slug, setSlug] = useState<string | null>(requestedSlug);
  const [unknownTemplate, setUnknownTemplate] = useState(false);

  useEffect(() => {
    if (requestedSlug) setSlug(requestedSlug);
  }, [requestedSlug]);

  useEffect(() => {
    if (!templatesQuery.data) return;
    if (slug && templatesQuery.data.some((t) => t.slug === slug)) return;
    if (slug) setUnknownTemplate(true);
    setSlug(pickDefaultTemplate(templatesQuery.data)?.slug ?? null);
  }, [templatesQuery.data, slug]);

  const templateQuery = useQuery({
    queryKey: queryKeys.templates.detail(slug ?? ''),
    queryFn: ({ signal }) => getTemplate(slug as string, signal),
    enabled: !!slug && !!templatesQuery.data?.some((t) => t.slug === slug),
    staleTime: 5 * 60_000,
  });
  const template = templateQuery.data ?? null;

  // ---- form state --------------------------------------------------------------------------------------
  const [values, setValues] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState(() => readStudioHandoff(location.state)?.prompt.slice(0, MAX_REMARKS_LENGTH) ?? '');
  const [consent, setConsent] = useState(false);
  const [designReference, setDesignReference] = useState<Reference | null>(null);
  const [designRole, setDesignRole] = useState<ReferenceRole>('style');
  const [uploadingDesign, setUploadingDesign] = useState(false);
  const [scanningImage, setScanningImage] = useState(false);
  const [imageToolError, setImageToolError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitProblem, setSubmitProblem] = useState<SubmitProblem | null>(null);
  const [cooldown, setCooldown] = useState(0);

  // A new template resets the slot form (the remarks stay: it is about the product).
  const templateSlugLoaded = template?.slug ?? null;
  useEffect(() => {
    if (!template) return;
    setValues(initialSlotValues(template));
    setConsent(false);
    setDesignReference(null);
    setFieldErrors({});
    setSubmitProblem(null);
    // A different template means a different poster: keeping the last generation left its result in the
    // preview, so the right-hand panel showed the previous template's output.
    setGenerationId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateSlugLoaded]);

  // ---- generation --------------------------------------------------------------------------------------
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  // The English copy of the description that the image model will actually read. `from` keeps it tied to one
  // description: editing the description makes it stale and asks again instead of sending the wrong text.
  const [translation, setTranslation] = useState<BriefTranslation | null>(null);
  const [translating, setTranslating] = useState(false);
  // No English copy means the image model reads Indonesian: say so instead of silently sending it.
  const [translationUnavailable, setTranslationUnavailable] = useState(false);
  const polling = useGenerationPolling(generationId);
  const generation = generationId ? polling.generation : undefined;
  const generating = submitting || (!!generationId && !polling.isFinished && polling.isPolling);
  const done = generation?.status === 'done' ? generation : null;
  const failed = generation?.status === 'failed' ? generation : null;
  const resultUrl = done?.result_url ? fileUrl(done.result_url) : null;

  const analysis = usePromptAnalysis(remarks);
  const consentNeeded = needsConsent(template);
  const block = submitBlock({
    template,
    remainingToday: remaining,
    consentNeeded,
    consentGiven: consent,
    generating: generating || cooldown > 0,
  });

  // Cooldown after RATE_LIMIT_EXCEEDED: the button comes back by itself.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const setValue = useCallback((key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      const field = slotFieldName(key);
      if (!(field in prev)) return prev;
      const { [field]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const handleDesignUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingDesign(true);
    setImageToolError('');
    try {
      setDesignReference(await uploadReference({ file, role: designRole, label: file.name }));
    } catch (error) {
      setImageToolError(getErrorMessage(error));
    } finally {
      setUploadingDesign(false);
    }
  };

  const handleImageScan = async (file: File | undefined) => {
    if (!file) return;
    setScanningImage(true);
    setImageToolError('');
    try {
      const result = await promptFromImage(file);
      const prompt = result.prompt.slice(0, MAX_REMARKS_LENGTH);
      setRemarks(prompt);
      setTranslation({ text: prompt, from: prompt.trim() });
    } catch (error) {
      setImageToolError(getErrorMessage(error));
    } finally {
      setScanningImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || block || !template) return;
    setSubmitProblem(null);

    const local = validateSubmission({ template, values });
    setFieldErrors(local);
    if (Object.keys(local).length > 0) {
      const first = Object.keys(local)[0];
      document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }

    // Step 1: the description goes to the text model first, so the creator reads the English text the image
    // model will be given (and can correct it) before a generation is spent. Any failure falls through to
    // sending the typed words, which is what the API did before this step existed.
    if (needsBriefTranslation({ remarks, translation })) {
      setTranslating(true);
      setTranslationUnavailable(false);
      try {
        const brief = await translateBrief({ text: remarks.trim() });
        if (brief.source === 'model') {
          setTranslation({ text: brief.translated.slice(0, MAX_REMARKS_LENGTH), from: remarks.trim() });
          return;
        }
        // `source: 'none'`: no text model answered, or the brief is already English.
        setTranslationUnavailable(true);
      } catch {
        // No translation is not an error: the generation still runs on the creator's own words.
        setTranslationUnavailable(true);
      } finally {
        setTranslating(false);
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    setGenerationId(null);
    try {
      const created = await createGeneration(
        buildGenerationRequest({ template, values, remarks: briefForModel({ remarks, translation }), consent, referenceIds: designReference ? [designReference.id] : [] }),
      );
      setGenerationId(created.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    } catch (err) {
      if (isApiError(err)) {
        setSubmitProblem({ code: err.code });
        if (err.errors.length > 0) setFieldErrors(err.fieldErrors);
        if (err.code === 'DAILY_LIMIT_REACHED') void queryClient.invalidateQueries({ queryKey: queryKeys.me });
        if (err.code === 'RATE_LIMIT_EXCEEDED') setCooldown(10);
      } else {
        setSubmitProblem({ code: 'INTERNAL_ERROR' });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // ---- download ----------------------------------------------------------------------------------------
  const [downloading, setDownloading] = useState(false);
  const handleDownload = async () => {
    if (!resultUrl || !done) return;
    setDownloading(true);
    try {
      await downloadImage(resultUrl, resultFileName(generationTitle(done)));
    } finally {
      setDownloading(false);
    }
  };

  const ratio = template?.aspect_ratio ?? '4:5';
  // The English copy on screen belongs to the description as it is right now; an edited description hides it.
  const showingTranslation = !!translation && translation.from === remarks.trim();
  const ratioValue = aspectRatioValue(ratio);
  const previewUrl = resultUrl ?? (template?.preview_url ? fileUrl(template.preview_url) : null);
  const displayedProblem = failed ? failed.error_code : submitProblem?.code;
  const blockedHint = block && block !== 'generating' ? (cooldown > 0 && !generating ? `Tunggu ${cooldown} detik sebelum mencoba lagi.` : SUBMIT_BLOCK_HINTS[block]) : null;
  const pollError = generationId && !generation && polling.error ? polling.error : null;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="rounded-2xl border border-[#dce3e9] bg-white p-6 sm:p-7">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight">
            Buat Gambar
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1 font-normal">
            Pilih tampilan dari katalog, jelaskan produk Anda, lalu periksa deskripsi sebelum membuat gambar.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ── LEFT COLUMN: TEMPLATE, SLOTS, REFERENCES ── */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#CBD5E1] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-black text-[#0F172A] tracking-tight flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#203B5D]" />
              <span>Pilih desain dari katalog</span>
            </h2>
            <Link to="/creator/gallery" className="text-xs font-semibold text-[#2756a5] hover:underline">Lihat katalog lengkap</Link>
          </div>

          {templatesQuery.isLoading ? (
            <LoadingBlock label="Memuat template..." />
          ) : templatesQuery.isError ? (
            <ErrorBlock error={templatesQuery.error} onRetry={() => void templatesQuery.refetch()} title="Template tidak dapat dimuat" />
          ) : templates.length === 0 ? (
            <ErrorBlock error={null} title="Belum ada template yang dipublikasikan" />
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-label="Formulir pembuatan desain">
              {unknownTemplate && (
                <div role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                  Template yang diminta tidak ditemukan atau belum dipublikasikan. Template lain dipilih untuk Anda.
                </div>
              )}

              <div>
                <span className="block text-xs font-bold text-[#0F172A] mb-2">Desain yang ingin digunakan</span>
                <TemplatePicker templates={templates} selectedSlug={slug} onSelect={setSlug} disabled={generating} />
              </div>

              {templateQuery.isLoading || (!template && !templateQuery.isError) ? (
                <LoadingBlock label="Memuat isian template..." className="py-8" />
              ) : templateQuery.isError || !template ? (
                <ErrorBlock error={templateQuery.error} onRetry={() => void templateQuery.refetch()} title="Isian template tidak dapat dimuat" />
              ) : (
                <>
                  {template.description && <p className="text-xs text-slate-500 leading-relaxed">{template.description}</p>}

                  <div className="flex items-center justify-between rounded-2xl bg-[#F8FAFC] border border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-bold text-[#0F172A]">Aspect ratio desain</span>
                    <span className="text-[11px] font-mono text-[#203B5D] font-bold">Rasio {ratio} (mengikuti template)</span>
                  </div>

                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[11px] text-slate-500 leading-relaxed">
                    Gambar dibuat dari isian dan deskripsi Anda. Periksa nama produk dan ciri fisiknya sebelum menekan Buat Gambar.
                  </div>

                  {consentNeeded && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
                      <label htmlFor="studio-consent" className="flex items-start gap-3 cursor-pointer">
                        <input
                          id="studio-consent"
                          type="checkbox"
                          checked={consent}
                          disabled={generating}
                          onChange={(e) => {
                            setConsent(e.target.checked);
                            setSubmitProblem((p) => (p?.code === 'CONSENT_REQUIRED' ? null : p));
                          }}
                          aria-describedby="studio-consent-help"
                          className="mt-0.5 w-4 h-4 rounded accent-[#203B5D] shrink-0"
                        />
                        <span id="studio-consent-help" className="text-xs text-amber-900 leading-relaxed font-medium">
                          <span className="font-black flex items-center gap-1.5 mb-0.5">
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Persetujuan foto orang
                          </span>
                          Saya menyatakan sudah mendapat persetujuan dari orang yang tampil pada foto atau gambar ini untuk diolah dengan AI. Foto model manusia dihapus otomatis
                          setelah 7 hari.{' '}
                          <Link to="/privasi" target="_blank" rel="noopener noreferrer" className="font-black text-[#203B5D] underline">
                            Baca Kebijakan Privasi
                          </Link>
                          .
                        </span>
                      </label>
                      <FieldError message={fieldErrors.consent_confirmed} />
                    </div>
                  )}

                  <SlotSection
                    title="Teks pada Gambar"
                    note="Teks ini ditempel otomatis oleh aplikasi pada area yang sudah disiapkan template, bukan digambar oleh AI."
                    slots={overlaySlots(template)}
                    values={values}
                    errors={fieldErrors}
                    onChange={setValue}
                    disabled={generating}
                  />

                  <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Referensi tampilan</h3>
                    <p className="text-xs text-slate-600">Unggah contoh desain untuk meniru gaya, warna, pencahayaan, latar, atau font. Foto ini dibaca sebagai arahan visual.</p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select value={designRole} onChange={(event) => setDesignRole(event.target.value as ReferenceRole)} disabled={uploadingDesign || generating} aria-label="Bagian desain yang ditiru" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800">
                        <option value="style">Gaya keseluruhan</option><option value="color">Palet warna</option><option value="lighting">Pencahayaan</option><option value="background">Latar</option><option value="font">Gaya font</option>
                      </select>
                      <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Unggah referensi tampilan" disabled={uploadingDesign || generating} onChange={(event) => void handleDesignUpload(event.target.files?.[0])} className="min-w-0 flex-1 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-[#203B5D]" />
                    </div>
                    {uploadingDesign && <p role="status" className="text-xs text-slate-600">Mengunggah referensi...</p>}
                    {designReference && <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2"><img src={fileUrl(designReference.url)} alt="Referensi desain terpilih" className="h-12 w-12 rounded-lg object-cover" /><span className="min-w-0 flex-1 truncate text-xs text-slate-700">{designReference.label ?? 'Referensi siap dipakai'}</span><button type="button" onClick={() => setDesignReference(null)} className="text-xs font-semibold text-[#203B5D]">Lepas</button></div>}
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Punya foto untuk dijelaskan?</h3>
                    <p className="text-xs text-slate-600">Unggah foto produk atau contoh gambar. AI akan mengisi deskripsi yang bisa Anda periksa dan ubah.</p>
                    <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Pindai foto menjadi deskripsi" disabled={scanningImage || generating} onChange={(event) => void handleImageScan(event.target.files?.[0])} className="max-w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-[#203B5D]" />
                    {scanningImage && <p role="status" className="text-xs text-slate-600">Membaca gambar...</p>}
                  </div>
                  {imageToolError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{imageToolError}</p>}

                  <RemarksField
                    value={remarks}
                    advice={remarksAdvice(remarks, ratio)}
                    onChange={(v) => {
                      setRemarks(v);
                      setFieldErrors((prev) => {
                        const { remarks: _r, ...rest } = prev;
                        return rest;
                      });
                    }}
                    error={fieldErrors.remarks}
                    disabled={generating}
                  >
                    <CompactnessBar state={analysis} />
                  </RemarksField>

                  {translationUnavailable && !showingTranslation && (
                    <p role="status" className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                      Terjemahan otomatis tidak tersedia sekarang. Deskripsi dikirim apa adanya, jadi hasil gambar bisa kurang
                      sesuai. Coba lagi nanti atau tulis deskripsi dalam bahasa Inggris.
                    </p>
                  )}

                  {showingTranslation && translation && (
                    <div className="rounded-2xl bg-[#F0F9FF] border border-[#BAE6FD] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#0369A1]">
                          Versi Inggris untuk model gambar
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setTranslation(null);
                            document.querySelector<HTMLElement>('[data-field="remarks"]')?.focus();
                          }}
                          className="text-[11px] font-semibold text-slate-500 underline cursor-pointer hover:text-[#0369A1]"
                        >
                          Ubah deskripsi
                        </button>
                      </div>
                      <textarea
                        data-field="english-brief"
                        rows={4}
                        value={translation.text}
                        maxLength={MAX_REMARKS_LENGTH}
                        disabled={generating || translating}
                        aria-label="Deskripsi dalam bahasa Inggris untuk model gambar"
                        onChange={(e) => setTranslation((prev) => (prev ? { ...prev, text: e.target.value } : prev))}
                        className="w-full p-3 rounded-xl bg-white border border-[#7DD3FC] text-xs text-[#0F172A] leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-[#0284C7] transition-all disabled:opacity-60"
                      />
                      <div className="flex items-start justify-between gap-3 text-[11px] text-slate-500">
                        <span>Model gambar membaca teks ini. Tulisan pada poster tetap diambil dari isian di atas.</span>
                        <span className="font-mono whitespace-nowrap">
                          {translation.text.length}/{MAX_REMARKS_LENGTH}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {displayedProblem && !failed && <GenerationErrorNotice code={displayedProblem} />}
              {failed && (
                <GenerationErrorNotice code={failed.error_code ?? 'INTERNAL_ERROR'}>
                  <div className="font-semibold pt-1 text-[#9A3412]">Isian Anda tetap tersimpan di formulir. Tekan tombol di bawah untuk mencoba lagi.</div>
                </GenerationErrorNotice>
              )}
              {pollError && (
                <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-[#EA580C] font-semibold flex items-center justify-between gap-3">
                  <span>Status gambar tidak dapat dipantau: {getErrorMessage(pollError)} Cek My Assets.</span>
                  <button type="button" onClick={() => void polling.refetch()} className="underline font-black cursor-pointer">
                    Muat ulang
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {me && (
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500" aria-live="polite">
                    <span>
                      Sisa kuota hari ini:{' '}
                      <strong className={me.usage.remaining_today <= 0 ? 'text-[#EA580C]' : 'text-[#203B5D]'}>{me.usage.remaining_today}</strong> / {me.usage.daily_limit}
                    </span>
                    {me.usage.in_flight > 0 && <span>{me.usage.in_flight} desain sedang diproses</span>}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={!!block || !template || translating}
                  aria-disabled={!!block || !template || translating}
                  className="w-full py-4 rounded-full bg-[#203B5D] hover:bg-[#16304F] text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25 transition-all hover:shadow-2xl hover:shadow-blue-500/35 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-60 disabled:pointer-events-none"
                >
                  {generating || translating ? <Loader2 className="w-4 h-4 animate-spin" /> : failed ? <RotateCcw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  <span>
                    {translating
                      ? 'Menerjemahkan Deskripsi...'
                      : generating
                        ? 'Sedang Memproses Poster...'
                        : failed
                          ? 'Coba Lagi'
                          : showingTranslation
                            ? 'Buat Poster dengan Deskripsi Ini'
                            : 'Buat Poster Instan'}
                  </span>
                </button>
                {blockedHint && (
                  <p role="status" className="text-[11px] text-center font-semibold text-slate-500">
                    {blockedHint}
                  </p>
                )}
              </div>
            </form>
          )}
        </div>

        {/* ── RIGHT COLUMN: PREVIEW, STEPPER, DOWNLOAD ── */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#CBD5E1] p-6 sm:p-8 shadow-sm space-y-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#203B5D] block">PRATINJAU HASIL</span>
              <h3 className="text-base font-black text-[#0F172A]">
                {done ? 'Hasil Desain Anda' : `Draf ${template ? categoryLabel(template.category) : 'Desain'} Rasio ${ratio}`}
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#0F172A] text-white text-[10px] font-mono font-bold whitespace-nowrap">
              {done ? `${ratio} HD (${dimensionsLabel(done) ?? ratio})` : `Rasio ${ratio}`}
            </span>
          </div>

          <div
            className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-900 mx-auto"
            style={{ aspectRatio: String(ratioValue), width: `min(100%, ${Math.round(520 * ratioValue)}px)` }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={done ? `Hasil desain ${generationTitle(done)}` : template ? `Contoh template ${template.name}` : 'Pratinjau'}
                className={`w-full h-full object-cover transition-all duration-700 ${generating ? 'scale-105 filter blur-xs' : 'scale-100'}`}
                draggable={false}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
                <ImageIcon className="w-10 h-10" aria-hidden="true" />
                <span className="text-xs font-semibold">Pratinjau akan muncul di sini</span>
              </div>
            )}
            {!done && previewUrl && !generating && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-wider border border-white/20">
                Contoh template
              </span>
            )}
            {generating && (
              <div role="status" className="absolute inset-0 bg-black/50 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-3 p-6 text-center">
                <div className="w-10 h-10 border-4 border-white/20 border-t-[#203B5D] rounded-full animate-spin" />
                <span className="text-sm font-bold">Menyusun Komposisi AI...</span>
              </div>
            )}
          </div>

          {done && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="reference-badge"
                  className={`px-3 py-1 rounded-full text-[11px] font-black border ${
                    done.used_reference_image ? 'bg-[#EFF6FF] text-[#16304F] border-[#BFDBFE]' : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {referenceBadge(done)}
                </span>
              </div>
              {done.degraded && <DegradedNotice />}
              {template?.disclaimer && <p className="text-[11px] text-slate-500 italic leading-relaxed">{template.disclaimer}</p>}
            </div>
          )}

          <GenerationStepper generation={generation ?? (generating ? { status: 'queued', progress_step: null } : null)} />

          <div className="pt-1">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={!resultUrl || downloading}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#203B5D] hover:bg-[#16304F] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/25 active:scale-98 cursor-pointer disabled:opacity-60 disabled:pointer-events-none"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{done ? `Unduh Gambar${dimensionsLabel(done) ? ` (${dimensionsLabel(done)})` : ''}` : 'Unduh Gambar'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- slot section ----------------------------------------------------------------------------------------

const SlotSection: React.FC<{
  title: string;
  note?: string;
  slots: TemplateSlot[];
  values: Record<string, string>;
  errors: Record<string, string>;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
}> = ({ title, note, slots, values, errors, onChange, disabled }) => {
  if (slots.length === 0) return null;
  return (
    <fieldset className="space-y-3.5 rounded-2xl border border-slate-100 p-4">
      <legend className="px-2 text-[11px] font-black uppercase tracking-wider text-[#203B5D]">{title}</legend>
      {note && <p className="text-[11px] text-slate-500 leading-relaxed -mt-1">{note}</p>}
      {slots.map((slot) => (
        <SlotField
          key={slot.key}
          slot={slot}
          value={values[slot.key] ?? ''}
          onChange={(v) => onChange(slot.key, v)}
          error={errors[slotFieldName(slot.key)]}
          disabled={disabled}
        />
      ))}
    </fieldset>
  );
};
