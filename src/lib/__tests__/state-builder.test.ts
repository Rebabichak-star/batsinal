import { describe, expect, it } from 'vitest';

import { buildStateResponse } from '@/lib/state-builder';
import type { Character, Member, Signal, SignalResponse } from '@/lib/types';

const MEMBERS: Member[] = [
  { id: 'm1', name: 'Renato', sort_order: 1, created_at: '2026-01-01T00:00:00Z' },
  { id: 'm2', name: 'Lucas', sort_order: 2, created_at: '2026-01-01T00:00:00Z' },
];

const CHARACTERS: Character[] = [
  {
    id: 'c1',
    member_id: 'm1',
    name: 'Morcego',
    avatar: 7,
    catchphrase: 'Bora!',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('buildStateResponse', () => {
  const nowMs = Date.parse('2026-05-01T20:00:00.000Z');

  it('attaches responses to activeSignal and clears cooldown while active', () => {
    const activeSignal: Signal = {
      id: 's1',
      member_id: 'm1',
      character_id: 'c1',
      character_name: 'Morcego',
      character_avatar: 7,
      character_catchphrase: 'Bora!',
      reason: 'jogar',
      message: 'Squad',
      created_at: '2026-05-01T19:59:30.000Z',
      expires_at: '2026-05-01T21:59:30.000Z',
      ended_at: null,
    };
    const response: SignalResponse = {
      id: 'r1',
      signal_id: 's1',
      member_id: 'm2',
      character_id: null,
      character_name: 'Lucas',
      character_avatar: 1,
      status: 'chegando',
      first_responded_at: '2026-05-01T19:59:45.000Z',
      updated_at: '2026-05-01T19:59:45.000Z',
    };

    const state = buildStateResponse({
      members: MEMBERS,
      characters: CHARACTERS,
      signals: [activeSignal],
      responses: [response],
      memberId: 'm1',
      nowMs,
    });

    expect(state.activeSignal?.id).toBe('s1');
    expect(state.activeSignal?.responses).toHaveLength(1);
    expect(state.activeSignal?.responses[0]?.id).toBe('r1');
    expect(state.cooldownRemainingSeconds).toBe(0);
    expect(state.serverTime).toBe('2026-05-01T20:00:00.000Z');
  });

  it('ignores ended/expired signals for activeSignal and computes member cooldown', () => {
    const endedSignal: Signal = {
      id: 's-ended',
      member_id: 'm1',
      character_id: 'c1',
      character_name: 'Morcego',
      character_avatar: 7,
      character_catchphrase: 'Bora!',
      reason: 'call',
      message: '',
      created_at: '2026-05-01T19:59:00.000Z',
      expires_at: '2026-05-01T21:59:00.000Z',
      ended_at: '2026-05-01T19:59:20.000Z',
    };
    const expiredSignal: Signal = {
      id: 's-expired',
      member_id: 'm2',
      character_id: null,
      character_name: 'Lucas',
      character_avatar: 1,
      character_catchphrase: '',
      reason: 'role',
      message: '',
      created_at: '2026-05-01T17:00:00.000Z',
      expires_at: '2026-05-01T19:00:00.000Z',
      ended_at: null,
    };

    const stateForM1 = buildStateResponse({
      members: MEMBERS,
      characters: CHARACTERS,
      signals: [endedSignal, expiredSignal],
      responses: [],
      memberId: 'm1',
      nowMs,
    });

    expect(stateForM1.activeSignal).toBeNull();
    expect(stateForM1.recentSignals).toHaveLength(2);
    expect(stateForM1.cooldownRemainingSeconds).toBe(60);

    const stateForM2 = buildStateResponse({
      members: MEMBERS,
      characters: CHARACTERS,
      signals: [endedSignal, expiredSignal],
      responses: [],
      memberId: 'm2',
      nowMs,
    });
    expect(stateForM2.cooldownRemainingSeconds).toBe(0);
  });
});
