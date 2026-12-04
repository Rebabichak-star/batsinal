import { SIGNAL_COOLDOWN_SECONDS } from './constants';
import { getCooldownRemainingSeconds, isSignalActive } from './time';
import type {
  Character,
  Member,
  Signal,
  SignalResponse,
  SignalWithResponses,
  StateResponse,
} from './types';

export interface BuildStateInput {
  members: Member[];
  characters: Character[];
  signals: Signal[];
  responses: SignalResponse[];
  memberId?: string | null;
  nowMs?: number;
}

export function buildStateResponse({
  members,
  characters,
  signals,
  responses,
  memberId = null,
  nowMs = Date.now(),
}: BuildStateInput): StateResponse {
  const responsesBySignal = new Map<string, SignalResponse[]>();
  for (const row of responses) {
    const existing = responsesBySignal.get(row.signal_id);
    if (existing) {
      existing.push(row);
    } else {
      responsesBySignal.set(row.signal_id, [row]);
    }
  }

  const recentSignals: SignalWithResponses[] = signals.map((signal) => ({
    ...signal,
    responses: responsesBySignal.get(signal.id) ?? [],
  }));

  const activeSignal =
    recentSignals.find((signal) => isSignalActive(signal, nowMs)) ?? null;

  let cooldownRemainingSeconds = 0;
  if (memberId && !activeSignal) {
    const lastMemberSignal = recentSignals.find(
      (signal) => signal.member_id === memberId,
    );
    if (lastMemberSignal) {
      cooldownRemainingSeconds = getCooldownRemainingSeconds(
        lastMemberSignal.created_at,
        SIGNAL_COOLDOWN_SECONDS,
        nowMs,
      );
    }
  }

  return {
    members,
    characters,
    activeSignal,
    recentSignals,
    cooldownRemainingSeconds,
    serverTime: new Date(nowMs).toISOString(),
  };
}
