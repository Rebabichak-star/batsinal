import { BatSinalApp } from '@/components/BatSinalApp';
import { isSupabaseServerConfigured } from '@/lib/env';
import { tryCreateServiceSupabaseClient } from '@/lib/supabase/server';
import type {
  Character,
  Member,
  Signal,
  SignalResponse,
  SignalWithResponses,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

function getServerNowMs(): number {
  return Date.now();
}

export default async function HomePage() {
  const vapidPublicKey =
    (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '').trim() || null;
  const nowMs = getServerNowMs();

  if (!isSupabaseServerConfigured()) {
    return (
      <BatSinalApp
        configured={false}
        initialMembers={[]}
        initialCharacters={[]}
        initialLatestSignal={null}
        initialRecentSignals={[]}
        vapidPublicKey={vapidPublicKey}
        initialNowMs={nowMs}
      />
    );
  }

  const supabase = tryCreateServiceSupabaseClient();
  if (!supabase) {
    return (
      <BatSinalApp
        configured={false}
        initialMembers={[]}
        initialCharacters={[]}
        initialLatestSignal={null}
        initialRecentSignals={[]}
        vapidPublicKey={vapidPublicKey}
        initialNowMs={nowMs}
      />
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
      .limit(12),
  ]);

  const members = (membersResult.data ?? []) as Member[];
  const characters = (charactersResult.data ?? []) as Character[];
  const recentSignals = (signalsResult.data ?? []) as Signal[];

  let initialLatestSignal: SignalWithResponses | null = null;
  const latest = recentSignals[0] ?? null;

  if (latest) {
    const responsesResult = await supabase
      .from('responses')
      .select('*')
      .eq('signal_id', latest.id)
      .order('first_responded_at', { ascending: true });

    const responses = (responsesResult.data ?? []) as SignalResponse[];
    initialLatestSignal = {
      ...latest,
      responses,
    };
  }

  return (
    <BatSinalApp
      configured={true}
      initialMembers={members}
      initialCharacters={characters}
      initialLatestSignal={initialLatestSignal}
      initialRecentSignals={recentSignals}
      vapidPublicKey={vapidPublicKey}
      initialNowMs={nowMs}
    />
  );
}
