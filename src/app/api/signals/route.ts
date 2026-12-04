import { NextResponse } from 'next/server';

import { apiError, parseJsonBody, requireAccess } from '@/lib/api-auth';
import { SIGNAL_REASON_META } from '@/lib/constants';
import { sendPushToMembers } from '@/lib/push';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type { Signal, SignalMutationResponse } from '@/lib/types';
import { fireSignalSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const parsed = await parseJsonBody(request, fireSignalSchema);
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

  const { memberId, characterId, reason, message } = parsed.data;

  const { data, error } = await supabase.rpc('fire_signal', {
    p_member_id: memberId,
    p_character_id: characterId,
    p_reason: reason,
    p_message: message,
  });

  if (error) {
    const errorMessage = error.message ?? '';

    if (errorMessage.includes('ACTIVE_SIGNAL')) {
      return apiError(
        409,
        'ACTIVE_SIGNAL',
        'Já existe um Bat-Sinal ativo no momento.',
      );
    }

    const cooldownMatch = errorMessage.match(/COOLDOWN:(\d+)/);
    if (cooldownMatch) {
      const retryAfterSeconds = Number.parseInt(cooldownMatch[1], 10);
      return apiError(
        429,
        'COOLDOWN',
        `Aguarde ${retryAfterSeconds}s antes de acender outro Bat-Sinal.`,
        { retryAfterSeconds },
      );
    }

    if (errorMessage.includes('CHARACTER_NOT_OWNED')) {
      return apiError(
        403,
        'CHARACTER_NOT_OWNED',
        'Este personagem não pertence ao membro selecionado.',
      );
    }

    if (errorMessage.includes('INVALID_INPUT')) {
      return apiError(
        400,
        'VALIDATION_ERROR',
        'Dados inválidos para acender o Bat-Sinal.',
      );
    }

    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao acender o Bat-Sinal no banco de dados.',
    );
  }

  if (!data) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Não foi possível recuperar o Bat-Sinal criado.',
    );
  }

  const signal = data as Signal;

  const { data: otherMembers } = await supabase
    .from('members')
    .select('id')
    .neq('id', signal.member_id);

  const memberIds = (otherMembers ?? []).map((row) => String(row.id));
  const reasonMeta = SIGNAL_REASON_META[signal.reason];
  const detail = signal.message.trim() || signal.character_catchphrase.trim();

  const push = await sendPushToMembers({
    supabase,
    memberIds,
    payload: {
      title: `🔦 Bat-Sinal: ${signal.character_name} chamou!`,
      body: `${reasonMeta.emoji} ${reasonMeta.label}${detail ? ` • ${detail}` : ''}`,
      url: '/',
      tag: `signal-${signal.id}`,
      signalId: signal.id,
      reason: signal.reason,
    },
  });

  return NextResponse.json<SignalMutationResponse>(
    { signal, push },
    { status: 201 },
  );
}
