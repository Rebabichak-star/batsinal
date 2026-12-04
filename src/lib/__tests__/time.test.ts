import { describe, expect, it } from 'vitest';

import {
  formatCountdown,
  formatElapsedTime,
  formatResponseDuration,
  formatSignalDate,
  getCooldownRemainingSeconds,
  getSignalLifecycleStatus,
  isSignalActive,
} from '@/lib/time';

const NOW_MS = Date.parse('2026-06-15T15:00:00.000Z');

describe('isSignalActive and getSignalLifecycleStatus', () => {
  it('returns true / active when ended_at is null and expires_at is in the future', () => {
    const signal = {
      ended_at: null,
      expires_at: new Date(NOW_MS + 60_000).toISOString(),
    };

    expect(isSignalActive(signal, NOW_MS)).toBe(true);
    expect(getSignalLifecycleStatus(signal, NOW_MS)).toBe('active');
  });

  it('returns false / ended when ended_at is non-null regardless of expires_at', () => {
    const futureEnded = {
      ended_at: new Date(NOW_MS - 1_000).toISOString(),
      expires_at: new Date(NOW_MS + 60_000).toISOString(),
    };
    const pastEnded = {
      ended_at: new Date(NOW_MS - 10_000).toISOString(),
      expires_at: new Date(NOW_MS - 5_000).toISOString(),
    };

    expect(isSignalActive(futureEnded, NOW_MS)).toBe(false);
    expect(getSignalLifecycleStatus(futureEnded, NOW_MS)).toBe('ended');
    expect(getSignalLifecycleStatus(pastEnded, NOW_MS)).toBe('ended');
  });

  it('returns false / expired when ended_at is null and expires_at is at or before nowMs or invalid', () => {
    const atExactExpiry = {
      ended_at: null,
      expires_at: new Date(NOW_MS).toISOString(),
    };
    const pastExpiry = {
      ended_at: null,
      expires_at: new Date(NOW_MS - 1).toISOString(),
    };
    const invalidExpiry = {
      ended_at: null,
      expires_at: 'not-a-date',
    };

    expect(isSignalActive(atExactExpiry, NOW_MS)).toBe(false);
    expect(getSignalLifecycleStatus(atExactExpiry, NOW_MS)).toBe('expired');
    expect(isSignalActive(pastExpiry, NOW_MS)).toBe(false);
    expect(getSignalLifecycleStatus(pastExpiry, NOW_MS)).toBe('expired');
    expect(isSignalActive(invalidExpiry, NOW_MS)).toBe(false);
    expect(getSignalLifecycleStatus(invalidExpiry, NOW_MS)).toBe('expired');
  });
});

describe('getCooldownRemainingSeconds', () => {
  it('returns 0 when latestSignalCreatedAt is null, undefined, or invalid', () => {
    expect(getCooldownRemainingSeconds(null, 120, NOW_MS)).toBe(0);
    expect(getCooldownRemainingSeconds(undefined, 120, NOW_MS)).toBe(0);
    expect(getCooldownRemainingSeconds('invalid-iso', 120, NOW_MS)).toBe(0);
  });

  it('computes remaining seconds using (latestSignalCreatedAt, cooldownSeconds, nowMs)', () => {
    const createdAtIso = new Date(NOW_MS - 10_100).toISOString(); // 10.1s elapsed
    expect(getCooldownRemainingSeconds(createdAtIso, 120, NOW_MS)).toBe(110);

    // Date object input
    const createdAtDate = new Date(NOW_MS - 119_900); // 119.9s elapsed
    expect(getCooldownRemainingSeconds(createdAtDate, 120, NOW_MS)).toBe(1);

    // Zero elapsed
    expect(
      getCooldownRemainingSeconds(new Date(NOW_MS).toISOString(), 120, NOW_MS),
    ).toBe(120);
  });

  it('returns 0 once elapsedSeconds reaches or exceeds cooldownSeconds', () => {
    expect(
      getCooldownRemainingSeconds(
        new Date(NOW_MS - 120_000).toISOString(),
        120,
        NOW_MS,
      ),
    ).toBe(0);
    expect(
      getCooldownRemainingSeconds(
        new Date(NOW_MS - 180_000).toISOString(),
        120,
        NOW_MS,
      ),
    ).toBe(0);
  });
});

describe('formatElapsedTime', () => {
  it('formats elapsed durations from seconds to days and handles invalid dates', () => {
    expect(formatElapsedTime('bad-date', NOW_MS)).toBe('—');
    expect(
      formatElapsedTime(new Date(NOW_MS - 5_000).toISOString(), NOW_MS),
    ).toBe('agora mesmo');
    expect(
      formatElapsedTime(new Date(NOW_MS - 42_000).toISOString(), NOW_MS),
    ).toBe('há 42s');
    expect(
      formatElapsedTime(new Date(NOW_MS - 5 * 60_000).toISOString(), NOW_MS),
    ).toBe('há 5 min');
    expect(
      formatElapsedTime(new Date(NOW_MS - 2 * 3_600_000).toISOString(), NOW_MS),
    ).toBe('há 2h');
    expect(
      formatElapsedTime(
        new Date(NOW_MS - (2 * 3_600_000 + 15 * 60_000)).toISOString(),
        NOW_MS,
      ),
    ).toBe('há 2h 15min');
    expect(
      formatElapsedTime(new Date(NOW_MS - 25 * 3_600_000).toISOString(), NOW_MS),
    ).toBe('há 1 dia');
    expect(
      formatElapsedTime(new Date(NOW_MS - 72 * 3_600_000).toISOString(), NOW_MS),
    ).toBe('há 3 dias');
  });
});

describe('formatCountdown', () => {
  it('formats countdowns for MM:SS, HH:MM:SS, expired, and invalid inputs', () => {
    expect(formatCountdown('invalid', NOW_MS)).toBe('00:00');
    expect(formatCountdown(Number.NaN, NOW_MS)).toBe('00:00');
    expect(formatCountdown(NOW_MS - 5_000, NOW_MS)).toBe('00:00');
    expect(formatCountdown(NOW_MS, NOW_MS)).toBe('00:00');
    expect(formatCountdown(NOW_MS + 65_000, NOW_MS)).toBe('01:05');
    expect(
      formatCountdown(
        new Date(NOW_MS + 3_665_000).toISOString(),
        NOW_MS,
      ),
    ).toBe('01:01:05');
  });
});

describe('formatResponseDuration', () => {
  it('formats response durations and handles null/undefined/negative values', () => {
    expect(formatResponseDuration(null)).toBe('—');
    expect(formatResponseDuration(undefined)).toBe('—');
    expect(formatResponseDuration(-100)).toBe('—');
    expect(formatResponseDuration(Number.NaN)).toBe('—');

    expect(formatResponseDuration(0)).toBe('0s');
    expect(formatResponseDuration(45_400)).toBe('45s');
    expect(formatResponseDuration(120_000)).toBe('2min');
    expect(formatResponseDuration(135_000)).toBe('2min 15s');
    expect(formatResponseDuration(3_600_000)).toBe('1h');
    expect(formatResponseDuration(3_900_000)).toBe('1h 5min');
  });
});

describe('formatSignalDate', () => {
  it('formats valid ISO dates in America/Sao_Paulo and returns — for invalid dates', () => {
    expect(formatSignalDate('invalid')).toBe('—');
    // 2026-06-15T15:30:00.000Z in UTC-3 (America/Sao_Paulo) is 15/06 12:30
    const formatted = formatSignalDate('2026-06-15T15:30:00.000Z');
    expect(formatted).toContain('15/06');
    expect(formatted).toContain('12:30');
  });
});
