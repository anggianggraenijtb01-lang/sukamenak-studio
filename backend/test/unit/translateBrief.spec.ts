import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProviderError } from '../../src/providers/errors.js';
import type { ModelConfigRecord, ProviderAdapter } from '../../src/providers/types.js';

const resolveModels = vi.fn();
const getProvider = vi.fn();

vi.mock('../../src/providers/registry.js', () => ({
  resolveModels: (...args: unknown[]) => resolveModels(...args),
  getProvider: (...args: unknown[]) => getProvider(...args),
}));
vi.mock('../../src/lib/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { translateBriefToEnglish } = await import('../../src/engine/translateBrief.js');

const model = (provider: string, name: string): ModelConfigRecord =>
  ({ id: `id-${provider}`, name, provider, capability: 'text' }) as unknown as ModelConfigRecord;

const textAdapter = (answer: () => Promise<{ text: string; source: 'model'; costUsd: number }>): ProviderAdapter =>
  ({ improveText: vi.fn(answer) }) as unknown as ProviderAdapter;

describe('translateBriefToEnglish', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProvider.mockReset();
  });

  it('rewrites the brief with the first real text model and skips the mock', async () => {
    const adapter = textAdapter(async () => ({ text: 'chicken satay skewers with peanut sauce', source: 'model', costUsd: 0 }));
    getProvider.mockReturnValue(adapter);
    resolveModels.mockResolvedValue([model('mock', 'Mock'), model('openai_compat', 'DeepSeek')]);

    const out = await translateBriefToEnglish('sate ayam dengan bumbu kacang');

    expect(out).toEqual({ text: 'chicken satay skewers with peanut sauce', model: 'DeepSeek' });
    expect(adapter.improveText).toHaveBeenCalledTimes(1);
    const [config, input] = (adapter.improveText as ReturnType<typeof vi.fn>).mock.calls[0] as [ModelConfigRecord, { text: string; system: string }];
    expect(config.name).toBe('DeepSeek');
    expect(input.text).toBe('sate ayam dengan bumbu kacang');
    expect(input.system).toMatch(/English/);
  });

  it('keeps the next model when one fails or answers nothing', async () => {
    const failing = textAdapter(async () => {
      throw new ProviderError('PROVIDER_RATE_LIMITED', { httpStatus: 429 });
    });
    const empty = textAdapter(async () => ({ text: '   ', source: 'model', costUsd: 0 }));
    const good = textAdapter(async () => ({ text: 'warm village kitchen at dusk', source: 'model', costUsd: 0 }));
    getProvider.mockReturnValueOnce(failing).mockReturnValueOnce(empty).mockReturnValueOnce(good);
    resolveModels.mockResolvedValue([model('openai_compat', 'A'), model('gemini', 'B'), model('cloudflare', 'C')]);

    const out = await translateBriefToEnglish('dapur desa saat senja');

    expect(out?.text).toBe('warm village kitchen at dusk');
    expect(out?.model).toBe('C');
  });

  it('returns null when no text model is usable, so the creator keeps their own words', async () => {
    getProvider.mockReturnValue(undefined);
    resolveModels.mockResolvedValue([model('mock', 'Mock'), model('openai_compat', 'NoKey')]);

    await expect(translateBriefToEnglish('sate ayam')).resolves.toBeNull();
  });

  it('returns null instead of throwing when the installation has no text model at all', async () => {
    resolveModels.mockRejectedValue(Object.assign(new Error('Tidak ada model aktif untuk kapabilitas ini'), { code: 'NO_MODEL_AVAILABLE' }));

    await expect(translateBriefToEnglish('sate ayam tanpa model')).resolves.toBeNull();
  });

  it('keeps the correct species when no text model is installed', async () => {
    resolveModels.mockRejectedValue(Object.assign(new Error('no model'), { code: 'NO_MODEL_AVAILABLE' }));
    const result = await translateBriefToEnglish('foto kangkung segar');
    expect(result?.text).toContain('water spinach (Ipomoea aquatica');
  });

  it('answers the same brief from the cache instead of paying twice', async () => {
    const adapter = textAdapter(async () => ({ text: 'a bowl of fried tempeh chips', source: 'model', costUsd: 0 }));
    getProvider.mockReturnValue(adapter);
    resolveModels.mockResolvedValue([model('openai_compat', 'DeepSeek')]);

    await translateBriefToEnglish('keripik tempe');
    const again = await translateBriefToEnglish('keripik tempe');

    expect(again).toEqual({ text: 'a bowl of fried tempeh chips', model: 'cache' });
    expect(adapter.improveText).toHaveBeenCalledTimes(1);
  });

  it('gives up without calling a model once the job was aborted', async () => {
    const adapter = textAdapter(async () => ({ text: 'never used', source: 'model', costUsd: 0 }));
    getProvider.mockReturnValue(adapter);
    resolveModels.mockResolvedValue([model('openai_compat', 'DeepSeek')]);
    const controller = new AbortController();
    controller.abort();

    await expect(translateBriefToEnglish('sate ayam', controller.signal)).resolves.toBeNull();
    expect(adapter.improveText).not.toHaveBeenCalled();
  });

  it('grounds kangkung as water spinach and refuses a bok choy translation', async () => {
    const bad = textAdapter(async () => ({ text: 'bok choy in a basket', source: 'model', costUsd: 0 }));
    const good = textAdapter(async () => ({ text: 'water spinach with long narrow leaves and hollow stems in a basket', source: 'model', costUsd: 0 }));
    getProvider.mockReturnValueOnce(bad).mockReturnValueOnce(good);
    resolveModels.mockResolvedValue([model('openai_compat', 'Bad'), model('gemini', 'Good')]);

    const out = await translateBriefToEnglish('seikat kangkung di keranjang');
    expect(out?.text).toContain('water spinach');
    expect(out?.text).not.toMatch(/bok choy/i);
    expect((bad.improveText as ReturnType<typeof vi.fn>).mock.calls[0]?.[1]?.text).toContain('Ipomoea aquatica');
  });
});
