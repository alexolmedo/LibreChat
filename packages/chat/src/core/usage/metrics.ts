import type { TMessage, TResponseTiming } from 'librechat-data-provider';

/** Reads the persisted turn duration from a response message, if present. */
export function readPersistedTiming(message: Partial<TMessage>): number | null {
  const timing = message.metadata?.timing;
  if (timing == null || typeof timing !== 'object') {
    return null;
  }
  const { durationMs } = timing as Partial<TResponseTiming>;
  return typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 0
    ? durationMs
    : null;
}

/** Output tokens per second for one response, or null when the counts cannot
 *  produce a meaningful rate. */
export function tokensPerSecond(
  output: number,
  durationMs: number | null | undefined,
): number | null {
  if (durationMs == null || !Number.isFinite(durationMs) || durationMs <= 0) {
    return null;
  }
  if (!Number.isFinite(output) || output <= 0) {
    return null;
  }
  return output / (durationMs / 1000);
}
