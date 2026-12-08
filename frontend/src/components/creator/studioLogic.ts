/**
 * Pure rules of the Studio Generator: how a template's slots become a form and a `POST /generations` body, when
 * consent is needed and when the submit button must stay disabled.
 * No React in here, so every rule is unit tested (studioLogic.test.ts).
 *
 * The server stays the source of truth (it re-checks all of this). These rules only save a round trip and
 * explain the problem next to the right input.
 */
import type {
  CreateGenerationRequest,
  Generation,
  ProgressStep,
  TemplateDetail,
  TemplateListItem,
  TemplateSlot,
} from '../../api/types';

export const MAX_REMARKS_LENGTH = 1000;
/** The free "remarks" text is routed into this slot by the server; the form never shows it as its own field. */
export const REMARKS_SLOT_KEY = 'remarks';

// ---- template --------------------------------------------------------------------------------------------

/**
 * Teks ke Gambar is the only way the studio makes an image: the design comes from the slots and the free remarks
 * text. Foto ke Gambar (uploading a reference photo) was removed, so no template carries an image mode any more —
 * `templates.mode` stays in the database and the API for the admin form and for older generation rows.
 */
export const STUDIO_MODE = 't2i' as const;

/** The template to open when none was asked for: the first product template, else the first one published. */
export function pickDefaultTemplate<T extends Pick<TemplateListItem, 'subject'>>(templates: readonly T[]): T | undefined {
  return templates.find((t) => t.subject === 'product') ?? templates[0];
}

// ---- slots -----------------------------------------------------------------------------------------------

export const slotFieldName = (key: string) => `slot_values.${key}`;

/** Slots the user fills in. `remarks` is excluded: the free remarks field feeds it. */
export function visibleSlots(template: Pick<TemplateDetail, 'slots'>): TemplateSlot[] {
  return template.slots.filter((s) => s.key !== REMARKS_SLOT_KEY);
}

export const imageSlots = (template: Pick<TemplateDetail, 'slots'>) => visibleSlots(template).filter((s) => s.target === 'image');
export const overlaySlots = (template: Pick<TemplateDetail, 'slots'>) => visibleSlots(template).filter((s) => s.target === 'overlay');

/**
 * Starting values of the form. A select starts on its default when that default is one of the options; every
 * other slot starts empty (an empty optional slot is simply not sent and the server fills its default).
 */
export function initialSlotValues(template: Pick<TemplateDetail, 'slots'>): Record<string, string> {
  const values: Record<string, string> = {};
  // The studio shows the text slots only: the image slots (product, lighting, composition ...) are the template's
  // business, and the server fills them from its own defaults. Nobody has to see "Objek di tengah, ruang lega".
  for (const slot of overlaySlots(template)) {
    const def = slot.default_value?.trim() ?? '';
    values[slot.key] = slot.type === 'select' && def && slot.options?.some((o) => o.value === def) ? def : '';
  }
  return values;
}

/** Same rule as the server: required, no default and empty means the user must fill it. */
export function slotIsMandatory(slot: TemplateSlot): boolean {
  return slot.required && !slot.default_value?.trim();
}

export function slotMaxLength(slot: TemplateSlot): number | null {
  return slot.max_length && slot.max_length > 0 ? slot.max_length : null;
}

/** Field errors keyed `slot_values.<key>`, in the same shape the server answers with. */
export function validateSlotValues(template: Pick<TemplateDetail, 'slots'>, values: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const slot of visibleSlots(template)) {
    const value = (values[slot.key] ?? '').trim();
    const field = slotFieldName(slot.key);
    if (!value) {
      if (slotIsMandatory(slot)) errors[field] = 'Wajib diisi';
      continue;
    }
    const max = slotMaxLength(slot);
    if (max && value.length > max) errors[field] = `Maksimal ${max} karakter`;
    else if (slot.type === 'select' && slot.options && !slot.options.some((o) => o.value === value)) errors[field] = 'Pilihan tidak valid';
  }
  return errors;
}

/** Only the template's own keys, trimmed, empty ones dropped (the server rejects unknown keys). */
export function buildSlotValues(template: Pick<TemplateDetail, 'slots'>, values: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const slot of overlaySlots(template)) {
    const value = (values[slot.key] ?? '').trim();
    if (value) out[slot.key] = value;
  }
  return out;
}

// ---- remarks advice --------------------------------------------------------------------------------------

/** Words the pipeline deletes on purpose: the application draws the text itself, the model never does. */
const TYPOGRAPHY_WORD = /\b(teks|tipografi|font|headline|caption|lettering|typography|text)\b/i;
const RATIO_MENTION = /\b\d{1,2}:\d{1,2}\b/;

/**
 * What is wrong with the free description, in the creator's words, or `null` when it is fine.
 * Both hints describe something the pipeline silently undoes, which is why the poster comes back "belum sesuai".
 */
export function remarksAdvice(remarks: string, aspectRatio: string): string | null {
  if (!remarks.trim()) return null;
  if (TYPOGRAPHY_WORD.test(remarks)) {
    return 'Tulisan pada gambar ditambahkan otomatis oleh aplikasi, jadi kata seperti "teks", "tipografi", atau "font" dibuang dari deskripsi. Cukup jelaskan visualnya.';
  }
  const ratio = RATIO_MENTION.exec(remarks)?.[0];
  if (ratio && ratio !== aspectRatio) {
    return `Deskripsi menyebut rasio ${ratio}, padahal template ini ${aspectRatio}. Rasio selalu mengikuti template.`;
  }
  return null;
}

// ---- consent ---------------------------------------------------------------------------------------------

/** Photos of people need an explicit consent: the server demands it for a human-model template in any mode. */
export function needsConsent(
  template: Pick<TemplateListItem, 'subject' | 'requires_consent'> | null | undefined,
): boolean {
  return Boolean(template && (template.subject === 'human_model' || template.requires_consent));
}

// ---- the request -----------------------------------------------------------------------------------------

export interface GenerationRequestInput {
  template: Pick<TemplateDetail, 'slug' | 'slots' | 'subject' | 'requires_consent'>;
  values: Record<string, string>;
  remarks: string;
  consent: boolean;
  referenceIds?: string[];
}

/**
 * The `POST /generations` body. Design references are interpreted by vision in text-to-image mode. The consent flag goes out only when the template shows people (and then it is always
 * `true`, because the submit button stays disabled until the box is ticked).
 */
export function buildGenerationRequest(input: GenerationRequestInput): CreateGenerationRequest {
  const body: CreateGenerationRequest = {
    template_slug: input.template.slug,
    mode: STUDIO_MODE,
    slot_values: buildSlotValues(input.template, input.values),
  };
  const remarks = input.remarks.trim().slice(0, MAX_REMARKS_LENGTH);
  if (remarks) body.remarks = remarks;
  if (input.referenceIds?.length) body.reference_ids = input.referenceIds;
  if (needsConsent(input.template)) body.consent_confirmed = input.consent;
  return body;
}

// ---- description -> English for the image model -----------------------------------------------------------

export interface BriefTranslation {
  /** The English text the image model will read. */
  text: string;
  /** The description it was made from, so an edited description makes it stale instead of silently wrong. */
  from: string;
}

/**
 * The image model does not read Indonesian, so the studio asks `POST /prompts/translate` for an English copy and
 * shows it to the creator before spending a generation. Nothing to do when there is no description, or when the
 * English copy already belongs to the current text.
 */
export function needsBriefTranslation(input: { remarks: string; translation: BriefTranslation | null }): boolean {
  const remarks = input.remarks.trim();
  if (!remarks) return false;
  return !input.translation || input.translation.from !== remarks;
}

/** What goes into `remarks`: the confirmed English copy when it belongs to this text, otherwise the typed words. */
export function briefForModel(input: { remarks: string; translation: BriefTranslation | null }): string {
  const remarks = input.remarks.trim();
  if (!input.translation || input.translation.from !== remarks) return remarks;
  return input.translation.text.trim().slice(0, MAX_REMARKS_LENGTH);
}

// ---- submit gate -----------------------------------------------------------------------------------------

export type SubmitBlock = 'no_template' | 'daily_limit' | 'consent' | 'generating';

export interface SubmitGateInput {
  template: unknown;
  remainingToday: number | null | undefined;
  consentNeeded: boolean;
  consentGiven: boolean;
  generating: boolean;
}

/** Why the generate button must stay disabled, or `null` when it may be pressed. Order = priority. */
export function submitBlock(input: SubmitGateInput): SubmitBlock | null {
  if (input.generating) return 'generating';
  if (!input.template) return 'no_template';
  if (input.remainingToday !== null && input.remainingToday !== undefined && input.remainingToday <= 0) return 'daily_limit';
  if (input.consentNeeded && !input.consentGiven) return 'consent';
  return null;
}

export const SUBMIT_BLOCK_HINTS: Record<SubmitBlock, string> = {
  no_template: 'Pilih template terlebih dahulu.',
  daily_limit: 'Batas harian tercapai. Hubungi admin.',
  consent: 'Centang pernyataan persetujuan untuk melanjutkan.',
  generating: 'Desain sedang diproses.',
};

/** Local checks that run when the button is pressed. Returns field errors (empty = fine to send). */
export function validateSubmission(input: {
  template: Pick<TemplateDetail, 'slots'>;
  values: Record<string, string>;
}): Record<string, string> {
  return validateSlotValues(input.template, input.values);
}

// ---- stepper ---------------------------------------------------------------------------------------------

export type StepState = 'pending' | 'running' | 'done' | 'failed';

export const STEPPER_LABELS = ['Analisis', 'Komposisi', 'Render', 'Selesai'] as const;

/** 1 to 4: the step the pipeline is on. `composite` still belongs to "Render" (the text is pasted onto it). */
const STEP_OF_PROGRESS: Record<ProgressStep, number> = { analysis: 1, compose: 2, generate: 3, composite: 3, done: 4 };

export const stepOfProgress = (step: ProgressStep | null | undefined): number => (step ? STEP_OF_PROGRESS[step] ?? 1 : 1);

/**
 * State of the four stepper steps for a generation (`null` = nothing started yet: all pending).
 *  - queued / unknown step: step 1 is running
 *  - running: steps before the current one are done, the current one is running
 *  - done: all four are done
 *  - failed: the step it stopped on is failed, the earlier ones are done
 */
export function stepperStates(generation: Pick<Generation, 'status' | 'progress_step'> | null | undefined): StepState[] {
  if (!generation) return ['pending', 'pending', 'pending', 'pending'];
  if (generation.status === 'done') return ['done', 'done', 'done', 'done'];
  const current = stepOfProgress(generation.progress_step);
  return [1, 2, 3, 4].map((n): StepState => {
    if (n < current) return 'done';
    if (n === current) return generation.status === 'failed' ? 'failed' : 'running';
    return 'pending';
  });
}

// ---- result badge ----------------------------------------------------------------------------------------

/** Honest badge of PRD section 5: was the reference image really used? */
export function referenceBadge(generation: Pick<Generation, 'used_reference_image' | 'reference_count_used'> & Partial<Pick<Generation, 'references' | 'degraded'>>): string {
  if (generation.used_reference_image) return `Referensi: Dipakai langsung (${generation.reference_count_used})`;
  if (generation.references?.length) return generation.degraded ? 'Referensi: Tidak terbaca sepenuhnya' : 'Referensi: Arahan visual';
  return 'Teks saja';
}
