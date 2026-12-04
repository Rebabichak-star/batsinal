'use client';

import { useCallback, useEffect, useState } from 'react';

import { ApiClientError, fetchHistory } from '@/lib/api-client';
import {
  RESPONSE_STATUS_META,
  SIGNAL_REASON_META,
  getAvatarEmoji,
} from '@/lib/constants';
import { formatSignalDate, getSignalLifecycleStatus } from '@/lib/time';
import type {
  Member,
  SignalLifecycleStatus,
  SignalWithResponses,
} from '@/lib/types';

interface HistoryTabProps {
  members: Member[];
  nowMs: number;
  refreshKey: number;
}

const LIFECYCLE_BADGE: Record<
  SignalLifecycleStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Ativo',
    className: 'border-[#FFE600]/45 bg-[#FFE600]/15 text-[#FFE600]',
  },
  ended: {
    label: 'Encerrado',
    className: 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200',
  },
  expired: {
    label: 'Expirado',
    className: 'border-slate-500/35 bg-slate-500/10 text-slate-300',
  },
};

export function HistoryTab({ members, nowMs, refreshKey }: HistoryTabProps) {
  const [signals, setSignals] = useState<SignalWithResponses[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const memberNameById = new Map(members.map((m) => [m.id, m.name]));

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchHistory();
      setSignals(data.signals);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível carregar o histórico.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchHistory()
      .then((data) => {
        if (!active) return;
        setSignals(data.signals);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiClientError) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage('Não foi possível carregar o histórico.');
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
  }, [refreshKey]);

  if (loading && signals.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-3xl border border-white/10 bg-[#0c0e17]/75"
          />
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="rounded-3xl border border-rose-500/35 bg-rose-500/10 p-5 text-center">
        <p className="text-sm font-semibold text-rose-200">{errorMessage}</p>
        <button
          type="button"
          onClick={() => void loadHistory()}
          className="mt-3 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (signals.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-8 text-center backdrop-blur-md">
        <p className="text-2xl">🦇</p>
        <h3 className="mt-2 text-base font-black text-white">
          Nenhum Bat-Sinal registrado ainda
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          Assim que alguém acender o primeiro sinal, o histórico completo
          aparece aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Últimos {signals.length} chamados
        </h2>
        <button
          type="button"
          onClick={() => void loadHistory()}
          disabled={loading}
          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
        >
          {loading ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      {signals.map((signal) => {
        const reasonMeta = SIGNAL_REASON_META[signal.reason];
        const lifecycle = getSignalLifecycleStatus(signal, nowMs);
        const lifecycleMeta = LIFECYCLE_BADGE[lifecycle];
        const callerName = memberNameById.get(signal.member_id) ?? 'Membro';

        const countChegando = signal.responses.filter(
          (r) => r.status === 'chegando',
        ).length;
        const countCinco = signal.responses.filter(
          (r) => r.status === 'cinco',
        ).length;
        const countNaoDa = signal.responses.filter(
          (r) => r.status === 'nao_da',
        ).length;

        return (
          <article
            key={signal.id}
            className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#05060a] text-2xl ring-1 ring-white/10">
                  {getAvatarEmoji(signal.character_avatar)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <h3 className="truncate text-sm font-black text-white sm:text-base">
                      {signal.character_name}
                    </h3>
                    <span className="text-xs text-slate-400">
                      ({callerName})
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {formatSignalDate(signal.created_at)}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${lifecycleMeta.className}`}
              >
                {lifecycleMeta.label}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-bold text-slate-200">
                <span>{reasonMeta.emoji}</span>
                <span>{reasonMeta.label}</span>
              </span>

              {signal.message && (
                <span className="text-xs text-slate-300">
                  “{signal.message}”
                </span>
              )}
            </div>

            {/* Contagem de respostas */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-xs">
              <span className="rounded-lg bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-200">
                🏃 {countChegando}
              </span>
              <span className="rounded-lg bg-amber-500/10 px-2 py-1 font-semibold text-amber-200">
                ⏳ {countCinco}
              </span>
              <span className="rounded-lg bg-slate-500/10 px-2 py-1 font-semibold text-slate-300">
                🛌 {countNaoDa}
              </span>
            </div>

            {signal.responses.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {signal.responses.map((response) => {
                  const statusMeta = RESPONSE_STATUS_META[response.status];
                  const responderName = memberNameById.get(response.member_id);
                  return (
                    <span
                      key={response.id}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300"
                    >
                      <span>{getAvatarEmoji(response.character_avatar)}</span>
                      <span className="font-semibold text-white">
                        {responderName ?? response.character_name}
                      </span>
                      <span>{statusMeta.emoji}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
