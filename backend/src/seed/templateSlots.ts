import type { SeedCorePrompt } from './data/corePrompts.js';
import { SLOT_LIBRARY, type OverlaySlot, type SeedTemplate, type SlotBase } from './data/templates.js';

export interface ResolvedSlot extends SlotBase {
  key: string;
  /** 1-based blank position for slots that fill the core prompt; null for text-overlay slots. */
  blank_index: number | null;
  sort_order: number;
  overlay?: OverlaySlot;
}

/**
 * Expands a template spec into concrete slots. The n-th key in the core prompt's `blankKeys`
 * becomes the slot with blank_index n, so the blank count always matches by construction.
 */
export function resolveSlots(template: SeedTemplate, core: SeedCorePrompt): ResolvedSlot[] {
  const blankSlots = core.blankKeys.map((key, i): ResolvedSlot => {
    const base = SLOT_LIBRARY[key];
    if (!base) throw new Error(`Seed bug: unknown slot key "${key}" in core prompt ${core.key}`);
    return { ...base, ...template.slots[key], key, blank_index: i + 1, sort_order: i };
  });
  for (const key of Object.keys(template.slots)) {
    if (!core.blankKeys.includes(key)) {
      throw new Error(`Seed bug: template ${template.slug} overrides "${key}" which core prompt ${core.key} has no blank for`);
    }
  }
  const overlays = template.overlay_slots.map(
    (o, j): ResolvedSlot => ({
      key: o.key,
      label: o.label,
      type: o.type,
      required: o.required ?? false,
      max_length: o.max_length,
      default_value: o.default_value,
      blank_index: null,
      sort_order: 100 + j,
      overlay: o,
    }),
  );
  // A slot that fills itself from `default_value` cannot also be mandatory: the form would demand a value
  // the server then ignores. One rule here instead of editing every template.
  const usable = [...blankSlots, ...overlays].map((slot) =>
    slot.default_value !== undefined && slot.default_value !== null && slot.default_value !== '' ? { ...slot, required: false } : slot,
  );
  // The subject belongs to the creator. A seeded default ("a packaged Indonesian snack product", "an
  // Indonesian woman in her thirties") silently overrode the description: a satay brief produced a poster of a
  // snack pouch under the headline "sate ayam madura". Nobody who skips the field expects a stranger's product,
  // so these two slots start empty and the composer takes the subject from the description instead.
  return usable.map((slot) => (SUBJECT_SLOT_KEYS.has(slot.key) ? { ...slot, default_value: undefined } : slot));
}

/** Slots whose value is the thing in the picture, not a look. */
const SUBJECT_SLOT_KEYS = new Set(['product', 'model']);

