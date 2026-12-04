import { NextResponse } from 'next/server';

import { apiError, parseJsonBody, requireAccess } from '@/lib/api-auth';
import { sendPushToMemberTest } from '@/lib/push';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type { PushDispatchSummary } from '@/lib/types';
import { pushTestSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const parsed = await parseJsonBody(request, pushTestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return apiError(
      503,
      'MISCONFIGURED',
      'Supabase não está configurado no servidor.',
    );
  }

  try {
    const result = await sendPushToMemberTest({
      supabase,
      memberId: parsed.data.memberId,
      payload: {
        title: '🔦 Bat-Sinal: teste de notificação',
        body: 'Notificações funcionando! Você receberá os chamados do Time Humilde.',
        url: '/',
        tag: `push-test-${parsed.data.memberId}`,
      },
    });

    if (!result.hasSubscriptions) {
      return apiError(
        404,
        'NOT_FOUND',
        'Nenhuma inscrição de notificação ativa encontrada para este membro.',
      );
    }

    return NextResponse.json<PushDispatchSummary>(result.summary, {
      status: 200,
    });
  } catch {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao enviar notificação de teste.',
    );
  }
}
