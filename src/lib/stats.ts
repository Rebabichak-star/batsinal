import { MIN_FASTEST_RESPONSES } from './constants';
import { formatResponseDuration } from './time';
import type {
  AwardEntry,
  Member,
  MemberStats,
  Signal,
  SignalResponse,
  StatsData,
  StatsPeriod,
} from './types';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface ComputeStatsInput {
  members: Member[];
  signals: Signal[];
  responses: SignalResponse[];
  period: StatsPeriod;
  nowMs?: number;
}

function compareByOrder(
  a: MemberStats,
  b: MemberStats,
  orderMap: Map<string, number>,
): number {
  const orderA = orderMap.get(a.memberId) ?? Number.MAX_SAFE_INTEGER;
  const orderB = orderMap.get(b.memberId) ?? Number.MAX_SAFE_INTEGER;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  return a.memberName.localeCompare(b.memberName, 'pt-BR');
}

function pickWinner(
  candidates: MemberStats[],
  comparator: (a: MemberStats, b: MemberStats) => number,
  orderMap: Map<string, number>,
): MemberStats | null {
  if (candidates.length === 0) {
    return null;
  }

  const sorted = [...candidates].sort((a, b) => {
    const primary = comparator(a, b);
    if (primary !== 0) {
      return primary;
    }
    return compareByOrder(a, b, orderMap);
  });

  return sorted[0] ?? null;
}

export function computeStats({
  members,
  signals,
  responses,
  period,
  nowMs = Date.now(),
}: ComputeStatsInput): StatsData {
  const sortedMembers = [...members].sort((a, b) => {
    if (a.sort_order !== b.sort_order) {
      return a.sort_order - b.sort_order;
    }
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  const orderMap = new Map<string, number>(
    sortedMembers.map((m) => [m.id, m.sort_order]),
  );

  const cutoffMs = period === '30d' ? nowMs - THIRTY_DAYS_MS : -Infinity;
  const filteredSignals = signals.filter((signal) => {
    const createdMs = Date.parse(signal.created_at);
    return Number.isFinite(createdMs) && createdMs >= cutoffMs;
  });

  const signalById = new Map<string, Signal>(
    filteredSignals.map((signal) => [signal.id, signal]),
  );

  // Excluir auto-respostas e respostas de sinais fora do período.
  const validResponses = responses.filter((response) => {
    const signal = signalById.get(response.signal_id);
    if (!signal) {
      return false;
    }
    return response.member_id !== signal.member_id;
  });

  const memberStats: MemberStats[] = sortedMembers.map((member) => {
    const firedSignals = filteredSignals.filter(
      (signal) => signal.member_id === member.id,
    );

    let lastFiredAt: string | null = null;
    let lastFiredMs = -Infinity;
    for (const signal of firedSignals) {
      const createdMs = Date.parse(signal.created_at);
      if (Number.isFinite(createdMs) && createdMs > lastFiredMs) {
        lastFiredMs = createdMs;
        lastFiredAt = signal.created_at;
      }
    }

    const eligibleSignalsCount = filteredSignals.length - firedSignals.length;

    const memberResponses = validResponses.filter(
      (response) => response.member_id === member.id,
    );

    let responsesChegando = 0;
    let responsesCinco = 0;
    let responsesNaoDa = 0;
    const responseDeltasMs: number[] = [];

    for (const response of memberResponses) {
      if (response.status === 'chegando') {
        responsesChegando += 1;
      } else if (response.status === 'cinco') {
        responsesCinco += 1;
      } else if (response.status === 'nao_da') {
        responsesNaoDa += 1;
      }

      const signal = signalById.get(response.signal_id);
      if (signal) {
        const signalCreatedMs = Date.parse(signal.created_at);
        const firstRespondedMs = Date.parse(response.first_responded_at);
        if (
          Number.isFinite(signalCreatedMs) &&
          Number.isFinite(firstRespondedMs)
        ) {
          responseDeltasMs.push(Math.max(0, firstRespondedMs - signalCreatedMs));
        }
      }
    }

    const avgResponseMs =
      responseDeltasMs.length > 0
        ? Math.round(
            responseDeltasMs.reduce((acc, val) => acc + val, 0) /
              responseDeltasMs.length,
          )
        : null;

    const attendedCount = responsesChegando + responsesCinco;
    const attendanceRate =
      eligibleSignalsCount > 0
        ? Math.round((attendedCount / eligibleSignalsCount) * 100)
        : null;

    return {
      memberId: member.id,
      memberName: member.name,
      signalsFired: firedSignals.length,
      responsesTotal: memberResponses.length,
      responsesChegando,
      responsesCinco,
      responsesNaoDa,
      avgResponseMs,
      eligibleSignalsCount,
      attendanceRate,
      lastFiredAt,
    };
  });

  // 1. Quem mais acende o sinal (maior signalsFired > 0)
  const topCallerWinner = pickWinner(
    memberStats.filter((m) => m.signalsFired > 0),
    (a, b) => b.signalsFired - a.signalsFired,
    orderMap,
  );

  // 2. Mais rápido no gatilho (menor tempo médio entre os 3 status, mín. 2 respostas, sem auto-respostas)
  const fastestTriggerWinner = pickWinner(
    memberStats.filter(
      (m) =>
        m.avgResponseMs !== null && m.responsesTotal >= MIN_FASTEST_RESPONSES,
    ),
    (a, b) => {
      const diff = (a.avgResponseMs ?? Infinity) - (b.avgResponseMs ?? Infinity);
      if (diff !== 0) {
        return diff;
      }
      return b.responsesTotal - a.responsesTotal;
    },
    orderMap,
  );

  // 3. Rei dos 5 minutinhos (maior responsesCinco > 0)
  const kingOfFiveWinner = pickWinner(
    memberStats.filter((m) => m.responsesCinco > 0),
    (a, b) => {
      const diff = b.responsesCinco - a.responsesCinco;
      if (diff !== 0) {
        return diff;
      }
      return b.responsesTotal - a.responsesTotal;
    },
    orderMap,
  );

  // 4. Furão-mor (maior responsesNaoDa > 0)
  const biggestFlakerWinner = pickWinner(
    memberStats.filter((m) => m.responsesNaoDa > 0),
    (a, b) => {
      const diff = b.responsesNaoDa - a.responsesNaoDa;
      if (diff !== 0) {
        return diff;
      }
      const chegandoDiff = a.responsesChegando - b.responsesChegando;
      if (chegandoDiff !== 0) {
        return chegandoDiff;
      }
      return b.responsesTotal - a.responsesTotal;
    },
    orderMap,
  );

  // 5. Mais presente (maior responsesChegando > 0)
  const mostPresentWinner = pickWinner(
    memberStats.filter((m) => m.responsesChegando > 0),
    (a, b) => {
      const diff = b.responsesChegando - a.responsesChegando;
      if (diff !== 0) {
        return diff;
      }
      return b.responsesTotal - a.responsesTotal;
    },
    orderMap,
  );

  const awards: AwardEntry[] = [
    {
      key: 'topCaller',
      title: 'Quem mais acende o sinal',
      emoji: '🔦',
      description: 'Quem mais acendeu o Bat-Sinal chamando o Time Humilde.',
      winner: topCallerWinner,
      valueLabel: topCallerWinner
        ? `${topCallerWinner.signalsFired} ${topCallerWinner.signalsFired === 1 ? 'chamado' : 'chamados'}`
        : 'Sem chamados ainda',
    },
    {
      key: 'fastestTrigger',
      title: 'Mais rápido no gatilho',
      emoji: '⚡',
      description: `Menor tempo médio de resposta (mín. ${MIN_FASTEST_RESPONSES} respostas).`,
      winner: fastestTriggerWinner,
      valueLabel: fastestTriggerWinner
        ? formatResponseDuration(fastestTriggerWinner.avgResponseMs)
        : `Mín. ${MIN_FASTEST_RESPONSES} respostas`,
    },
    {
      key: 'kingOfFive',
      title: 'Rei dos 5 minutinhos',
      emoji: '⏳',
      description: 'Quem mais respondeu "5 minutinhos" nos chamados.',
      winner: kingOfFiveWinner,
      valueLabel: kingOfFiveWinner
        ? `${kingOfFiveWinner.responsesCinco}x "5 min"`
        : 'Ninguém atrasado ainda',
    },
    {
      key: 'biggestFlaker',
      title: 'Furão-mor',
      emoji: '🛌',
      description: 'Quem mais mandou "Não dá hoje" nos chamados.',
      winner: biggestFlakerWinner,
      valueLabel: biggestFlakerWinner
        ? `${biggestFlakerWinner.responsesNaoDa}x "Não dá hoje"`
        : 'Ninguém furou ainda',
    },
    {
      key: 'mostPresent',
      title: 'Mais presente',
      emoji: '🏃',
      description: 'Quem mais respondeu "Tô chegando" nos chamados.',
      winner: mostPresentWinner,
      valueLabel: mostPresentWinner
        ? `${mostPresentWinner.responsesChegando}x "Tô chegando"`
        : 'Sem presenças ainda',
    },
  ];

  return {
    period,
    totalSignals: filteredSignals.length,
    totalResponses: validResponses.length,
    members: memberStats,
    awards,
    generatedAt: new Date(nowMs).toISOString(),
  };
}
