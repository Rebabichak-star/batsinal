import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  constantTimeEqual,
  createAccessToken,
  verifyAccessToken,
} from '@/lib/access-token';
import { GROUP_ACCESS_MAX_AGE_SECONDS } from '@/lib/constants';

const TEST_SECRET = 'super-secret-hmac-key-for-tests';
const TEST_CODE = 'timehumilde';
const FIXED_NOW_MS = 1_700_000_000_123; // 1700000000s + 123ms

describe('constantTimeEqual', () => {
  it('returns true for identical ASCII strings and empty strings', () => {
    expect(constantTimeEqual('', '')).toBe(true);
    expect(constantTimeEqual('timehumilde', 'timehumilde')).toBe(true);
    expect(constantTimeEqual('a'.repeat(64), 'a'.repeat(64))).toBe(true);
  });

  it('returns false for strings of different lengths', () => {
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
    expect(constantTimeEqual('abcd', 'abc')).toBe(false);
    expect(constantTimeEqual('', 'a')).toBe(false);
    expect(constantTimeEqual('a', '')).toBe(false);
  });

  it('returns false for single-bit differences at any position', () => {
    // 'a' (0x61 = 01100001) vs '`'(0x60 = 01100000) / 'c' (0x63 = 01100011)
    expect(constantTimeEqual('a', 'c')).toBe(false);
    expect(constantTimeEqual('a0000000', 'b0000000')).toBe(false);
    expect(constantTimeEqual('0000a000', '0000b000')).toBe(false);
    expect(constantTimeEqual('0000000a', '0000000b')).toBe(false);
  });

  it('handles multi-byte unicode strings accurately', () => {
    expect(constantTimeEqual('🦇⚡', '🦇⚡')).toBe(true);
    expect(constantTimeEqual('🦇⚡', '🦇🔥')).toBe(false);
    // NFC vs NFD differ at byte level
    expect(constantTimeEqual('café', 'cafe\u0301')).toBe(false);
  });
});

describe('createAccessToken and verifyAccessToken', () => {
  it('creates a valid token matching the th:<exp>:<accessCode> HMAC-SHA256 contract', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      ttlSeconds: 3600,
      nowMs: FIXED_NOW_MS,
    });

    const expectedExp = Math.floor(FIXED_NOW_MS / 1000) + 3600;
    const expectedSig = createHmac('sha256', TEST_SECRET)
      .update(`th:${expectedExp}:${TEST_CODE}`)
      .digest('hex');

    expect(token).toBe(`${expectedExp}.${expectedSig}`);

    const verified = await verifyAccessToken(token, {
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: FIXED_NOW_MS,
    });

    expect(verified).toEqual({
      valid: true,
      expiresAt: expectedExp,
    });
  });

  it('uses GROUP_ACCESS_MAX_AGE_SECONDS as default TTL and accepts uppercase hex signatures', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: FIXED_NOW_MS,
    });

    const [expStr, sigHex] = token.split('.');
    const expectedExp =
      Math.floor(FIXED_NOW_MS / 1000) + GROUP_ACCESS_MAX_AGE_SECONDS;
    expect(Number(expStr)).toBe(expectedExp);

    const upperToken = `${expStr}.${sigHex.toUpperCase()}`;
    const verified = await verifyAccessToken(upperToken, {
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: expectedExp * 1000 - 1,
    });

    expect(verified).toEqual({
      valid: true,
      expiresAt: expectedExp,
    });
  });

  it('throws when secret or accessCode is empty in createAccessToken', async () => {
    await expect(
      createAccessToken({ secret: '', accessCode: TEST_CODE }),
    ).rejects.toThrow();
    await expect(
      createAccessToken({ secret: TEST_SECRET, accessCode: '' }),
    ).rejects.toThrow();
  });

  it('rejects an expired token (at and after expiration boundary)', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      ttlSeconds: 60,
      nowMs: FIXED_NOW_MS,
    });

    const expSeconds = Math.floor(FIXED_NOW_MS / 1000) + 60;

    // Exactly at expSeconds -> expired (nowSeconds >= expSeconds)
    const atBoundary = await verifyAccessToken(token, {
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: expSeconds * 1000,
    });
    expect(atBoundary).toEqual({
      valid: false,
      expiresAt: expSeconds,
      reason: 'expired',
    });

    // Well past expiration -> expired
    const afterBoundary = await verifyAccessToken(token, {
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: (expSeconds + 500) * 1000,
    });
    expect(afterBoundary).toEqual({
      valid: false,
      expiresAt: expSeconds,
      reason: 'expired',
    });
  });

  it('rejects a token verified with the wrong secret', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      ttlSeconds: 3600,
      nowMs: FIXED_NOW_MS,
    });

    const result = await verifyAccessToken(token, {
      secret: 'wrong-secret',
      accessCode: TEST_CODE,
      nowMs: FIXED_NOW_MS,
    });

    expect(result).toEqual({
      valid: false,
      reason: 'invalid_signature',
    });
  });

  it('rejects a token verified with the wrong accessCode', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      ttlSeconds: 3600,
      nowMs: FIXED_NOW_MS,
    });

    const result = await verifyAccessToken(token, {
      secret: TEST_SECRET,
      accessCode: 'outro-codigo',
      nowMs: FIXED_NOW_MS,
    });

    expect(result).toEqual({
      valid: false,
      reason: 'invalid_signature',
    });
  });

  it('rejects a token with tampered expiration timestamp', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      ttlSeconds: 3600,
      nowMs: FIXED_NOW_MS,
    });

    const [expStr, sigHex] = token.split('.');
    const tampered = `${Number(expStr) + 1}.${sigHex}`;

    const result = await verifyAccessToken(tampered, {
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: FIXED_NOW_MS,
    });

    expect(result).toEqual({
      valid: false,
      reason: 'invalid_signature',
    });
  });

  it('rejects missing or empty tokens with reason: missing', async () => {
    for (const missingToken of [null, undefined, '']) {
      const result = await verifyAccessToken(missingToken, {
        secret: TEST_SECRET,
        accessCode: TEST_CODE,
        nowMs: FIXED_NOW_MS,
      });
      expect(result).toEqual({ valid: false, reason: 'missing' });
    }
  });

  it('rejects malformed tokens with reason: malformed', async () => {
    const validHex = 'a'.repeat(64);
    const malformedInputs = [
      'no-dot-at-all',
      `1700000000.${validHex}.extra`,
      `.${validHex}`,
      `abc.${validHex}`,
      `-100.${validHex}`,
      `0.${validHex}`,
      `1700000000.short`,
      `1700000000.${'z'.repeat(64)}`,
      `9007199254740992.${validHex}`, // > MAX_SAFE_INTEGER
    ];

    for (const badToken of malformedInputs) {
      const result = await verifyAccessToken(badToken, {
        secret: TEST_SECRET,
        accessCode: TEST_CODE,
        nowMs: FIXED_NOW_MS,
      });
      expect(result, `Expected malformed for ${badToken}`).toEqual({
        valid: false,
        reason: 'malformed',
      });
    }
  });

  it('returns misconfigured when secret or accessCode is empty', async () => {
    const token = await createAccessToken({
      secret: TEST_SECRET,
      accessCode: TEST_CODE,
      nowMs: FIXED_NOW_MS,
    });

    expect(
      await verifyAccessToken(token, {
        secret: '',
        accessCode: TEST_CODE,
        nowMs: FIXED_NOW_MS,
      }),
    ).toEqual({ valid: false, reason: 'misconfigured' });

    expect(
      await verifyAccessToken(token, {
        secret: TEST_SECRET,
        accessCode: '',
        nowMs: FIXED_NOW_MS,
      }),
    ).toEqual({ valid: false, reason: 'misconfigured' });
  });
});
