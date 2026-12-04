import { NextResponse } from 'next/server';

import { apiError, requireAccess } from '@/lib/api-auth';
import { HISTORY_LIMIT } from '@/lib/constants';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type { Signal, SignalResponse, SignalWithResponses } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return apiError(
      503,
      'MISCONFIGURED',
      'Supabase não está configurado no servidor.',
    );
  }

  const { data: signalsData, error: signalsError } = await supabase
    .from('signals')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(HISTORY_LIMIT);

  if (signalsError) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao consultar histórico de chamados.',
    );
  }

  const rawSignals = (signalsData ?? []) as Signal[];
  if (rawSignals.length === 0) {
    return NextResponse.json<{ signals: SignalWithResponses[] }>(
      { signals: [] },
      { status: 200 },
    );
  }

  const signalIds = rawSignals.map((signal) => signal.id);
  const { data: responsesData, error: responsesError } = await supabase
    .from('responses')
    .select('*')
    .in('signal_id', signalIds)
    .order('first_responded_at', { ascending: true });

  if (responsesError) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao consultar respostas do histórico.',
    );
  }

  const responsesBySignal = new Map<string, SignalResponse[]>();
  for (const row of (responsesData ?? []) as SignalResponse[]) {
    const existing = responsesBySignal.get(row.signal_id);
    if (existing) {
      existing.push(row);
    } else {
      responsesBySignal.set(row.signal_id, [row]);
    }
  }

  const signals: SignalWithResponses[] = rawSignals.map((signal) => ({
    ...signal,
    responses: responsesBySignal.get(signal.id) ?? [],
  }));

  return NextResponse.json<{ signals: SignalWithResponses[] }>(
    { signals },
    { status: 200 },
  );
}
