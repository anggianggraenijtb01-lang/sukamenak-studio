/**
 * Video *prompt* builder: turns a short brief into the text a video model (Veo 3, Sora 2, Kling, Runway,
 * Pika) wants, ready to paste. Pure and deterministic — no provider call, no queue, nothing to render here.
 *
 * Each model wants a different shape, which is the whole point of this file:
 *  - Veo 3 reads a single natural-language paragraph and gets audio from an `Audio:` line.
 *  - Sora 2 wants the shot described physically, cut by cut, with dialogue in quotes.
 *  - Kling is motion-first and leans on a negative prompt.
 *  - Runway likes short sentences with a named camera move.
 *  - Pika wants one or two lines plus a style tag.
 */

export const VIDEO_MODELS = ['veo3', 'sora2', 'kling', 'runway', 'pika', 'generic'] as const;
export type VideoModel = (typeof VIDEO_MODELS)[number];

export const VIDEO_STYLES = ['cinematic', 'ugc', 'product', 'documentary', 'animasi'] as const;
export type VideoStyle = (typeof VIDEO_STYLES)[number];

export const VIDEO_ENERGIES = ['tenang', 'hangat', 'energik'] as const;
export type VideoEnergy = (typeof VIDEO_ENERGIES)[number];

/**
 * Where the result will be published, and what shape it takes there. A platform is a social network
 * (Instagram, TikTok, ...); Reels and Shorts are content types *inside* a network, which is the distinction the
 * form used to get wrong. Kept as two lists so the prompt can name both without guessing.
 */
export const SOCIAL_PLATFORMS = ['instagram', 'facebook', 'tiktok', 'threads', 'youtube'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  threads: 'Threads',
  youtube: 'YouTube',
};

export const CONTENT_TYPES = ['reels', 'shorts', 'feed', 'story', 'long'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];
export const CONTENT_LABELS: Record<ContentType, string> = {
  reels: 'Reels',
  shorts: 'Shorts',
  feed: 'Feed',
  story: 'Story',
  long: 'video panjang',
};

/** Ratios offered for a prompt: portrait, square, landscape and the three card sizes designers ask for. */
export const ASPECTS = ['9:16', '16:9', '1:1', '4:5', '3:4', '2:3', '4:3'] as const;
export type Aspect = (typeof ASPECTS)[number];

export interface VideoPromptInput {
  brief: string;
  model: VideoModel;
  platform: SocialPlatform;
  content_type: ContentType;
  duration_seconds: number;
  aspect: Aspect;
  style: VideoStyle;
  energy: VideoEnergy;
  language: 'id' | 'en';
  with_audio: boolean;
}

export interface VideoShot {
  index: number;
  /** Seconds this beat covers, summing to the requested duration. */
  seconds: number;
  beat: string;
  shot: string;
  camera: string;
  action: string;
  light: string;
}

export interface VideoPrompt {
  prompt: string;
  negative_prompt: string;
  shot_list: VideoShot[];
  settings: {
    model: VideoModel;
    aspect_ratio: string;
    duration_seconds: number;
    resolution: string;
    audio: boolean;
    /** The length the model is happiest with, so the user knows whether to trim. */
    sweet_spot: string;
  };
  tips: string[];
}

interface ModelProfile {
  label: string;
  resolution: string;
  /** Seconds this model handles well; longer asks get a tip. */
  sweetSpot: [number, number];
  audio: boolean;
  /** Extra camera vocabulary that model responds to. */
  camera: string;
  negative: string[];
  tips: string[];
}

const MODELS: Record<VideoModel, ModelProfile> = {
  veo3: {
    label: 'Google Veo 3',
    resolution: '1080x1920 (default)',
    sweetSpot: [4, 8],
    audio: true,
    camera: 'slow dolly in',
    negative: ['tanpa teks di layar', 'tanpa caption', 'tanpa watermark', 'tanpa logo palsu'],
    tips: [
      'Veo 3 paling suka satu paragraf mengalir, bukan daftar shot. Tempel bagian "Prompt" saja.',
      'Tulis dialog langsung di dalam tanda kutip pada baris Audio; Veo 3 menyuarakannya.',
      'Klip per generasi 4–8 detik. Untuk 15 detik, buat dua generasi lalu sambung di editor.',
    ],
  },
  sora2: {
    label: 'OpenAI Sora 2',
    resolution: '1080x1920',
    sweetSpot: [4, 12],
    audio: true,
    camera: 'handheld follow',
    negative: ['tanpa teks di layar', 'tanpa watermark'],
    tips: [
      'Sora 2 lebih patuh pada deskripsi fisik (bahan, berat, gerak) daripada kata sifat promosi.',
      'Sebutkan satu subjek utama saja per shot; subjek kedua membuat gerakan kacau.',
      'Dialog pendek di dalam tanda kutip lebih stabil daripada narasi panjang.',
    ],
  },
  kling: {
    label: 'Kling AI',
    resolution: '1080x1920',
    sweetSpot: [5, 10],
    audio: false,
    camera: 'orbit kanan pelan',
    negative: ['tanpa morfing wajah', 'tanpa tangan tambahan', 'tanpa distorsi anatomi', 'tanpa teks di layar'],
    tips: [
      'Kling paling bagus pada 5 atau 10 detik; pilih salah satu, bukan angka di antaranya.',
      'Negative prompt di sini berpengaruh besar — jangan dikosongkan.',
      'Awali prompt dengan gerakan, bukan dengan suasana: "kamera mendekat, tangan mengangkat produk...".',
    ],
  },
  runway: {
    label: 'Runway Gen-4',
    resolution: '1280x720 lalu upscale',
    sweetSpot: [5, 10],
    audio: false,
    camera: 'dolly in',
    negative: ['tanpa teks', 'tanpa watermark', 'tanpa gerakan kamera cepat'],
    tips: [
      'Runway membaca kalimat pendek lebih baik: satu subjek, satu gerakan, satu kamera per baris.',
      'Sebut satu gerakan kamera saja. Dua gerakan sekaligus membuat hasil goyang.',
      'Resolusi bawaan 720p; naikkan lewat upscale, bukan dengan memaksa 1080p di prompt.',
    ],
  },
  pika: {
    label: 'Pika',
    resolution: '1080x1920',
    sweetSpot: [3, 5],
    audio: false,
    camera: 'static',
    negative: ['tanpa teks', 'tanpa watermark'],
    tips: [
      'Pika paling cocok untuk klip 3–5 detik; pakai satu ide saja per klip.',
      'Tambahkan tag gaya di akhir, misalnya "product shot, soft light, 35mm".',
      'Untuk narasi panjang, rangkai beberapa klip Pika daripada memaksa satu klip panjang.',
    ],
  },
  generic: {
    label: 'Model generik',
    resolution: '1080x1920',
    sweetSpot: [4, 10],
    audio: false,
    camera: 'dolly in pelan',
    negative: ['tanpa teks di layar', 'tanpa watermark', 'tanpa distorsi anatomi'],
    tips: [
      'Urutan yang aman untuk hampir semua model: subjek, aksi, kamera, cahaya, gaya.',
      'Sebutkan rasio dan durasi di awal bila tool Anda membacanya dari teks.',
    ],
  },
};

const STYLE_WORDS: Record<VideoStyle, { id: string; en: string }> = {
  cinematic: { id: 'sinematik, kontras lembut, warna hangat', en: 'cinematic, soft contrast, warm grade' },
  ugc: { id: 'gaya UGC direkam sendiri dengan ponsel, jujur apa adanya', en: 'honest UGC look, shot on a phone' },
  product: { id: 'iklan produk bersih, latar minimalis', en: 'clean product commercial, minimal set' },
  documentary: { id: 'dokumenter natural, cahaya siang apa adanya', en: 'natural documentary, available daylight' },
  animasi: { id: 'animasi 2D ramah, warna cerah', en: 'friendly 2D animation, bright palette' },
};

const ENERGY_WORDS: Record<VideoEnergy, { id: string; en: string }> = {
  tenang: { id: 'tempo tenang dan lapang', en: 'calm, unhurried pacing' },
  hangat: { id: 'tempo hangat dan akrab', en: 'warm, friendly pacing' },
  energik: { id: 'tempo cepat dan bersemangat', en: 'fast, upbeat pacing' },
};

type Beat = { key: string; label: { id: string; en: string }; weight: number };

const BEATS: Beat[] = [
  { key: 'hook', label: { id: 'Pembuka', en: 'Hook' }, weight: 0.25 },
  { key: 'isi', label: { id: 'Isi', en: 'Body' }, weight: 0.35 },
  { key: 'aksi', label: { id: 'Aksi', en: 'Action' }, weight: 0.28 },
  { key: 'ajakan', label: { id: 'Ajakan', en: 'Call to action' }, weight: 0.12 },
];

/** Hook, then body, then a call to action. A very short clip keeps only the two ends. */
function planBeats(duration: number): Beat[] {
  const [hook, body, action, cta] = BEATS as [Beat, Beat, Beat, Beat];
  if (duration <= 6) return [hook, cta];
  if (duration <= 10) return [hook, body, cta];
  return BEATS;
}

/** Whole seconds per beat that always add up to `duration`. Nothing gets less than 2 s once there is room. */
function beatSeconds(total: number, beats: Beat[]): number[] {
  const weight = beats.reduce((sum, b) => sum + b.weight, 0);
  const raw = beats.map((b) => (b.weight / weight) * total);
  const floor = total >= beats.length * 2 ? 2 : 1;
  const rounded = raw.map((n) => Math.max(floor, Math.round(n)));
  let drift = total - rounded.reduce((a, b) => a + b, 0);
  for (let i = 0; drift !== 0 && i < rounded.length; i = (i + 1) % rounded.length) {
    const step = drift > 0 ? 1 : -1;
    const next = (rounded[i] ?? 0) + step;
    if (next >= 1) {
      rounded[i] = next;
      drift -= step;
    }
  }
  return rounded;
}

const CAMERA_BY_BEAT: { id: string; en: string }[] = [
  { id: 'kamera mendekat pelan ke produk', en: 'slow push in on the product' },
  { id: 'close-up detail tekstur', en: 'close-up on texture detail' },
  { id: 'tangan memakai produk, kamera mengikuti', en: 'hands using the product, camera follows' },
  { id: 'kamera menahan gambar, subjek tersenyum ke kamera', en: 'camera holds, subject looks to camera' },
];

const LIGHT_BY_STYLE: Record<VideoStyle, { id: string; en: string }> = {
  cinematic: { id: 'lampu samping lembut, bayangan panjang', en: 'soft side light, long shadows' },
  ugc: { id: 'cahaya jendela siang, tanpa lampu studio', en: 'daylight from a window, no studio lights' },
  product: { id: 'lampu lembut dari atas, latar bersih', en: 'soft top light, clean backdrop' },
  documentary: { id: 'cahaya alami ruangan', en: 'available room light' },
  animasi: { id: 'pencahayaan datar cerah', en: 'flat bright lighting' },
};

const pick = (pair: { id: string; en: string }, lang: 'id' | 'en') => pair[lang];

/** Odd durations above a minute, or below three seconds, get clamped: no model renders them usefully. */
export const MIN_PROMPT_DURATION = 3;
export const MAX_PROMPT_DURATION = 60;

export function buildVideoPrompt(input: VideoPromptInput): VideoPrompt {
  const model = MODELS[input.model];
  const lang = input.language;
  const duration = Math.min(MAX_PROMPT_DURATION, Math.max(MIN_PROMPT_DURATION, Math.round(input.duration_seconds)));
  const brief = input.brief.trim().replace(/\s+/g, ' ');
  const beats = planBeats(duration);
  const seconds = beatSeconds(duration, beats);

  const shotList: VideoShot[] = beats.map((beat, i) => ({
    index: i + 1,
    seconds: seconds[i] ?? 1,
    beat: beat.label[lang],
    shot: i === 0 ? (lang === 'id' ? `produk ${brief} penuh dalam bingkai` : `the product (${brief}) framed full`) : lang === 'id' ? `detail ${brief}` : `detail of ${brief}`,
    camera: (CAMERA_BY_BEAT[i % CAMERA_BY_BEAT.length] ?? CAMERA_BY_BEAT[0]!)[lang],
    action: i === 0 ? pick({ id: 'produk bergerak sedikit, latar diam', en: 'product settles, background still' }, lang) : pick({ id: 'satu gerakan jelas saja', en: 'one clear action only' }, lang),
    light: pick(LIGHT_BY_STYLE[input.style], lang),
  }));

  // A Reels/Shorts clip is a different animal from a long upload: the audio bed and the pacing assume it.
  const shortForm = input.content_type === 'reels' || input.content_type === 'shorts';
  const whereFor = lang === 'id'
    ? `untuk ${PLATFORM_LABELS[input.platform]} ${CONTENT_LABELS[input.content_type]}`
    : `for ${PLATFORM_LABELS[input.platform]} ${CONTENT_LABELS[input.content_type]}`;
  const styleWords = pick(STYLE_WORDS[input.style], lang);
  const energyWords = pick(ENERGY_WORDS[input.energy], lang);
  const audioLine =
    input.with_audio && model.audio
      ? lang === 'id'
        ? `Audio: suasana ${shortForm ? 'riuh pasar yang ramah' : 'ruangan tenang'}, tanpa musik berhak cipta. Dialog (opsional): "Coba sendiri, bedanya terasa."`
        : `Audio: ${shortForm ? 'friendly market ambience' : 'quiet room tone'}, no copyrighted music. Dialogue (optional): "Try it yourself, you can taste the difference."`
      : '';

  const shotLines = shotList.map(
    (s) =>
      `${s.index}. (${s.seconds}s) ${s.beat}: ${s.shot}; ${s.camera}; ${s.action}; ${s.light}`,
  );
  // Veo and the generic profile read a scene, not a numbered list: same beats, prose punctuation.
  const proseShots = shotList.map((s) =>
    lang === 'id'
      ? `${s.beat} selama ${s.seconds} detik: ${s.shot}, ${s.camera}, ${s.action}, ${s.light}.`
      : `${s.beat} for ${s.seconds} seconds: ${s.shot}, ${s.camera}, ${s.action}, ${s.light}.`,
  );

  // Each model gets the shape it reads best. Everything else (shot list, negatives) is shared.
  let body: string;
  switch (input.model) {
    case 'runway':
      body = [
        `${brief}.`,
        `${input.aspect} ${duration}s, ${styleWords}.`,
        ...shotList.map((s) => `${s.camera}. ${s.action}.`),
      ].join(' ');
      break;
    case 'pika':
      body = `${brief}, ${styleWords}, ${energyWords}. ${shotList[0]?.camera ?? model.camera}. One clear action, ${input.aspect}, ${duration}s.`;
      break;
    case 'kling':
      body = [
        `${shotList[0]?.camera ?? model.camera}: ${shotList[0]?.action ?? ''}.`,
        `Subjek: ${brief}.`,
        `Gerakan: ${shotList.map((s) => s.action).join(', ')}.`,
        `Cahaya: ${pick(LIGHT_BY_STYLE[input.style], lang)}. Gaya: ${styleWords}, ${energyWords}.`,
        `${input.aspect}, ${duration} detik.`,
      ].join(' ');
      break;
    case 'sora2':
      body = [
        `Bingkai ${input.aspect}, ${duration} detik, ${styleWords}, ${energyWords}. Subjek: ${brief}.`,
        ...shotLines,
        audioLine,
        lang === 'id' ? 'Fisika nyata: gerak mengikuti berat dan gesekan benda.' : 'Real physics: motion obeys weight and friction.',
      ]
        .filter(Boolean)
        .join('\n');
      break;
    default:
      // veo3 and generic: one flowing paragraph, which both read as a scene rather than a list.
      body = [
        lang === 'id'
          ? `Sebuah video ${input.aspect} berdurasi ${duration} detik ${whereFor}: ${brief}, ${styleWords}, ${energyWords}.`
          : `A ${input.aspect} video lasting ${duration} seconds ${whereFor}: ${brief}, ${styleWords}, ${energyWords}.`,
        proseShots.join(' '),
        audioLine,
        lang === 'id' ? 'Tanpa teks apa pun di dalam gambar.' : 'No text of any kind inside the frame.',
      ]
        .filter(Boolean)
        .join(' ');
  }

  const tips = [...model.tips];
  if (duration > model.sweetSpot[1]) {
    tips.push(
      lang === 'id'
        ? `${model.label} paling stabil di ${model.sweetSpot[0]}–${model.sweetSpot[1]} detik. Untuk ${duration} detik, buat beberapa klip lalu sambung.`
        : `${model.label} is steadiest at ${model.sweetSpot[0]}–${model.sweetSpot[1]}s. For ${duration}s, generate several clips and cut them together.`,
    );
  }
  if (input.with_audio && !model.audio) {
    tips.push(
      lang === 'id'
        ? `${model.label} tidak menghasilkan audio; tambahkan suara di editor.`
        : `${model.label} does not generate audio; add sound in an editor.`,
    );
  }

  return {
    prompt: body.trim(),
    negative_prompt: model.negative.join(', '),
    shot_list: shotList,
    settings: {
      model: input.model,
      aspect_ratio: input.aspect,
      duration_seconds: duration,
      resolution: model.resolution,
      audio: input.with_audio && model.audio,
      sweet_spot: `${model.sweetSpot[0]}–${model.sweetSpot[1]} s`,
    },
    tips,
  };
}
