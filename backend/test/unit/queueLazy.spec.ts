import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { getQueue } from '../../src/queue/index.js';

const require = createRequire(import.meta.url);

/**
 * bullmq + ioredis cost ~23 MB RSS and ~380 ms of boot, and the inline driver never touches them.
 * The test environment runs inline, so asking for the queue must not pull them in.
 */
describe('queue driver is loaded lazily', () => {
  it('serves the inline driver without loading bullmq', async () => {
    const queue = await getQueue();
    expect(queue.driver).toBe('inline');
    const loaded = Object.keys(require.cache).filter((path) => /[\\/]node_modules[\\/](bullmq|ioredis)[\\/]/.test(path));
    expect(loaded).toEqual([]);
  });

  it('opens a single queue for concurrent callers', async () => {
    const [a, b] = await Promise.all([getQueue(), getQueue()]);
    expect(a).toBe(b);
  });
});
