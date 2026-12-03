import { describe, expect, it } from 'vitest';
import {
  ASPECTS,
  buildVideoPrompt,
  CONTENT_TYPES,
  MAX_PROMPT_DURATION,
  PLATFORM_LABELS,
  SOCIAL_PLATFORMS,
  VIDEO_MODELS,
  type VideoPromptInput,
} from '../../src/engine/videoPrompt.js';

const base: VideoPromptInput = {
  brief: 'keripik tempe renyah kemasan 250 gram',
  model: 'veo3',
  platform: 'instagram',
  content_type: 'reels',
  duration_seconds: 8,
  aspect: '9:16',
  style: 'product',
  energy: 'hangat',
  language: 'id',
  with_audio: true,
};

const build = (patch: Partial<VideoPromptInput> = {}) => buildVideoPrompt({ ...base, ...patch });

describe('buildVideoPrompt', () => {
  it('always names the brief and the aspect ratio', () => {
    for (const model of VIDEO_MODELS) {
      const out = build({ model });
      expect(out.prompt).toContain('keripik tempe renyah kemasan 250 gram');
      expect(out.settings.aspect_ratio).toBe('9:16');
      expect(out.settings.model).toBe(model);
      expect(out.negative_prompt.length).toBeGreaterThan(0);
    }
  });

  it('splits the requested duration across the shots, and the parts add up', () => {
    for (const duration of [3, 5, 8, 12, 30, 60]) {
      const out = build({ duration_seconds: duration });
      const total = out.shot_list.reduce((sum, s) => sum + s.seconds, 0);
      expect(total, `duration ${duration}`).toBe(out.settings.duration_seconds);
      expect(out.shot_list.every((s) => s.seconds >= 1)).toBe(true);
    }
  });

  it('clamps a duration no model will honour', () => {
    expect(build({ duration_seconds: 600 }).settings.duration_seconds).toBe(MAX_PROMPT_DURATION);
    expect(build({ duration_seconds: 1 }).settings.duration_seconds).toBe(3);
  });

  it('gives Veo 3 one paragraph and an audio line', () => {
    const out = build({ model: 'veo3' });
    expect(out.prompt).not.toContain('\n');
    expect(out.prompt).toContain('Audio:');
    expect(out.settings.audio).toBe(true);
  });

  it('gives Sora 2 a numbered shot list and drops the audio line when asked', () => {
    const out = build({ model: 'sora2', with_audio: false, language: 'en' });
    expect(out.prompt.split('\n').length).toBeGreaterThan(2);
    expect(out.prompt).toContain('1. (');
    expect(out.prompt).not.toContain('Audio:');
    expect(out.settings.audio).toBe(false);
  });

  it('starts a Kling prompt with the movement', () => {
    const out = build({ model: 'kling' });
    expect(out.prompt.startsWith(out.shot_list[0]!.camera)).toBe(true);
    expect(out.negative_prompt).toContain('morfing');
  });

  it('warns when the duration is past the model sweet spot, and when audio is unsupported', () => {
    const long = build({ model: 'pika', duration_seconds: 30 });
    expect(long.tips.some((t) => t.includes('paling stabil'))).toBe(true);
    expect(long.tips.some((t) => t.includes('tidak menghasilkan audio'))).toBe(true);
    expect(long.settings.audio).toBe(false);
  });

  it('keeps the English and Indonesian versions apart', () => {
    const id = build({ model: 'runway', language: 'id' });
    const en = build({ model: 'runway', language: 'en' });
    expect(id.prompt).not.toBe(en.prompt);
    expect(id.prompt).toContain('sinematik'.slice(0, 3) === 'sin' ? 'iklan produk bersih' : '');
    expect(en.prompt).toContain('clean product commercial');
  });

  it('is deterministic: the same input always gives the same prompt', () => {
    expect(build({ model: 'sora2' })).toEqual(build({ model: 'sora2' }));
  });

  it('names the network and the format separately, because Shorts is not a platform', () => {
    const out = build({ model: 'veo3', platform: 'youtube', content_type: 'shorts' });
    expect(out.prompt).toContain('YouTube Shorts');
    for (const platform of SOCIAL_PLATFORMS) {
      for (const content of CONTENT_TYPES) {
        expect(build({ model: 'veo3', platform, content_type: content }).prompt).toContain(
          `${PLATFORM_LABELS[platform]} `,
        );
      }
    }
  });

  it('gives Shorts/Reels the lively audio bed and a long upload the quiet one', () => {
    expect(build({ platform: 'youtube', content_type: 'shorts' }).prompt).toContain('riuh pasar');
    expect(build({ platform: 'youtube', content_type: 'long' }).prompt).toContain('ruangan tenang');
  });

  it('accepts every ratio the form offers, card sizes included', () => {
    for (const aspect of ASPECTS) {
      expect(build({ aspect }).settings.aspect_ratio).toBe(aspect);
    }
    expect(ASPECTS).toEqual(expect.arrayContaining(['9:16', '4:5', '1:1', '16:9', '3:4', '2:3', '4:3']));
  });
});
