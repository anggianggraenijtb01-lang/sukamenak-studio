/**
 * Prompt generator: which kinds of prompt the page can produce, the instruction the text model gets for
 * each of them, and the deterministic fallback used when no text model is configured or the call fails.
 *
 * The fallback matters: the page must still answer without a provider key, exactly like the video prompt
 * builder it replaces by default.
 */
import {
  buildVideoPrompt,
  CONTENT_LABELS,
  PLATFORM_LABELS,
  type Aspect,
  type ContentType,
  type SocialPlatform,
  type VideoEnergy,
  type VideoModel,
  type VideoStyle,
} from './videoPrompt.js';

export const PROMPT_KINDS = ['video', 'image', 'social', 'copy'] as const;
export type PromptKind = (typeof PROMPT_KINDS)[number];

export const PROMPT_KIND_LABELS: Record<PromptKind, string> = {
  video: 'Prompt video',
  image: 'Prompt gambar',
  social: 'Caption media sosial',
  copy: 'Teks iklan',
};

export interface PromptGeneratorInput {
  brief: string;
  kind: PromptKind;
  language: 'id' | 'en';
  /** Only meaningful for `video`; kept so the deterministic plan can be reused. */
  model: VideoModel;
  /** The network it will be published on; the content type says which format inside that network. */
  platform: SocialPlatform;
  content_type: ContentType;
  duration_seconds: number;
  aspect: Aspect;
  style: VideoStyle;
  energy: VideoEnergy;
  with_audio: boolean;
}

const SYSTEM_PREFIX =
  'Kamu penulis prompt untuk pembuat konten UMKM Indonesia. Balas HANYA prompt siap tempel, tanpa pembuka, ' +
  'tanpa penjelasan, tanpa tanda kutip pembungkus, tanpa daftar bernomor kecuali diminta. ' +
  'Tulis deskripsinya langsung, jangan menulis perintah seperti "buat video ..." atau "tulis caption ..." — ' +
  'hasilmu akan ditempel ke model lain, jadi bunyinya harus seperti prompt yang sudah jadi.';

const KIND_INSTRUCTIONS: Record<PromptKind, string> = {
  video:
    'Tulis satu prompt video yang siap ditempel ke model video (Veo 3, Sora 2, Kling, Runway Gen-4, Pika). ' +
    'Sebutkan subjek, aksi, gerak kamera, cahaya, tempo, rasio, dan durasi dalam kalimat mengalir. ' +
    'Jangan menaruh teks apa pun di dalam gambar.',
  image:
    'Tulis satu prompt gambar untuk model text-to-image. Sebutkan subjek utama, komposisi, sudut kamera, ' +
    'cahaya, latar, palet warna, dan gaya visual. Sisakan ruang kosong bila nanti akan ditambah teks.',
  social:
    'Tulis caption media sosial yang siap posting: satu baris pembuka yang menghentikan gulir, dua sampai ' +
    'tiga kalimat manfaat konkret, satu ajakan bertindak, lalu tiga sampai lima tagar relevan. ' +
    'Bahasa manusiawi, tanpa emoji berlebihan.',
  copy:
    'Tulis naskah iklan pendek siap pakai: judul, tiga kalimat isi yang menyebut manfaat dan alasan percaya, ' +
    'lalu satu ajakan bertindak. Ringkas, konkret, tanpa klise seperti "solusi terbaik".',
};

/** Short, per-kind specifics the model needs to honour the form fields. */
function kindContext(input: PromptGeneratorInput): string {
  const lang = input.language === 'id' ? 'Indonesia' : 'Inggris';
  const where = `${PLATFORM_LABELS[input.platform]} (${CONTENT_LABELS[input.content_type]})`;
  const shared = `Rasio ${input.aspect}, untuk ${where}, gaya ${input.style}, tempo ${input.energy}. Tulis dalam bahasa ${lang}.`;
  if (input.kind !== 'video') return shared;
  return `${shared} Model tujuan ${input.model}, durasi ${input.duration_seconds} detik, ${
    input.with_audio ? 'sertakan arahan audio/dialog' : 'tanpa audio'
  }.`;
}

/** One short role line; the task itself travels in the user turn, which stops models echoing the instruction. */
export const SYSTEM_PROMPT = SYSTEM_PREFIX;

const KIND_OUTPUT: Record<PromptKind, string> = {
  video: 'satu paragraf prompt video',
  image: 'satu paragraf prompt gambar',
  social: 'caption siap posting',
  copy: 'naskah iklan siap pakai',
};

/**
 * The user turn: task, the settings it must honour, then the brief. Models that get the task in the system
 * prompt and only a bare brief in the user turn tend to restate the task instead of writing the prompt.
 */
export function userPromptFor(input: PromptGeneratorInput): string {
  return [
    KIND_INSTRUCTIONS[input.kind],
    kindContext(input),
    `Brief dari pengguna: ${input.brief.trim()}`,
    `Balas dengan ${KIND_OUTPUT[input.kind]} saja.`,
  ].join('\n\n');
}

const STYLE_WORD: Record<VideoStyle, { id: string; en: string }> = {
  cinematic: { id: 'sinematik, kontras lembut, warna hangat', en: 'cinematic, soft contrast, warm grade' },
  ugc: { id: 'gaya UGC direkam sendiri dengan ponsel', en: 'honest UGC look, shot on a phone' },
  product: { id: 'iklan produk bersih, latar minimalis', en: 'clean product commercial, minimal set' },
  documentary: { id: 'dokumenter natural, cahaya siang', en: 'natural documentary, available daylight' },
  animasi: { id: 'animasi 2D ramah, warna cerah', en: 'friendly 2D animation, bright palette' },
};

/**
 * Deterministic prompt for the non-video kinds (video reuses `buildVideoPrompt`). Deliberately plain: it
 * exists so the feature works with no provider key, and it is replaced by the model's answer when there is one.
 */
export function buildStaticPrompt(input: PromptGeneratorInput): string {
  const style = STYLE_WORD[input.style][input.language];
  const brief = input.brief.trim().replace(/\s+/g, ' ');
  if (input.language === 'en') {
    const subject = `A ${input.aspect} ${input.style} composition of ${brief}, ${style}.`;
    return input.kind === 'social'
      ? `${brief}\n\nCoba sekarang, bedanya terasa.\n\n#UMKM #ProdukLokal #${PLATFORM_LABELS[input.platform]}`
      : input.kind === 'copy'
        ? `${brief}\n\n${style}. Dibuat dengan bahan pilihan dan dikerjakan oleh warga desa.\n\nPesan sekarang.`
        : `${subject} Clear focal subject, soft directional light, uncluttered background, room for a headline.`;
  }
  const subject = `Komposisi ${input.aspect} bergaya ${input.style} untuk ${brief}, ${style}.`;
  return input.kind === 'social'
    ? `${brief}\n\nCoba sekarang, bedanya terasa.\n\n#UMKM #ProdukLokal #${PLATFORM_LABELS[input.platform]}`
    : input.kind === 'copy'
      ? `${brief}\n\n${style}. Dibuat dengan bahan pilihan dan dikerjakan oleh warga desa.\n\nPesan sekarang.`
      : `${subject} Subjek utama jelas, cahaya lembut dari satu arah, latar tidak ramai, ada ruang kosong untuk judul.`;
}

export interface PromptScaffold {
  prompt: string;
  negative_prompt: string;
  tips: string[];
  /** Present for `video` only: the beat plan the deterministic builder derived. */
  shot_list: ReturnType<typeof buildVideoPrompt>['shot_list'];
  settings: ReturnType<typeof buildVideoPrompt>['settings'] | null;
}

/** Deterministic scaffold: the fallback prompt plus the advice/plan that always accompanies the answer. */
export function buildScaffold(input: PromptGeneratorInput): PromptScaffold {
  if (input.kind === 'video') {
    const plan = buildVideoPrompt(input);
    return { prompt: plan.prompt, negative_prompt: plan.negative_prompt, tips: plan.tips, shot_list: plan.shot_list, settings: plan.settings };
  }
  return {
    prompt: buildStaticPrompt(input),
    negative_prompt: '',
    tips: [
      'Tempel prompt ke model gambar, lalu simpan hasilnya di Riwayat & Unduhan.',
      'Sebut satu subjek utama saja; dua subjek membuat model bingung.',
    ],
    shot_list: [],
    settings: null,
  };
}
