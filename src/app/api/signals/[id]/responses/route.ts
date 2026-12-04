import { NextResponse } from 'next/server';

import {
  apiError,
  requireAccess,
  validateWithSchema,
} from '@/lib/api-auth';
import { RESPONSE_STATUS_META } from '@/lib/constants';
import { sendPushToMembers } from '@/lib/push';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import { isSignalActive } from '@/lib/time';
import type {
  Character,
  ResponseMutationResponse,
  Signal,
  SignalResponse,
} from '@/lib/types';
import { respondSignalSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(
      400,
      'VALIDATION_ERROR',
      'Corpo da requisição JSON inválido.',
    );
  }

  if (typeof rawBody !== 'object' || rawBody === null || Array.isArray(rawBody)) {
    return apiError(
      400,
      'VALIDATION_ERROR',
      'Corpo da requisição deve ser um objeto JSON.',
    );
  }

  const parsed = validateWithSchema(
    { ...(rawBody as Record<string, unknown>), signalId: id },
    respondSignalSchema,
  );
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

  const { signalId, memberId, characterId, status } = parsed.data;

  const { data: signalData, error: signalError } = await supabase
    .from('signals')
    .select('*')
    .eq('id', signalId)
    .maybeSingle();

  if (signalError) {
    return apiError(500, 'INTERNAL_ERROR', 'Erro ao consultar o Bat-Sinal.');
  }

  if (!signalData) {
    return apiError(404, 'NOT_FOUND', 'Bat-Sinal não encontrado.');
  }

  const signal = signalData as Signal;

  if (!isSignalActive(signal)) {
    return apiError(
      409,
      'SIGNAL_INACTIVE',
      'Este Bat-Sinal já foi encerrado ou expirou.',
    );
  }

  if (signal.member_id === memberId) {
    return apiError(
      400,
      'SELF_RESPONSE_FORBIDDEN',
      'Quem acendeu o Bat-Sinal não pode responder ao próprio chamado.',
    );
  }

  const { data: characterData, error: characterError } = await supabase
    .from('characters')
    .select('*')
    .eq('id', characterId)
    .eq('member_id', memberId)
    .maybeSingle();

  if (characterError) {
    return apiError(500, 'INTERNAL_ERROR', 'Erro ao validar personagem.');
  }

  if (!characterData) {
    return apiError(
      403,
      'CHARACTER_NOT_OWNED',
      'Este personagem não pertence ao membro selecionado.',
    );
  }

  const character = characterData as Character;

  // Omitir first_responded_at garante que o Postgres defina now() no INSERT
  // e preserve o carimbo da primeira resposta nos UPDATEs subsequentes.
  const { data: upsertedResponse, error: upsertError } = await supabase
    .from('responses')
    .upsert(
      {
        signal_id: signalId,
        member_id: memberId,
        character_id: character.id,
        character_name: character.name,
        character_avatar: character.avatar,
        status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'signal_id,member_id' },
    )
    .select('*')
    .single();

  if (upsertError || !upsertedResponse) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao registrar resposta no banco de dados.',
    );
  }

  const responseRow = upsertedResponse as SignalResponse;
  const statusMeta = RESPONSE_STATUS_META[status];

  await sendPushToMembers({
    supabase,
    memberIds: [signal.member_id],
    payload: {
      title: 'Bat-Sinal: resposta no chamado',
      body: `${character.name}: ${statusMeta.emoji} ${statusMeta.label}`,
      url: '/',
      tag: `response-${signalId}-${memberId}`,
      signalId,
    },
  });

  return NextResponse.json<ResponseMutationResponse>(
    { response: responseRow },
    { status: 200 },
  );
}
