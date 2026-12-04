import { NextResponse } from 'next/server';

import {
  apiError,
  requireAccess,
  validateWithSchema,
} from '@/lib/api-auth';
import { computeStats } from '@/lib/stats';
import { fetchAllPaginated } from '@/lib/stats-query';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type {
  Member,
  Signal,
  SignalResponse,
  StatsResponse,
} from '@/lib/types';
import { statsPeriodSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const RESPONSES_CUTOFF_GRACE_MS = 60 * 1000;

export async function GET(request: Request) {
  const auth = await requireAccess();
  if (!auth.ok) {
    return auth.response;
  }

  const rawPeriod = new URL(request.url).searchParams.get('period') ?? undefined;
  const parsedPeriod = validateWithSchema(rawPeriod, statsPeriodSchema);
  if (!parsedPeriod.ok) {
    return parsedPeriod.response;
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return apiError(
      503,
      'MISCONFIGURED',
      'Supabase não está configurado no servidor.',
    );
  }

  const period = parsedPeriod.data;
  const nowMs = Date.now();
  const signalsCutoffIso =
    period === '30d' ? new Date(nowMs - THIRTY_DAYS_MS).toISOString() : null;
  const responsesCutoffIso =
    period === '30d'
      ? new Date(nowMs - THIRTY_DAYS_MS - RESPONSES_CUTOFF_GRACE_MS).toISOString()
      : null;

  let members: Member[];
  let signals: Signal[];

  try {
    const [membersResult, fetchedSignals] = await Promise.all([
      supabase
        .from('members')
        .select('*')
        .order('sort_order', { ascending: true }),
      fetchAllPaginated<Signal>((from, to) => {
        let query = supabase
          .from('signals')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to);

        if (signalsCutoffIso) {
          query = query.gte('created_at', signalsCutoffIso);
        }

        return query;
      }),
    ]);

    if (membersResult.error) {
      throw new Error(membersResult.error.message);
    }

    members = (membersResult.data ?? []) as Member[];
    signals = fetchedSignals;
  } catch {
    return apiError(
      500,
      'INTERNAL_ERROR',
      'Erro ao consultar estatísticas no banco de dados.',
    );
  }

  let responses: SignalResponse[] = [];
  if (signals.length > 0) {
    try {
      responses = await fetchAllPaginated<SignalResponse>((from, to) => {
        let query = supabase
          .from('responses')
          .select('*')
          .order('first_responded_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to);

        if (responsesCutoffIso) {
          query = query.gte('first_responded_at', responsesCutoffIso);
        }

        return query;
      });
    } catch {
      return apiError(
        500,
        'INTERNAL_ERROR',
        'Erro ao consultar respostas para estatísticas.',
      );
    }
  }

  const stats = computeStats({
    members,
    signals,
    responses,
    period,
    nowMs,
  });

  return NextResponse.json<StatsResponse>(stats, { status: 200 });
}
