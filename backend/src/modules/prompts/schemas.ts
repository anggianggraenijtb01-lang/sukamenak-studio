import { z } from 'zod';
import { PROMPT_KINDS } from '../../engine/promptKinds.js';
import { ASPECTS, CONTENT_TYPES, SOCIAL_PLATFORMS, VIDEO_ENERGIES, VIDEO_MODELS, VIDEO_STYLES } from '../../engine/videoPrompt.js';

const promptText = z.string().trim().min(1, 'Teks wajib diisi').max(4000, 'Maksimal 4000 karakter');

export const analyzeSchemas = { body: z.object({ text: promptText }) };
export const improveSchemas = { body: z.object({ text: promptText }) };
export const researchSchemas = { body: z.object({ query: z.string().trim().min(2).max(120) }).strict() };

/** Same ceiling as the studio's description field (`MAX_REMARKS_LENGTH`). */
export const translateSchemas = {
  body: z.object({ text: z.string().trim().min(5, 'Ceritakan minimal 5 karakter').max(1000, 'Maksimal 1000 karakter') }),
};

export const idParams = { params: z.object({ id: z.string().uuid() }) };

export const listPromptsSchemas = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    source: z.enum(['manual', 'imported', 'generated']).optional(),
  }),
};

export const createPromptSchemas = {
  body: z.object({
    title: z.string().trim().min(1).max(120),
    body: promptText,
    source: z.enum(['manual', 'imported']).default('manual'),
  }),
};

export const updatePromptSchemas = {
  params: idParams.params,
  body: z
    .object({
      title: z.string().trim().min(1).max(120).optional(),
      body: promptText.optional(),
    })
    .refine((v) => v.title !== undefined || v.body !== undefined, { message: 'Tidak ada perubahan yang dikirim' }),
};

export const videoPromptSchemas = {
  body: z
    .object({
      brief: z.string().trim().min(5, 'Ceritakan minimal 5 karakter tentang produk atau acara').max(600, 'Maksimal 600 karakter'),
      model: z.enum(VIDEO_MODELS).default('veo3'),
      platform: z.enum(SOCIAL_PLATFORMS).default('instagram'),
      content_type: z.enum(CONTENT_TYPES).default('reels'),
      duration_seconds: z.coerce.number().int().min(3).max(60).default(8),
      aspect: z.enum(ASPECTS).default('9:16'),
      style: z.enum(VIDEO_STYLES).default('product'),
      energy: z.enum(VIDEO_ENERGIES).default('hangat'),
      language: z.enum(['id', 'en']).default('id'),
      with_audio: z.boolean().default(true),
    })
    .strict(),
};

/** Prompt generator: the same brief/options as the video page, plus which kind of prompt is wanted. */
export const generatePromptSchemas = {
  body: z
    .object({
      brief: z.string().trim().min(5, 'Ceritakan minimal 5 karakter tentang produk atau acara').max(600, 'Maksimal 600 karakter'),
      kind: z.enum(PROMPT_KINDS).default('image'),
      model: z.enum(VIDEO_MODELS).default('veo3'),
      platform: z.enum(SOCIAL_PLATFORMS).default('instagram'),
      content_type: z.enum(CONTENT_TYPES).default('reels'),
      duration_seconds: z.coerce.number().int().min(3).max(60).default(8),
      aspect: z.enum(ASPECTS).default('9:16'),
      style: z.enum(VIDEO_STYLES).default('product'),
      energy: z.enum(VIDEO_ENERGIES).default('hangat'),
      language: z.enum(['id', 'en']).default('id'),
      with_audio: z.boolean().default(true),
    })
    .strict(),
};
