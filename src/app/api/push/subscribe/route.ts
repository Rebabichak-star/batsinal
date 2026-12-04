import { NextResponse } from 'next/server';

import { apiError, parseJsonBody, requireAccess } from '@/lib/api-auth';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import { pushSubscribeSchema, pushUnsubscribeSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const parsed = await parseJsonBody(request, pushSubscribeSchema);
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

  const { memberId, subscription } = parsed.data;
  const userAgent = request.headers.get('user-agent') ?? '';

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      member_id: memberId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      user_agent: userAgent,
      last_used_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' },
  );

  if (error) {
    if (error.code === '23503') {
      return apiError(404, 'NOT_FOUND', 'Membro não encontrado.');
    }
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao salvar inscrição de notificação.',
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}

export async function DELETE(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const parsed = await parseJsonBody(request, pushUnsubscribeSchema);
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

  const { memberId, endpoint } = parsed.data;

  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
    .eq('member_id', memberId);

  if (error) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao remover inscrição de notificação.',
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
