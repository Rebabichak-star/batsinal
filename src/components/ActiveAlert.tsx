'use client';

import { CharacterSelector } from '@/components/CharacterSelector';
import {
  RESPONSE_STATUSES,
  RESPONSE_STATUS_META,
  SIGNAL_REASON_META,
  getAvatarEmoji,
} from '@/lib/constants';
import { formatCountdown, formatElapsedTime } from '@/lib/time';
import type {
  Character,
  Member,
  ResponseStatus,
  SignalWithResponses,
} from '@/lib/types';

interface ActiveAlertProps {
  signal: SignalWithResponses;
  members: Member[];
  selectedMember: Member;
  selectedCharacter: Character | null;
  memberCharacters: Character[];
  nowMs: number;
  soundEnabled: boolean;
  audioBlocked?: boolean;
  isResponding: boolean;
  isEnding: boolean;
  errorMessage: string | null;
  onToggleSound: () => void;
  onPlayAlertFallback?: () => void;
  onSelectCharacter: (characterId: string) => void;
  onCreateCharacter: () => void;
  onEditCharacter: (character: Character) => void;
  onRespond: (status: ResponseStatus) => Promise<void>;
  onEndSignal: () => Promise<void>;
}

const STATUS_BADGE_STYLES: Record<ResponseStatus, string> = {
  chegando:
    'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  cinco:
    'border-amber-400/35 bg-amber-500/15 text-amber-200',
  nao_da:
    'border-slate-500/40 bg-slate-500/15 text-slate-300',
};

export function ActiveAlert({
  signal,
  members,
  selectedMember,
  selectedCharacter,
  memberCharacters,
  nowMs,
  soundEnabled,
  audioBlocked = false,
  isResponding,
  isEnding,
  errorMessage,
  onToggleSound,
  onPlayAlertFallback,
  onSelectCharacter,
  onCreateCharacter,
  onEditCharacter,
  onRespond,
  onEndSignal,
}: ActiveAlertProps) {
  const isCaller = selectedMember.id === signal.member_id;
  const callerMember = members.find((m) => m.id === signal.member_id);
  const reasonMeta = SIGNAL_REASON_META[signal.reason];
  const myResponse = signal.responses.find(
    (r) => r.member_id === selectedMember.id,
  );

  const memberNameById = new Map(members.map((m) => [m.id, m.name]));
  const respondedIds = new Set(signal.responses.map((r) => r.member_id));
  const pendingMembers = members.filter(
    (m) => m.id !== signal.member_id && !respondedIds.has(m.id),
  );

  const sortedResponses = [...signal.responses].sort(
    (a, b) =>
      Date.parse(a.first_responded_at) - Date.parse(b.first_responded_at),
  );

  return (
    <div className="space-y-4">
      {/* Banner principal do Bat-Sinal aceso */}
      <section className="relative overflow-hidden rounded-3xl border border-[#FFE600]/55 bg-[#0c0e17]/95 p-5 shadow-[0_0_48px_rgba(255,230,0,0.2)] backdrop-blur-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FFE600]/40 bg-[#FFE600]/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FFE600]">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#FFE600]" />
            Bat-Sinal Aceso
          </span>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-slate-300">
              Expira em {formatCountdown(signal.expires_at, nowMs)}
            </span>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Silenciar alertas' : 'Ativar som'}
              className="min-h-[44px] rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              {soundEnabled ? '🔊 Som' : '🔇 Mudo'}
            </button>
          </div>
        </div>

        {audioBlocked && soundEnabled && onPlayAlertFallback && (
          <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-[#FFE600]/45 bg-[#FFE600]/12 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold text-amber-100">
              O navegador bloqueou o som automático do chamado.
            </p>
            <button
              type="button"
              onClick={onPlayAlertFallback}
              className="min-h-[56px] shrink-0 rounded-2xl bg-[#FFE600] px-4 py-3 text-xs font-extrabold text-[#05060a] shadow-[0_0_20px_rgba(255,230,0,0.3)] transition hover:bg-[#fff04d] active:scale-[0.98]"
            >
              🔊 Tocar alerta
            </button>
          </div>
        )}

        {/* Chamador */}
        <div className="mt-5 flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#FFE600]/50 bg-[#05060a] text-4xl shadow-[0_0_24px_rgba(255,230,0,0.22)]">
            {getAvatarEmoji(signal.character_avatar)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-xl font-black text-white sm:text-2xl">
                {signal.character_name}
              </h2>
              <span className="text-xs font-semibold text-slate-400">
                ({callerMember?.name ?? 'Membro'})
              </span>
            </div>

            {signal.character_catchphrase && (
              <p className="mt-1 text-xs italic text-slate-300">
                “{signal.character_catchphrase}”
              </p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFE600]/30 bg-[#FFE600]/10 px-2.5 py-1 text-xs font-bold text-[#FFE600]">
                <span>{reasonMeta.emoji}</span>
                <span>{reasonMeta.label}</span>
              </span>
              <span className="text-xs text-slate-400">
                Acendido {formatElapsedTime(signal.created_at, nowMs)}
              </span>
            </div>
          </div>
        </div>

        {signal.message && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#05060a]/80 px-4 py-3 text-sm font-medium text-slate-100">
            “{signal.message}”
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {/* Ação: Encerrar (chamador) OU Responder (demais membros) */}
        <div className="mt-5 border-t border-white/10 pt-5">
          {isCaller ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-400">
                Você acendeu este Bat-Sinal. Acompanhe as respostas da galera
                abaixo ou encerre quando o bonde fechar.
              </p>
              <button
                type="button"
                onClick={() => void onEndSignal()}
                disabled={isEnding}
                className="min-h-[56px] shrink-0 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-5 py-3.5 text-sm font-extrabold text-rose-200 transition hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-60"
              >
                {isEnding ? 'Encerrando...' : 'Encerrar Bat-Sinal'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Sua resposta como{' '}
                  <span className="text-[#FFE600]">
                    {selectedCharacter?.name ?? selectedMember.name}
                  </span>
                </span>
                {myResponse && (
                  <span className="text-[11px] font-semibold text-emerald-300">
                    Resposta registrada — pode mudar a qualquer hora
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {RESPONSE_STATUSES.map((status) => {
                  const meta = RESPONSE_STATUS_META[status];
                  const isCurrent = myResponse?.status === status;

                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={isResponding || !selectedCharacter}
                      onClick={() => void onRespond(status)}
                      className={`flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-extrabold transition active:scale-[0.98] disabled:opacity-60 ${
                        isCurrent
                          ? 'border-[#FFE600] bg-[#FFE600] text-[#05060a] shadow-[0_0_24px_rgba(255,230,0,0.35)]'
                          : 'border-white/15 bg-white/[0.04] text-white hover:border-[#FFE600]/60 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span className="text-lg">{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Se não for o chamador, permite trocar de personagem antes de responder */}
      {!isCaller && (
        <CharacterSelector
          characters={memberCharacters}
          selectedCharacterId={selectedCharacter?.id ?? null}
          onSelectCharacter={onSelectCharacter}
          onCreateNew={onCreateCharacter}
          onEditCharacter={onEditCharacter}
        />
      )}

      {/* Lista de respostas em tempo real */}
      <section className="rounded-3xl border border-white/10 bg-[#0c0e17]/85 p-4 backdrop-blur-md sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Respostas do Time ({sortedResponses.length}/
            {Math.max(1, members.length - 1)})
          </h3>
          {pendingMembers.length > 0 && (
            <span className="text-[11px] text-slate-500">
              Faltam {pendingMembers.length}
            </span>
          )}
        </div>

        {sortedResponses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-sm text-slate-400">
            Ninguém respondeu ainda. O sinal acabou de subir pro céu!
          </div>
        ) : (
          <ul className="space-y-2">
            {sortedResponses.map((response) => {
              const meta = RESPONSE_STATUS_META[response.status];
              const memberName = memberNameById.get(response.member_id);

              return (
                <li
                  key={response.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#05060a] text-xl ring-1 ring-white/10">
                      {getAvatarEmoji(response.character_avatar)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="truncate text-sm font-bold text-white">
                          {response.character_name}
                        </span>
                        {memberName && (
                          <span className="shrink-0 text-xs text-slate-400">
                            ({memberName})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {formatElapsedTime(response.updated_at, nowMs)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold ${
                      STATUS_BADGE_STYLES[response.status]
                    }`}
                  >
                    <span>{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {pendingMembers.length > 0 && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Aguardando sinal de vida
            </p>
            <div className="flex flex-wrap gap-1.5">
              {pendingMembers.map((member) => (
                <span
                  key={member.id}
                  className="rounded-full border border-white/10 bg-white/[0.02] px-2.5 py-1 text-xs text-slate-400"
                >
                  {member.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
