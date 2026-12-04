import { NextResponse } from 'next/server';

import {
  apiError,
  requireAccess,
  validateWithSchema,
} from '@/lib/api-auth';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import { isSignalActive } from '@/lib/time';
import type { Signal, SignalMutationResponse } from '@/lib/types';
import { endSignalSchema } from '@/lib/validation';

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
    endSignalSchema,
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

  const { signalId, memberId } = parsed.data;

  const { data: existingSignal, error: fetchError } = await supabase
    .from('signals')
    .select('*')
    .eq('id', signalId)
    .maybeSingle();

  if (fetchError) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao consultar o Bat-Sinal.',
    );
  }

  if (!existingSignal) {
    return apiError(404, 'NOT_FOUND', 'Bat-Sinal não encontrado.');
  }

  const signal = existingSignal as Signal;

  if (signal.member_id !== memberId) {
    return apiError(
      403,
      'FORBIDDEN',
      'Apenas quem acendeu o Bat-Sinal pode encerrá-lo.',
    );
  }

  if (signal.ended_at !== null) {
    return NextResponse.json<SignalMutationResponse>(
      { signal },
      { status: 200 },
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!isSignalActive(signal, nowMs)) {
    return apiError(
      409,
      'SIGNAL_INACTIVE',
      'Este Bat-Sinal já expirou.',
    );
  }

  const { data: updatedSignal, error: updateError } = await supabase
    .from('signals')
    .update({ ended_at: nowIso })
    .eq('id', signalId)
    .is('ended_at', null)
    .gt('expires_at', nowIso)
    .select('*')
    .maybeSingle();

  if (updateError) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao encerrar o Bat-Sinal.',
    );
  }

  if (updatedSignal) {
    return NextResponse.json<SignalMutationResponse>(
      { signal: updatedSignal as Signal },
      { status: 200 },
    );
  }

  const { data: refetchedSignal } = await supabase
    .from('signals')
    .select('*')
    .eq('id', signalId)
    .maybeSingle();

  const resolvedSignal = (refetchedSignal as Signal | null) ?? signal;
  if (resolvedSignal.ended_at === null) {
    return apiError(
      409,
      'SIGNAL_INACTIVE',
      'Este Bat-Sinal já expirou.',
    );
  }

  return NextResponse.json<SignalMutationResponse>(
    { signal: resolvedSignal },
    { status: 200 },
  );
}
