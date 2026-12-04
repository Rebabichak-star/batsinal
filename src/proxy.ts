import { NextRequest, NextResponse } from 'next/server';

import { verifyAccessToken } from '@/lib/access-token';
import {
  GROUP_ACCESS_COOKIE_NAME,
  GROUP_ACCESS_DEFAULT_CODE,
} from '@/lib/constants';
import type { ApiErrorResponse } from '@/lib/types';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/api/access' || pathname.startsWith('/api/access/')) {
    return NextResponse.next();
  }

  const secret = (process.env.SESSION_SECRET ?? '').trim();
  const accessCode =
    (process.env.GROUP_ACCESS_CODE ?? '').trim() || GROUP_ACCESS_DEFAULT_CODE;
  const token = request.cookies.get(GROUP_ACCESS_COOKIE_NAME)?.value;

  const verification = await verifyAccessToken(token, {
    secret,
    accessCode,
  });

  if (pathname.startsWith('/api/')) {
    if (verification.reason === 'misconfigured') {
      return NextResponse.json<ApiErrorResponse>(
        {
          error: {
            code: 'MISCONFIGURED',
            message: 'SESSION_SECRET não está configurada no servidor.',
          },
        },
        { status: 503 },
      );
    }

    if (!verification.valid) {
      return NextResponse.json<ApiErrorResponse>(
        {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Acesso não autorizado. Informe o código do grupo.',
          },
        },
        { status: 401 },
      );
    }

    return NextResponse.next();
  }

  if (pathname === '/acesso') {
    if (verification.valid) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      homeUrl.search = '';
      return NextResponse.redirect(homeUrl);
    }
    return NextResponse.next();
  }

  if (!verification.valid) {
    const accessUrl = request.nextUrl.clone();
    accessUrl.pathname = '/acesso';
    accessUrl.search = '';
    return NextResponse.redirect(accessUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|manifest\\.json|sw\\.js|icons/.*|icon.*|apple-icon.*).*)',
  ],
};
