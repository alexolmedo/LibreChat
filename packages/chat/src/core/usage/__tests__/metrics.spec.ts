import type { TMessage } from 'librechat-data-provider';
import { readPersistedTiming, tokensPerSecond } from '../metrics';

describe('readPersistedTiming', () => {
  const message = (timing: unknown): Partial<TMessage> => ({
    metadata: timing === undefined ? undefined : { timing },
  });

  it('reads a positive finite duration', () => {
    expect(readPersistedTiming(message({ durationMs: 2500 }))).toBe(2500);
  });

  it('ignores absent, malformed, and non-positive durations', () => {
    expect(readPersistedTiming(message(undefined))).toBeNull();
    expect(readPersistedTiming(message(null))).toBeNull();
    expect(readPersistedTiming(message({ durationMs: '2500' }))).toBeNull();
    expect(readPersistedTiming(message({ durationMs: Number.NaN }))).toBeNull();
    expect(readPersistedTiming(message({ durationMs: 0 }))).toBeNull();
    expect(readPersistedTiming(message({ durationMs: -1 }))).toBeNull();
  });
});

describe('tokensPerSecond', () => {
  it('divides output tokens by the duration in seconds', () => {
    expect(tokensPerSecond(35, 2000)).toBe(17.5);
    expect(tokensPerSecond(100, 1000)).toBe(100);
  });

  it('returns null when a rate is not meaningful', () => {
    expect(tokensPerSecond(35, null)).toBeNull();
    expect(tokensPerSecond(35, 0)).toBeNull();
    expect(tokensPerSecond(0, 2000)).toBeNull();
    expect(tokensPerSecond(Number.NaN, 2000)).toBeNull();
    expect(tokensPerSecond(35, Number.NaN)).toBeNull();
  });
});
