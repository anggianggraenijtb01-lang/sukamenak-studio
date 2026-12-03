import type { Capability, ProviderName } from '../../providers/types.js';

export interface SeedModel {
  name: string;
  provider: ProviderName;
  capability: Capability;
  model_id: string;
  base_url?: string;
  /** Name of the environment variable that holds the key; never the key itself. */
  api_key_env?: string;
  is_active: boolean;
  is_default: boolean;
  priority: number;
  notes?: string;
}

const MOCK: SeedModel[] = (
  [
    ['Mock Vision', 'vision', 'mock-vision-1'],
    ['Mock Text', 'text', 'mock-text-1'],
    ['Mock Text-to-Image', 't2i', 'mock-t2i-1'],
    ['Mock Image-to-Image', 'i2i', 'mock-i2i-1'],
  ] as const
).map(([name, capability, model_id]) => ({
  name,
  provider: 'mock' as const,
  capability,
  model_id,
  is_active: true,
  is_default: true,
  // High on purpose: `listActiveModels` sorts by is_default then priority, so an activated real model has to be
  // able to overtake the mock default (`npm run models:activate`) instead of always losing to it.
  priority: 900,
  notes: 'Penyedia deterministik tanpa API key untuk pengembangan dan pengujian (default sesuai pertanyaan terbuka PRD Q-01).',
}));

const NOTE =
  'Kandidat pengujian bagian 7 PRD. Belum aktif sampai variabel API key-nya diisi dan model diuji; periksa model_id terhadap dokumentasi penyedia sebelum mengaktifkan.';

const candidate = (
  name: string,
  provider: ProviderName,
  capability: Capability,
  model_id: string,
  api_key_env: string,
  base_url?: string,
  priority = 200,
): SeedModel => ({ name, provider, capability, model_id, api_key_env, base_url, is_active: false, is_default: false, priority, notes: NOTE });

const OPENAI = 'https://api.openai.com/v1';
const DEEPSEEK = 'https://api.deepseek.com';
const ARK = 'https://ark.ap-southeast.bytepluses.com/api/v3';
/** The tenant's own OpenCode-style gateway: one key, `ocg/<model>` ids, OpenAI-compatible. */
const NINEROUTER = 'https://9router-praktikum.d3si.top/v1';

/** PRD section 7 testing candidates. All inactive: admins enable them after testing. */
const CANDIDATES: SeedModel[] = [
  candidate('DeepSeek V4.1 Flash (text)', 'openai_compat', 'text', 'deepseek-v4.1-flash', 'DEEPSEEK_API_KEY', DEEPSEEK),
  // Prompt generator: same model through the tenant's gateway, which is what production actually uses.
  candidate('9Router DeepSeek V4.1 Flash (text)', 'openai_compat', 'text', 'ocg/deepseek-v4.1-flash', 'PROVIDER_KEY_9ROUTER', NINEROUTER),
  // Vision on the free tier of the same gateway: `oc/*` ids are the free catalogue, `ocg/*` need OpenCode Go.
  candidate('9Router Mimo v2.6 Flash (vision, free)', 'openai_compat', 'vision', 'oc/mimo-v2.6-flash-free', 'PROVIDER_KEY_9ROUTER', NINEROUTER),
  candidate('Gemini Flash (vision)', 'gemini', 'vision', 'gemini-flash-latest', 'GEMINI_API_KEY'),
  candidate('Gemini Flash (text)', 'gemini', 'text', 'gemini-flash-latest', 'GEMINI_API_KEY'),
  candidate('Gemini Nano Banana 2 (t2i)', 'gemini', 't2i', 'gemini-3.1-flash-image-preview', 'GEMINI_API_KEY'),
  candidate('Gemini Nano Banana 2 (i2i)', 'gemini', 'i2i', 'gemini-3.1-flash-image-preview', 'GEMINI_API_KEY'),
  candidate('DALL-E 3 (t2i)', 'openai_compat', 't2i', 'dall-e-3', 'OPENAI_API_KEY', OPENAI),
  candidate('FLUX.1 schnell (t2i)', 'fal', 't2i', 'fal-ai/flux/schnell', 'FAL_KEY'),
  candidate('FLUX.1 dev (t2i)', 'fal', 't2i', 'fal-ai/flux/dev', 'FAL_KEY'),
  candidate('FLUX.1 dev (i2i)', 'fal', 'i2i', 'fal-ai/flux/dev/image-to-image', 'FAL_KEY'),
  candidate('Stable Diffusion 3.5 (t2i)', 'fal', 't2i', 'fal-ai/stable-diffusion-v35-large', 'FAL_KEY'),
  candidate('Qwen-Image (t2i)', 'fal', 't2i', 'fal-ai/qwen-image', 'FAL_KEY'),
  candidate('DeepFloyd IF (t2i)', 'fal', 't2i', 'fal-ai/if', 'FAL_KEY'),
  candidate('Imagen (t2i)', 'gemini', 't2i', 'imagen-4.0-generate-001', 'GEMINI_API_KEY'),
  candidate('Seedream (t2i)', 'openai_compat', 't2i', 'seedream-4-0-250828', 'ARK_API_KEY', ARK),
  candidate('Seedream (i2i)', 'openai_compat', 'i2i', 'seedream-4-0-250828', 'ARK_API_KEY', ARK),
  // Free tier: 10,000 neurons/day, measured at 172.8 for one 1024x1024 flux-1-schnell render.
  candidate('Cloudflare FLUX.1 schnell (t2i)', 'cloudflare', 't2i', '@cf/black-forest-labs/flux-1-schnell', 'CF_API_TOKEN'),
  // Measured 20 Nov 2026: SDXL returns a clean scene without lettering where flux-1-schnell paints its own
  // gibberish text, and it is cheaper per render. Kept as a second t2i candidate so an admin can pick.
  candidate('Cloudflare SDXL (t2i)', 'cloudflare', 't2i', '@cf/stabilityai/stable-diffusion-xl-base-1.0', 'CF_API_TOKEN'),
  candidate('Cloudflare FLUX.2 klein (i2i)', 'cloudflare', 'i2i', '@cf/black-forest-labs/flux-2-klein-4b', 'CF_API_TOKEN'),
];

export const SEED_MODELS: readonly SeedModel[] = [...MOCK, ...CANDIDATES];
