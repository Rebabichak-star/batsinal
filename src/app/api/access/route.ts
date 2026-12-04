import { NextResponse } from 'next/server';

import { constantTimeEqual, createAccessToken } from '@/lib/access-token';
import { apiError, parseJsonBody } from '@/lib/api-auth';
import {
  ACCESS_ERROR_DELAY_MS,
  GROUP_ACCESS_COOKIE_NAME,
  GROUP_ACCESS_MAX_AGE_SECONDS,
} from '@/lib/constants';
import { getGroupAccessCode, getOptionalSessionSecret } from '@/lib/env';
import type { AccessLoginResponse } from '@/lib/types';
import { accessCodeSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  return (
    forwardedProto === 'https' ||
    request.url.startsWith('https://') ||
    process.env.NODE_ENV === 'production'
  );
}

function buildAccessCookieOptions(request: Request, maxAge: number) {
  const isHttps = isHttpsRequest(request);
  return {
    httpOnly: true,
    sameSite: isHttps ? ('none' as const) : ('lax' as const),
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
    path: '/',
    maxAge,
  };
}

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, accessCodeSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const secret = getOptionalSessionSecret();
  if (!secret) {
    return apiError(
      503,
      'MISCONFIGURED',
      'SESSION_SECRET não está configurada no servidor.',
    );
  }

  const expectedCode = getGroupAccessCode();
  if (!constantTimeEqual(parsed.data.code, expectedCode)) {
    await new Promise((resolve) => setTimeout(resolve, ACCESS_ERROR_DELAY_MS));
    return apiError(401, 'INVALID_CODE', 'Código do grupo incorreto.');
  }

  const nowMs = Date.now();
  const token = await createAccessToken({
    secret,
    accessCode: expectedCode,
    ttlSeconds: GROUP_ACCESS_MAX_AGE_SECONDS,
    nowMs,
  });

  const expiresAtMs =
    (Math.floor(nowMs / 1000) + GROUP_ACCESS_MAX_AGE_SECONDS) * 1000;

  const response = NextResponse.json<AccessLoginResponse>(
    {
      ok: true,
      expiresAt: new Date(expiresAtMs).toISOString(),
    },
    { status: 200 },
  );

  response.cookies.set(
    GROUP_ACCESS_COOKIE_NAME,
    token,
    buildAccessCookieOptions(request, GROUP_ACCESS_MAX_AGE_SECONDS),
  );

  return response;
}

export async function DELETE(request: Request) {
  const response = NextResponse.json({ ok: true }, { status: 200 });

  response.cookies.set(
    GROUP_ACCESS_COOKIE_NAME,
    '',
    buildAccessCookieOptions(request, 0),
  );

  return response;
}
