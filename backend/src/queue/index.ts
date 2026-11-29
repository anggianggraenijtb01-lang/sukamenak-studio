import { env } from '../config/env.js';
import { createInlineQueue } from './inline.js';
import type { GenerationQueue } from './types.js';

export type { GenerationJob, GenerationQueue } from './types.js';

let queue: GenerationQueue | undefined;
let opening: Promise<GenerationQueue> | undefined;

/**
 * bullmq + ioredis cost ~23 MB of RSS and ~380 ms of boot (measured), and the inline driver never uses
 * them. The module is therefore imported only when the driver actually is `bullmq`; the promise cache
 * keeps two concurrent callers from opening two queues.
 */
export async function getQueue(): Promise<GenerationQueue> {
  if (queue) return queue;
  opening ??= (async () => {
    const created =
      env.QUEUE_DRIVER === 'bullmq'
        ? await (await import('./bullmq.js')).createBullmqQueue()
        : createInlineQueue();
    queue ??= created;
    return queue;
  })().finally(() => {
    opening = undefined;
  });
  return opening;
}

/** Test hook: replace (or reset with undefined) the process-wide queue. */
export function setQueue(next: GenerationQueue | undefined): void {
  queue = next;
}

/** Resolves when every locally running job has finished (inline driver); immediate for bullmq. */
export async function awaitQueueIdle(): Promise<void> {
  await queue?.onIdle();
}

export async function closeQueue(): Promise<void> {
  await queue?.close();
  queue = undefined;
}
