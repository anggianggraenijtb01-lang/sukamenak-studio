import { describe, expect, it } from 'vitest';
import type { TemplateDetail, TemplateSlot } from '../../api/types';
import {
  buildGenerationRequest,
  briefForModel,
  buildSlotValues,
  imageSlots,
  initialSlotValues,
  needsBriefTranslation,
  needsConsent,
  overlaySlots,
  pickDefaultTemplate,
  referenceBadge,
  remarksAdvice,
  stepOfProgress,
  stepperStates,
  submitBlock,
  validateSlotValues,
  validateSubmission,
  visibleSlots,
} from './studioLogic';

const slot = (over: Partial<TemplateSlot> & { key: string }): TemplateSlot => ({
  label: over.key,
  type: 'text',
  target: 'image',
  required: false,
  default_value: null,
  options: null,
  max_length: null,
  reference_role: null,
  ...over,
});

const template = (over: Partial<TemplateDetail> = {}): TemplateDetail => ({
  id: 't1',
  slug: 'poster-promo-produk',
  name: 'Poster',
  description: '',
  category: 'poster',
  mode: 't2i',
  subject: 'product',
  aspect_ratio: '4:5',
  requires_consent: false,
  preview_url: null,
  text_zones: [],
  example_references: [],
  disclaimer: null,
  slots: [
    slot({ key: 'product', required: true, default_value: 'a snack', max_length: 20, reference_role: 'product' }),
    slot({
      key: 'lighting',
      type: 'select',
      default_value: 'soft',
      options: [
        { value: 'soft', label: 'Lembut' },
        { value: 'warm', label: 'Hangat' },
      ],
    }),
    slot({ key: 'remarks', type: 'textarea', default_value: 'clean' }),
    slot({ key: 'title', target: 'overlay', required: true, max_length: 10 }),
    slot({ key: 'cta', target: 'overlay' }),
  ],
  ...over,
});

describe('default template', () => {
  it('opens on the first product template and falls back to whatever is published', () => {
    const list = [
      { subject: 'human_model' as const },
      { subject: 'product' as const },
    ];
    expect(pickDefaultTemplate(list)).toBe(list[1]);
    expect(pickDefaultTemplate([{ subject: 'human_model' as const }])).toEqual({ subject: 'human_model' });
    expect(pickDefaultTemplate([])).toBeUndefined();
  });
});

describe('slots', () => {
  it('hides the remarks slot (the free remarks field feeds it) and splits image/overlay', () => {
    const t = template();
    expect(visibleSlots(t).map((s) => s.key)).toEqual(['product', 'lighting', 'title', 'cta']);
    expect(imageSlots(t).map((s) => s.key)).toEqual(['product', 'lighting']);
    expect(overlaySlots(t).map((s) => s.key)).toEqual(['title', 'cta']);
  });

  it('starts only the text slots, so nothing the creator cannot see is prefilled', () => {
    expect(initialSlotValues(template())).toEqual({ title: '', cta: '' });
  });

  it('requires a slot only when it is required and has no default (same rule as the server)', () => {
    const errors = validateSlotValues(template(), { product: '', lighting: 'soft', title: '', cta: '' });
    expect(errors).toEqual({ 'slot_values.title': 'Wajib diisi' });
  });

  it('flags values that are too long or not among the options', () => {
    const errors = validateSlotValues(template(), { product: 'x'.repeat(21), lighting: 'nope', title: 'ok', cta: '' });
    expect(errors['slot_values.product']).toBe('Maksimal 20 karakter');
    expect(errors['slot_values.lighting']).toBe('Pilihan tidak valid');
    expect(errors['slot_values.title']).toBeUndefined();
  });

  it('sends only the text slots, trimmed, without empty values', () => {
    // The image slots are not in the form any more: the server fills them from the template's own defaults.
    const values = buildSlotValues(template(), { product: '  keripik ', lighting: 'soft', title: 'Hai', cta: '   ', unknown: 'x', remarks: 'y' });
    expect(values).toEqual({ title: 'Hai' });
  });

});

describe('consent', () => {
  it('is needed for every human-model template, whatever the mode', () => {
    expect(needsConsent({ subject: 'product', requires_consent: false })).toBe(false);
    expect(needsConsent({ subject: 'human_model', requires_consent: true })).toBe(true);
    expect(needsConsent({ subject: 'product', requires_consent: true })).toBe(true);
    expect(needsConsent(null)).toBe(false);
  });
});

describe('buildGenerationRequest', () => {
  const base = { template: template(), values: { product: ' keripik ', lighting: 'warm', title: 'Hai', cta: '' }, remarks: '  cahaya pagi  ', consent: false };

  it('always asks for text-to-image, with trimmed values and remarks and no references', () => {
    const body = buildGenerationRequest(base);
    expect(body).toEqual({
      template_slug: 'poster-promo-produk',
      mode: 't2i',
      slot_values: { title: 'Hai' },
      remarks: 'cahaya pagi',
    });
    expect(body.reference_ids).toBeUndefined();
    expect('consent_confirmed' in body).toBe(false);
  });

  it('omits empty remarks', () => {
    const body = buildGenerationRequest({ ...base, remarks: '   ' });
    expect(body.remarks).toBeUndefined();
  });

  it('sends the consent flag when the template shows people', () => {
    const human = template({ subject: 'human_model', requires_consent: true });
    expect(buildGenerationRequest({ ...base, template: human, consent: true }).consent_confirmed).toBe(true);
  });

  it('caps remarks at 1000 characters', () => {
    const body = buildGenerationRequest({ ...base, remarks: 'a'.repeat(1500) });
    expect(body.remarks).toHaveLength(1000);
  });
});

describe('validateSubmission', () => {
  const t = template();
  const ok = { product: 'x', lighting: 'soft', title: 'Hai', cta: '' };

  it('sends a filled form through', () => {
    expect(validateSubmission({ template: t, values: ok })).toEqual({});
  });

  it('stops on a mandatory slot that is empty, like the server does', () => {
    expect(validateSubmission({ template: t, values: { ...ok, title: '' } })).toEqual({ 'slot_values.title': 'Wajib diisi' });
  });
});

describe('submitBlock', () => {
  const free = { template: {}, remainingToday: 5, consentNeeded: false, consentGiven: false, generating: false };

  it('lets a ready form through', () => {
    expect(submitBlock(free)).toBeNull();
    expect(submitBlock({ ...free, remainingToday: null })).toBeNull();
  });

  it('blocks on the daily limit, missing consent and a running generation (in that priority)', () => {
    expect(submitBlock({ ...free, template: null })).toBe('no_template');
    expect(submitBlock({ ...free, remainingToday: 0 })).toBe('daily_limit');
    expect(submitBlock({ ...free, consentNeeded: true })).toBe('consent');
    expect(submitBlock({ ...free, consentNeeded: true, consentGiven: true })).toBeNull();
    expect(submitBlock({ ...free, generating: true, remainingToday: 0 })).toBe('generating');
    expect(submitBlock({ ...free, remainingToday: 0, consentNeeded: true })).toBe('daily_limit');
  });
});

describe('stepper mapping', () => {
  it('maps the real progress_step onto the four steps', () => {
    expect(stepOfProgress('analysis')).toBe(1);
    expect(stepOfProgress('compose')).toBe(2);
    expect(stepOfProgress('generate')).toBe(3);
    expect(stepOfProgress('composite')).toBe(3);
    expect(stepOfProgress('done')).toBe(4);
    expect(stepOfProgress(null)).toBe(1);
  });

  it('marks earlier steps done and the current one running', () => {
    expect(stepperStates(null)).toEqual(['pending', 'pending', 'pending', 'pending']);
    expect(stepperStates({ status: 'queued', progress_step: null })).toEqual(['running', 'pending', 'pending', 'pending']);
    expect(stepperStates({ status: 'running', progress_step: 'compose' })).toEqual(['done', 'running', 'pending', 'pending']);
    expect(stepperStates({ status: 'running', progress_step: 'composite' })).toEqual(['done', 'done', 'running', 'pending']);
  });

  it('finishes all four on done and shows where a failure stopped', () => {
    expect(stepperStates({ status: 'done', progress_step: 'done' })).toEqual(['done', 'done', 'done', 'done']);
    expect(stepperStates({ status: 'failed', progress_step: 'generate' })).toEqual(['done', 'done', 'failed', 'pending']);
  });
});

describe('remarks advice', () => {
  it('warns when the description asks the model to draw text, which the app does itself', () => {
    expect(remarksAdvice('Gunakan tipografi modern dan tebal', '4:5')).toMatch(/ditambahkan otomatis/);
    expect(remarksAdvice('tambahkan text di bawah', '4:5')).toMatch(/ditambahkan otomatis/);
    expect(remarksAdvice('latar meja kayu hangat, cahaya golden hour', '4:5')).toBeNull();
    expect(remarksAdvice('   ', '4:5')).toBeNull();
  });

  it('warns when the description names another ratio, because the template wins', () => {
    expect(remarksAdvice('poster vertikal 9:16, subjek di tengah', '4:5')).toMatch(/9:16.*4:5/);
    expect(remarksAdvice('poster 4:5, subjek di tengah', '4:5')).toBeNull();
  });
});

describe('honest reference badge', () => {
  it('says whether the reference was really used', () => {
    expect(referenceBadge({ used_reference_image: true, reference_count_used: 2 })).toBe('Referensi: Dipakai langsung (2)');
    expect(referenceBadge({ used_reference_image: false, reference_count_used: 0 })).toBe('Teks saja');
    expect(referenceBadge({ used_reference_image: false, reference_count_used: 0, references: [{ id: 'ref-1', role: 'style' }] })).toBe('Referensi: Arahan visual');
  });
});

describe('English brief for the image model', () => {
  const translation = { text: 'chicken satay skewers with peanut sauce', from: 'sate ayam bumbu kacang' };

  it('translates once per description, then reuses the confirmed copy', () => {
    expect(needsBriefTranslation({ remarks: 'sate ayam bumbu kacang', translation: null })).toBe(true);
    expect(needsBriefTranslation({ remarks: 'sate ayam bumbu kacang', translation })).toBe(false);
    expect(briefForModel({ remarks: 'sate ayam bumbu kacang', translation })).toBe('chicken satay skewers with peanut sauce');
  });

  it('asks again after the creator edits the description', () => {
    expect(needsBriefTranslation({ remarks: 'sate ayam bumbu kacang, tambah lontong', translation })).toBe(true);
    expect(briefForModel({ remarks: 'sate ayam bumbu kacang, tambah lontong', translation })).toBe('sate ayam bumbu kacang, tambah lontong');
  });

  it('does nothing for an empty description, and ignores the copy of another one', () => {
    expect(needsBriefTranslation({ remarks: '   ', translation: null })).toBe(false);
    expect(briefForModel({ remarks: '', translation })).toBe('');
  });

  it('sends the edited English text, capped at the field ceiling', () => {
    const edited = { text: 'x'.repeat(1200), from: 'sate ayam' };
    expect(needsBriefTranslation({ remarks: 'sate ayam', translation: edited })).toBe(false);
    expect(briefForModel({ remarks: 'sate ayam', translation: edited })).toHaveLength(1000);
  });
});
