import 'server-only';

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { z } from 'zod';

import { verifyAccessToken } from './access-token';
import { GROUP_ACCESS_COOKIE_NAME } from './constants';
import { getGroupAccessCode, getOptionalSessionSecret } from './env';
import type { ApiErrorCode, ApiErrorResponse } from './types';

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: Record<string, unknown>,
): NextResponse<ApiErrorResponse> {
  return NextResponse.json<ApiErrorResponse>(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status },
  );
}

export type RequireAccessResult =
  | { ok: true }
  | { ok: false; response: NextResponse<ApiErrorResponse> };

export async function requireAccess(): Promise<RequireAccessResult> {
  const secret = getOptionalSessionSecret();
  if (!secret) {
    return {
      ok: false,
      response: apiError(
        503,
        'MISCONFIGURED',
        'SESSION_SECRET não está configurada no servidor.',
      ),
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(GROUP_ACCESS_COOKIE_NAME)?.value;
  const verification = await verifyAccessToken(token, {
    secret,
    accessCode: getGroupAccessCode(),
  });

  if (!verification.valid) {
    return {
      ok: false,
      response: apiError(
        401,
        'UNAUTHORIZED',
        'Acesso não autorizado. Informe o código do grupo.',
      ),
    };
  }

  return { ok: true };
}

export type ParseJsonBodyResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse<ApiErrorResponse> };

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<ParseJsonBodyResult<T>> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: apiError(
        400,
        'VALIDATION_ERROR',
        'Corpo da requisição JSON inválido.',
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      response: apiError(
        400,
        'VALIDATION_ERROR',
        firstIssue?.message ?? 'Dados da requisição inválidos.',
        {
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function validateWithSchema<T>(
  input: unknown,
  schema: z.ZodType<T>,
): ParseJsonBodyResult<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      response: apiError(
        400,
        'VALIDATION_ERROR',
        firstIssue?.message ?? 'Dados da requisição inválidos.',
        {
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
