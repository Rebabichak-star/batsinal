import { GROUP_ACCESS_MAX_AGE_SECONDS } from './constants';

const encoder = new TextEncoder();

export interface CreateAccessTokenInput {
  secret: string;
  accessCode: string;
  ttlSeconds?: number;
  nowMs?: number;
}

export interface VerifyAccessTokenOptions {
  secret: string;
  accessCode: string;
  nowMs?: number;
}

export interface VerifyAccessTokenResult {
  valid: boolean;
  expiresAt?: number;
  reason?:
    | 'missing'
    | 'malformed'
    | 'expired'
    | 'invalid_signature'
    | 'misconfigured';
}

export function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;

  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }

  return diff === 0;
}

async function signHmacSha256Hex(
  secret: string,
  payload: string,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto indisponível neste ambiente.');
  }

  const key = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signature = await subtle.sign('HMAC', key, encoder.encode(payload));
  const bytes = new Uint8Array(signature);
  let hex = '';

  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }

  return hex;
}

export async function createAccessToken({
  secret,
  accessCode,
  ttlSeconds = GROUP_ACCESS_MAX_AGE_SECONDS,
  nowMs = Date.now(),
}: CreateAccessTokenInput): Promise<string> {
  if (!secret || !accessCode) {
    throw new Error('Segredo ou código de acesso ausente ao gerar token.');
  }

  const expSeconds = Math.floor(nowMs / 1000) + Math.floor(ttlSeconds);
  const payload = `th:${expSeconds}:${accessCode}`;
  const hmacHex = await signHmacSha256Hex(secret, payload);

  return `${expSeconds}.${hmacHex}`;
}

export async function verifyAccessToken(
  token: string | null | undefined,
  { secret, accessCode, nowMs = Date.now() }: VerifyAccessTokenOptions,
): Promise<VerifyAccessTokenResult> {
  if (!secret || !accessCode) {
    return { valid: false, reason: 'misconfigured' };
  }

  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'malformed' };
  }

  const [expStr, sigHex] = parts;
  if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{64}$/i.test(sigHex)) {
    return { valid: false, reason: 'malformed' };
  }

  const expSeconds = Number(expStr);
  if (!Number.isSafeInteger(expSeconds) || expSeconds <= 0) {
    return { valid: false, reason: 'malformed' };
  }

  const payload = `th:${expSeconds}:${accessCode}`;
  const expectedHex = await signHmacSha256Hex(secret, payload);

  if (!constantTimeEqual(sigHex.toLowerCase(), expectedHex)) {
    return { valid: false, reason: 'invalid_signature' };
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  if (nowSeconds >= expSeconds) {
    return { valid: false, expiresAt: expSeconds, reason: 'expired' };
  }

  return { valid: true, expiresAt: expSeconds };
}
