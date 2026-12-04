import { describe, expect, it } from 'vitest';

import { computeStats } from '@/lib/stats';
import type {
  Member,
  ResponseStatus,
  Signal,
  SignalResponse,
} from '@/lib/types';

const NOW_ISO = '2026-06-15T12:00:00.000Z';
const NOW_MS = Date.parse(NOW_ISO);
const DAY_MS = 24 * 60 * 60 * 1000;

function makeMember(
  id: string,
  name: string,
  sortOrder: number,
): Member {
  return {
    id,
    name,
    sort_order: sortOrder,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function makeSignal(
  id: string,
  memberId: string,
  createdAtMs: number,
): Signal {
  return {
    id,
    member_id: memberId,
    character_id: `char-${memberId}`,
    character_name: `Hero ${memberId}`,
    character_avatar: 7,
    character_catchphrase: 'Bora!',
    reason: 'jogar',
    message: '',
    created_at: new Date(createdAtMs).toISOString(),
    expires_at: new Date(createdAtMs + 7_200_000).toISOString(),
    ended_at: null,
  };
}

function makeResponse(
  id: string,
  signalId: string,
  memberId: string,
  status: ResponseStatus,
  firstRespondedAtMs: number,
): SignalResponse {
  const iso = new Date(firstRespondedAtMs).toISOString();
  return {
    id,
    signal_id: signalId,
    member_id: memberId,
    character_id: `char-${memberId}`,
    character_name: `Hero ${memberId}`,
    character_avatar: 1,
    status,
    first_responded_at: iso,
    updated_at: iso,
  };
}

const MEMBERS: Member[] = [
  makeMember('m-1', 'Alice', 1),
  makeMember('m-2', 'Bruno', 2),
  makeMember('m-3', 'Carlos', 3),
  makeMember('m-4', 'Dani', 4),
];

describe('computeStats', () => {
  it('returns clean empty stats and null award winners when dataset is empty', () => {
    const stats = computeStats({
      members: MEMBERS,
      signals: [],
      responses: [],
      period: 'all',
      nowMs: NOW_MS,
    });

    expect(stats.period).toBe('all');
    expect(stats.totalSignals).toBe(0);
    expect(stats.totalResponses).toBe(0);
    expect(stats.generatedAt).toBe(NOW_ISO);
    expect(stats.members).toHaveLength(4);

    for (const member of stats.members) {
      expect(member.signalsFired).toBe(0);
      expect(member.responsesTotal).toBe(0);
      expect(member.avgResponseMs).toBeNull();
      expect(member.eligibleSignalsCount).toBe(0);
      expect(member.attendanceRate).toBeNull();
      expect(member.lastFiredAt).toBeNull();
    }

    expect(stats.awards).toHaveLength(5);
    for (const award of stats.awards) {
      expect(award.winner).toBeNull();
    }
  });

  it('filters signals and their responses by 30d window while keeping all for period=all', () => {
    const insideExact = NOW_MS - 30 * DAY_MS; // exact cutoff -> included
    const outsideOld = NOW_MS - 30 * DAY_MS - 1; // 1ms older -> excluded
    const recent = NOW_MS - 2 * DAY_MS;

    const signals: Signal[] = [
      makeSignal('s-old', 'm-1', outsideOld),
      makeSignal('s-cutoff', 'm-2', insideExact),
      makeSignal('s-recent', 'm-1', recent),
    ];

    const responses: SignalResponse[] = [
      makeResponse('r-old', 's-old', 'm-2', 'chegando', outsideOld + 5_000),
      makeResponse('r-cutoff', 's-cutoff', 'm-3', 'cinco', insideExact + 20_000),
      makeResponse('r-recent', 's-recent', 'm-3', 'nao_da', recent + 10_000),
    ];

    const stats30d = computeStats({
      members: MEMBERS,
      signals,
      responses,
      period: '30d',
      nowMs: NOW_MS,
    });

    expect(stats30d.totalSignals).toBe(2);
    expect(stats30d.totalResponses).toBe(2);

    const alice30d = stats30d.members.find((m) => m.memberId === 'm-1')!;
    const bruno30d = stats30d.members.find((m) => m.memberId === 'm-2')!;
    const carlos30d = stats30d.members.find((m) => m.memberId === 'm-3')!;

    expect(alice30d.signalsFired).toBe(1);
    expect(alice30d.lastFiredAt).toBe(new Date(recent).toISOString());
    expect(bruno30d.responsesTotal).toBe(0); // r-old excluded
    expect(carlos30d.responsesTotal).toBe(2);
    expect(carlos30d.avgResponseMs).toBe(15_000);

    const statsAll = computeStats({
      members: MEMBERS,
      signals,
      responses,
      period: 'all',
      nowMs: NOW_MS,
    });

    expect(statsAll.totalSignals).toBe(3);
    expect(statsAll.totalResponses).toBe(3);
    expect(
      statsAll.members.find((m) => m.memberId === 'm-2')!.responsesTotal,
    ).toBe(1);
  });

  it('excludes self-responses from counts, latency, attendance, and awards', () => {
    const t0 = NOW_MS - 60 * 60 * 1000;
    const t1 = NOW_MS - 30 * 60 * 1000;

    const signals: Signal[] = [
      makeSignal('s-1', 'm-1', t0),
      makeSignal('s-2', 'm-1', t1),
    ];

    const responses: SignalResponse[] = [
      // Self-responses from Alice on her own signals -> must be ignored
      makeResponse('r-self-1', 's-1', 'm-1', 'chegando', t0 + 100),
      makeResponse('r-self-2', 's-2', 'm-1', 'cinco', t1 + 100),
      // Valid response from Bruno
      makeResponse('r-valid', 's-1', 'm-2', 'chegando', t0 + 10_000),
    ];

    const stats = computeStats({
      members: MEMBERS,
      signals,
      responses,
      period: 'all',
      nowMs: NOW_MS,
    });

    expect(stats.totalResponses).toBe(1);

    const alice = stats.members.find((m) => m.memberId === 'm-1')!;
    expect(alice.signalsFired).toBe(2);
    expect(alice.eligibleSignalsCount).toBe(0);
    expect(alice.responsesTotal).toBe(0);
    expect(alice.responsesChegando).toBe(0);
    expect(alice.responsesCinco).toBe(0);
    expect(alice.avgResponseMs).toBeNull();
    expect(alice.attendanceRate).toBeNull();

    const bruno = stats.members.find((m) => m.memberId === 'm-2')!;
    expect(bruno.eligibleSignalsCount).toBe(2);
    expect(bruno.responsesTotal).toBe(1);
    expect(bruno.attendanceRate).toBe(50);
  });

  it('computes all 5 awards accurately, including fastestTrigger across all 3 statuses and min 2 responses', () => {
    const base = NOW_MS - 5 * DAY_MS;

    // Alice fires 3 signals (topCaller), Bruno fires 1, Carlos fires 1
    const signals: Signal[] = [
      makeSignal('s-1', 'm-1', base),
      makeSignal('s-2', 'm-1', base + 10_000),
      makeSignal('s-3', 'm-1', base + 20_000),
      makeSignal('s-4', 'm-2', base + 30_000),
      makeSignal('s-5', 'm-3', base + 40_000),
    ];

    const responses: SignalResponse[] = [
      // Dani has only 1 ultra-fast response (1s) -> MUST be ignored for fastestTrigger (< 2 responses)
      makeResponse('r-dani-1', 's-1', 'm-4', 'chegando', base + 1_000),

      // Bruno has 2 responses (one chegando, one nao_da) averaging (4_000 + 6_000) / 2 = 5_000ms -> fastestTrigger!
      makeResponse('r-bruno-1', 's-1', 'm-2', 'chegando', base + 4_000),
      makeResponse('r-bruno-2', 's-2', 'm-2', 'nao_da', base + 16_000),

      // Carlos has 3 responses: 2x cinco (kingOfFive) + 1x chegando, avg = 30_000ms
      makeResponse('r-carlos-1', 's-1', 'm-3', 'cinco', base + 30_000),
      makeResponse('r-carlos-2', 's-2', 'm-3', 'cinco', base + 40_000),
      makeResponse('r-carlos-3', 's-3', 'm-3', 'chegando', base + 50_000),

      // Alice responds to s-4 and s-5 with 2x nao_da (biggestFlaker) and slower avg (40_000ms)
      makeResponse('r-alice-1', 's-4', 'm-1', 'nao_da', base + 70_000),
      makeResponse('r-alice-2', 's-5', 'm-1', 'nao_da', base + 80_000),

      // Bruno also gets 1 more chegando so he leads mostPresent (2x chegando vs Carlos 1x, Dani 1x)
      makeResponse('r-bruno-3', 's-3', 'm-2', 'chegando', base + 25_000),
    ];
    // Recalculate Bruno avg: (4_000 + 6_000 + 5_000) / 3 = 5_000ms

    const stats = computeStats({
      members: MEMBERS,
      signals,
      responses,
      period: 'all',
      nowMs: NOW_MS,
    });

    const byKey = new Map(stats.awards.map((a) => [a.key, a]));

    // 1. topCaller -> Alice (3 chamados)
    const topCaller = byKey.get('topCaller')!;
    expect(topCaller.emoji).toBe('🔦');
    expect(topCaller.winner?.memberId).toBe('m-1');
    expect(topCaller.valueLabel).toBe('3 chamados');

    // 2. fastestTrigger -> Bruno (5s, using chegando + nao_da; Dani with 1s & 1 response ignored)
    const fastest = byKey.get('fastestTrigger')!;
    expect(fastest.emoji).toBe('⚡');
    expect(fastest.winner?.memberId).toBe('m-2');
    expect(fastest.valueLabel).toBe('5s');

    // 3. kingOfFive -> Carlos (2x "5 min")
    const kingOfFive = byKey.get('kingOfFive')!;
    expect(kingOfFive.emoji).toBe('⏳');
    expect(kingOfFive.winner?.memberId).toBe('m-3');
    expect(kingOfFive.valueLabel).toBe('2x "5 min"');

    // 4. biggestFlaker -> Alice (2x "Não dá hoje")
    const flaker = byKey.get('biggestFlaker')!;
    expect(flaker.emoji).toBe('🛌');
    expect(flaker.winner?.memberId).toBe('m-1');
    expect(flaker.valueLabel).toBe('2x "Não dá hoje"');

    // 5. mostPresent -> Bruno (2x "Tô chegando")
    const present = byKey.get('mostPresent')!;
    expect(present.emoji).toBe('🏃');
    expect(present.winner?.memberId).toBe('m-2');
    expect(present.valueLabel).toBe('2x "Tô chegando"');
  });

  it('applies deterministic tie-breakers across awards', () => {
    const base = NOW_MS - 3 * DAY_MS;
    const signals: Signal[] = [
      makeSignal('s-1', 'm-1', base),
      makeSignal('s-2', 'm-2', base + 1_000),
      makeSignal('s-3', 'm-3', base + 2_000),
      makeSignal('s-4', 'm-4', base + 3_000),
    ];

    // Tie scenarios:
    // - topCaller: all 4 have 1 signal -> lowest sort_order (Alice, sort_order 1)
    // - fastestTrigger: Bruno & Carlos both avg 10_000ms, Carlos has 3 responses vs Bruno's 2 -> Carlos wins
    // - biggestFlaker: Bruno & Carlos both have 1x nao_da, Bruno has 0 chegando while Carlos has 1 chegando -> Bruno wins (fewer chegando)
    // - kingOfFive: Alice & Dani both have 1x cinco, Alice has 2 total responses vs Dani's 1 -> Alice wins
    // - mostPresent: Carlos & Dani both have 1x chegando, Carlos has 3 total responses vs Dani's 1 -> Carlos wins
    const responses: SignalResponse[] = [
      // Alice: 1 cinco (to s-2) + 1 nao_da? Let's give Alice 1 cinco + 1 cinco? No, 1 cinco + 1 nao_da -> Wait: then Alice would enter biggestFlaker!
      // Instead give Alice 1 cinco (s-2, 30s) and 1 chegando? Keep her out of nao_da so Bruno vs Carlos tests biggestFlaker cleanly.
      makeResponse('r-a1', 's-2', 'm-1', 'cinco', base + 31_000),
      makeResponse('r-a2', 's-3', 'm-1', 'chegando', base + 32_000),

      // Bruno: 2 responses (1 nao_da, 1 cinco) avg 10_000ms, 0 chegando
      makeResponse('r-b1', 's-1', 'm-2', 'nao_da', base + 10_000),
      makeResponse('r-b2', 's-3', 'm-2', 'cinco', base + 12_000),

      // Carlos: 3 responses (1 nao_da, 1 chegando, 1 cinco) avg 10_000ms
      makeResponse('r-c1', 's-1', 'm-3', 'nao_da', base + 10_000),
      makeResponse('r-c2', 's-2', 'm-3', 'chegando', base + 11_000),
      makeResponse('r-c3', 's-4', 'm-3', 'cinco', base + 13_000),

      // Dani: 2 responses (1 cinco? Wait: to tie mostPresent with Carlos, Dani has 1 chegando; total 2 responses < Carlos 3)
      makeResponse('r-d1', 's-1', 'm-4', 'chegando', base + 20_000),
      makeResponse('r-d2', 's-2', 'm-4', 'chegando', base + 21_000),
    ];

    // Wait: Dani has 2x chegando so Dani would beat Carlos outright on mostPresent.
    // Give Dani only 1x chegando (and 0 other) so Dani ties Carlos on 1x chegando, and Carlos wins via higher responsesTotal (3 vs 1).
    const trimmedResponses = responses.filter((r) => r.id !== 'r-d2');

    // Note on kingOfFive: Alice, Bruno, Carlos all have 1x cinco; Carlos has 3 responsesTotal vs Alice 2, Bruno 2 -> Carlos wins!
    const stats = computeStats({
      members: MEMBERS,
      signals,
      responses: trimmedResponses,
      period: 'all',
      nowMs: NOW_MS,
    });

    const byKey = new Map(stats.awards.map((a) => [a.key, a]));

    expect(byKey.get('topCaller')!.winner?.memberId).toBe('m-1');
    expect(byKey.get('topCaller')!.valueLabel).toBe('1 chamado');
    expect(byKey.get('fastestTrigger')!.winner?.memberId).toBe('m-3');
    expect(byKey.get('kingOfFive')!.winner?.memberId).toBe('m-3');
    expect(byKey.get('biggestFlaker')!.winner?.memberId).toBe('m-2');
    expect(byKey.get('mostPresent')!.winner?.memberId).toBe('m-3');
  });
});
