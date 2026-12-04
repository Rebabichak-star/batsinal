'use client';

import { useCallback, useEffect, useState } from 'react';

import { ApiClientError, fetchStats } from '@/lib/api-client';
import { formatResponseDuration } from '@/lib/time';
import type { StatsData, StatsPeriod } from '@/lib/types';

interface RankingTabProps {
  refreshKey: number;
}

export function RankingTab({ refreshKey }: RankingTabProps) {
  const [period, setPeriod] = useState<StatsPeriod>('all');
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadStats = useCallback(async (targetPeriod: StatsPeriod) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchStats(targetPeriod);
      setStats(data);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível carregar o ranking.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchStats(period)
      .then((data) => {
        if (!active) return;
        setStats(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiClientError) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage('Não foi possível carregar o ranking.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [period, refreshKey]);

  return (
    <div className="space-y-4">
      {/* Filtro de período */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0c0e17]/85 p-2 backdrop-blur-md">
        <div className="grid w-full grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
              period === 'all'
                ? 'bg-[#FFE600] text-[#05060a] shadow-[0_0_18px_rgba(255,230,0,0.25)]'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            Sempre
          </button>
          <button
            type="button"
            onClick={() => setPeriod('30d')}
            className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
              period === '30d'
                ? 'bg-[#FFE600] text-[#05060a] shadow-[0_0_18px_rgba(255,230,0,0.25)]'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            Últimos 30 dias
          </button>
        </div>
      </div>

      {loading && !stats ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-3xl border border-white/10 bg-[#0c0e17]/75"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div className="rounded-3xl border border-rose-500/35 bg-rose-500/10 p-5 text-center">
          <p className="text-sm font-semibold text-rose-200">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadStats(period)}
            className="mt-3 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15"
          >
            Tentar novamente
          </button>
        </div>
      ) : stats ? (
        <>
          {/* Resumo do período */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Bat-Sinais no período
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#FFE600]">
                {stats.totalSignals}
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Respostas válidas
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-white">
                {stats.totalResponses}
              </p>
            </div>
          </div>

          {/* Os 5 prêmios */}
          <section className="space-y-2.5">
            <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
              Premiações do Time Humilde
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {stats.awards.map((award) => (
                <article
                  key={award.key}
                  className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE600]/10 text-xl ring-1 ring-[#FFE600]/25">
                        {award.emoji}
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-white">
                          {award.title}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          {award.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#05060a]/75 px-3 py-2">
                    <span className="text-sm font-extrabold text-[#FFE600]">
                      {award.winner ? award.winner.memberName : 'Sem vencedor'}
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-200">
                      {award.valueLabel}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Tabela comparativa dos membros */}
          <section className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Placar por membro
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2.5 pr-3 font-bold">Membro</th>
                    <th className="pb-2.5 px-2 text-right font-bold">
                      Sinais
                    </th>
                    <th className="pb-2.5 px-2 text-right font-bold">🏃</th>
                    <th className="pb-2.5 px-2 text-right font-bold">⏳</th>
                    <th className="pb-2.5 px-2 text-right font-bold">🛌</th>
                    <th className="pb-2.5 px-2 text-right font-bold">
                      Tempo médio
                    </th>
                    <th className="pb-2.5 pl-2 text-right font-bold">
                      Presença
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {stats.members.map((member) => (
                    <tr key={member.memberId} className="text-slate-200">
                      <td className="py-2.5 pr-3 font-extrabold text-white">
                        {member.memberName}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#FFE600]">
                        {member.signalsFired}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-emerald-300">
                        {member.responsesChegando}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-amber-300">
                        {member.responsesCinco}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-400">
                        {member.responsesNaoDa}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-300">
                        {formatResponseDuration(member.avgResponseMs)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-bold tabular-nums text-white">
                        {member.attendanceRate !== null
                          ? `${member.attendanceRate}%`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
