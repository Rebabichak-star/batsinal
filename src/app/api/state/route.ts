import { NextResponse } from 'next/server';

import { apiError, requireAccess, validateWithSchema } from '@/lib/api-auth';
import { buildStateResponse } from '@/lib/state-builder';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type {
  Character,
  Member,
  Signal,
  SignalResponse,
  StateResponse,
} from '@/lib/types';
import { uuidSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_RECENT_SIGNALS_LIMIT = 12;

export async function GET(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const rawMemberId = new URL(request.url).searchParams.get('memberId');
  let memberId: string | null = null;
  if (rawMemberId !== null && rawMemberId.trim() !== '') {
    const parsedMemberId = validateWithSchema(rawMemberId, uuidSchema);
    if (!parsedMemberId.ok) {
      return parsedMemberId.response;
    }
    memberId = parsedMemberId.data;
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return apiError(
      503,
      'MISCONFIGURED',
      'Supabase não está configurado no servidor.',
    );
  }

  const [membersResult, charactersResult, signalsResult] = await Promise.all([
    supabase
      .from('members')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase
      .from('characters')
      .select('*')
      .order('created_at', { ascending: true }),
    supabase
      .from('signals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(STATE_RECENT_SIGNALS_LIMIT),
  ]);

  if (
    membersResult.error ||
    charactersResult.error ||
    signalsResult.error
  ) {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao consultar estado atual no banco de dados.',
    );
  }

  const members = (membersResult.data ?? []) as Member[];
  const characters = (charactersResult.data ?? []) as Character[];
  const signals = (signalsResult.data ?? []) as Signal[];

  let responses: SignalResponse[] = [];
  if (signals.length > 0) {
    const signalIds = signals.map((signal) => signal.id);
    const { data: responsesData, error: responsesError } = await supabase
      .from('responses')
      .select('*')
      .in('signal_id', signalIds)
      .order('first_responded_at', { ascending: true });

    if (responsesError) {
      return apiError(
        500,
        'INTERNAL_ERROR',
        'Erro ao consultar respostas do estado atual.',
      );
    }

    responses = (responsesData ?? []) as SignalResponse[];
  }

  const state = buildStateResponse({
    members,
    characters,
    signals,
    responses,
    memberId,
    nowMs: Date.now(),
  });

  return NextResponse.json<StateResponse>(state, { status: 200 });
}
