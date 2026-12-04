'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ActiveAlert } from '@/components/ActiveAlert';
import { CharacterModal } from '@/components/CharacterModal';
import { HistoryTab } from '@/components/HistoryTab';
import { MemberPicker } from '@/components/MemberPicker';
import { NightSky } from '@/components/NightSky';
import { PushBanner } from '@/components/PushBanner';
import { RankingTab } from '@/components/RankingTab';
import { Searchlight } from '@/components/Searchlight';
import { SignalComposer } from '@/components/SignalComposer';
import { useLiveData } from '@/hooks/useLiveData';
import {
  ApiClientError,
  endSignal,
  fireSignal,
  logoutAccess,
  respondToSignal,
} from '@/lib/api-client';
import { SIGNAL_COOLDOWN_SECONDS, getAvatarEmoji } from '@/lib/constants';
import {
  getStoredCharacterId,
  getStoredMemberId,
  getStoredSoundEnabled,
  setStoredCharacterId,
  setStoredMemberId,
  setStoredSoundEnabled,
} from '@/lib/session';
import { playBatSignalAlert, playResponsePing } from '@/lib/sounds';
import { getCooldownRemainingSeconds, isSignalActive } from '@/lib/time';
import type {
  Character,
  Member,
  ResponseStatus,
  Signal,
  SignalReason,
  SignalWithResponses,
} from '@/lib/types';

type AppTab = 'signal' | 'history' | 'ranking';

interface BatSinalAppProps {
  configured: boolean;
  initialMembers: Member[];
  initialCharacters: Character[];
  initialLatestSignal: SignalWithResponses | null;
  initialRecentSignals: Signal[];
  vapidPublicKey: string | null;
  initialNowMs: number;
}

export function BatSinalApp({
  configured,
  initialMembers,
  initialCharacters,
  initialLatestSignal,
  initialRecentSignals,
  vapidPublicKey,
  initialNowMs,
}: BatSinalAppProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AppTab>('signal');
  const [nowMs, setNowMs] = useState<number>(initialNowMs);
  const [hydrated, setHydrated] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null,
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioBlockedSignalId, setAudioBlockedSignalId] = useState<
    string | null
  >(null);
  const [memberModalOpen, setMemberModalOpen] = useState(false);

  const [characterModalState, setCharacterModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    character: Character | null;
  }>({
    isOpen: false,
    mode: 'create',
    character: null,
  });

  const [isHoldingButton, setIsHoldingButton] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [isFiring, setIsFiring] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [statsRefreshKey, setStatsRefreshKey] = useState(0);

  // Refs para callbacks assíncronos sem precisar recriar assinaturas
  const selectedMemberIdRef = useRef<string | null>(selectedMemberId);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const alertedSignalIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    selectedMemberIdRef.current = selectedMemberId;
    soundEnabledRef.current = soundEnabled;
  }, [selectedMemberId, soundEnabled]);

  const triggerSignalAlert = useCallback((signal: Signal) => {
    if (!soundEnabledRef.current) return;
    if (!isSignalActive(signal, Date.now())) return;
    if (!selectedMemberIdRef.current) return;
    if (signal.member_id === selectedMemberIdRef.current) return;
    if (alertedSignalIdsRef.current.has(signal.id)) return;

    alertedSignalIdsRef.current.add(signal.id);
    void playBatSignalAlert().then((played) => {
      if (!played) {
        setAudioBlockedSignalId(signal.id);
      } else {
        setAudioBlockedSignalId((prev) => (prev === signal.id ? null : prev));
      }
    });
  }, []);

  const {
    members,
    characters,
    setCharacters,
    latestSignal,
    setLatestSignal,
    recentSignals,
    setRecentSignals,
    resync,
  } = useLiveData({
    configured,
    initialMembers,
    initialCharacters,
    initialLatestSignal,
    initialRecentSignals,
    selectedMemberId,
    onSignalDetected: triggerSignalAlert,
    onResponseDetected: (incoming) => {
      if (
        soundEnabledRef.current &&
        incoming.member_id !== selectedMemberIdRef.current
      ) {
        playResponsePing();
      }
    },
    onClockSync: (syncedNowMs) => setNowMs(syncedNowMs),
    onDataUpdated: () => {
      setHistoryRefreshKey((k) => k + 1);
      setStatsRefreshKey((k) => k + 1);
    },
  });

  // Registrar Service Worker
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // Restaurar seleção local do usuário após montagem (sem cascata síncrona)
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const storedMemberId = getStoredMemberId();
      const validMember = members.find((m) => m.id === storedMemberId);
      const resolvedMemberId = validMember?.id ?? null;

      setSelectedMemberId(resolvedMemberId);
      if (resolvedMemberId) {
        const storedCharId = getStoredCharacterId();
        const memberChars = characters.filter(
          (c) => c.member_id === resolvedMemberId,
        );
        const validChar =
          memberChars.find((c) => c.id === storedCharId) ?? memberChars[0];
        setSelectedCharacterId(validChar?.id ?? null);
      }
      setSoundEnabled(getStoredSoundEnabled());
      setNowMs(Date.now());
      setHydrated(true);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // Executar apenas na montagem inicial
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId],
  );

  const memberCharacters = useMemo(() => {
    if (!selectedMemberId) return [];
    return characters.filter((c) => c.member_id === selectedMemberId);
  }, [characters, selectedMemberId]);

  const selectedCharacter = useMemo(() => {
    if (memberCharacters.length === 0) return null;
    return (
      memberCharacters.find((c) => c.id === selectedCharacterId) ??
      memberCharacters[0]
    );
  }, [memberCharacters, selectedCharacterId]);

  const activeSignal = useMemo(() => {
    if (!latestSignal) return null;
    return isSignalActive(latestSignal, nowMs) ? latestSignal : null;
  }, [latestSignal, nowMs]);

  // Toca a sirene 1x por signal.id ao abrir o app com um sinal já ativo
  useEffect(() => {
    if (!hydrated || !selectedMemberId || !activeSignal || !soundEnabled) {
      return;
    }
    triggerSignalAlert(activeSignal);
  }, [hydrated, selectedMemberId, activeSignal, soundEnabled, triggerSignalAlert]);

  const lastSignalBySelectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    const found = recentSignals.find((s) => s.member_id === selectedMemberId);
    if (found) return found;
    if (latestSignal && latestSignal.member_id === selectedMemberId) {
      return latestSignal;
    }
    return null;
  }, [recentSignals, latestSignal, selectedMemberId]);

  const cooldownSeconds = useMemo(() => {
    if (!lastSignalBySelectedMember || activeSignal) return 0;
    return getCooldownRemainingSeconds(
      lastSignalBySelectedMember.created_at,
      SIGNAL_COOLDOWN_SECONDS,
      nowMs,
    );
  }, [lastSignalBySelectedMember, activeSignal, nowMs]);

  // Tick de 1s quando há Bat-Sinal ativo ou cooldown correndo
  useEffect(() => {
    if (!activeSignal && cooldownSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [activeSignal, cooldownSeconds]);

  const handleSelectMember = useCallback(
    (memberId: string) => {
      setSelectedMemberId(memberId);
      setStoredMemberId(memberId);
      setActionError(null);

      const memberChars = characters.filter((c) => c.member_id === memberId);
      const firstChar = memberChars[0] ?? null;
      setSelectedCharacterId(firstChar?.id ?? null);
      setStoredCharacterId(firstChar?.id ?? null);
    },
    [characters],
  );

  const handleSelectCharacter = useCallback((characterId: string) => {
    setSelectedCharacterId(characterId);
    setStoredCharacterId(characterId);
    setActionError(null);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setStoredSoundEnabled(next);
      if (!next) {
        setAudioBlockedSignalId(null);
      }
      return next;
    });
  }, []);

  const handlePlayAlertFallback = useCallback(async () => {
    const played = await playBatSignalAlert();
    if (played) {
      setAudioBlockedSignalId(null);
    }
  }, []);

  const handleFireSignal = useCallback(
    async ({
      reason,
      message,
    }: {
      reason: SignalReason;
      message: string;
    }): Promise<boolean> => {
      if (!selectedMember || !selectedCharacter || isFiring) return false;

      setIsFiring(true);
      setActionError(null);

      try {
        const res = await fireSignal({
          memberId: selectedMember.id,
          characterId: selectedCharacter.id,
          reason,
          message,
        });

        alertedSignalIdsRef.current.add(res.signal.id);
        setLatestSignal({ ...res.signal, responses: [] });
        setRecentSignals((prev) => [
          res.signal,
          ...prev.filter((s) => s.id !== res.signal.id),
        ]);
        setNowMs(Date.now());
        setHistoryRefreshKey((k) => k + 1);
        setStatsRefreshKey((k) => k + 1);
        return true;
      } catch (error) {
        if (error instanceof ApiClientError) {
          setActionError(error.message);
          if (error.code === 'ACTIVE_SIGNAL') {
            void resync();
          }
        } else {
          setActionError('Erro ao acender o Bat-Sinal. Tente novamente.');
        }
        return false;
      } finally {
        setIsFiring(false);
      }
    },
    [
      selectedMember,
      selectedCharacter,
      isFiring,
      setLatestSignal,
      setRecentSignals,
      resync,
    ],
  );

  const handleEndSignal = useCallback(async () => {
    if (!activeSignal || !selectedMember || isEnding) return;

    setIsEnding(true);
    setActionError(null);

    try {
      const res = await endSignal(activeSignal.id, selectedMember.id);
      setLatestSignal((prev) =>
        prev && prev.id === res.signal.id
          ? { ...res.signal, responses: prev.responses }
          : { ...res.signal, responses: [] },
      );
      setRecentSignals((prev) =>
        prev.map((s) => (s.id === res.signal.id ? res.signal : s)),
      );
      setNowMs(Date.now());
      setHistoryRefreshKey((k) => k + 1);
      setStatsRefreshKey((k) => k + 1);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error.message);
        if (error.code === 'SIGNAL_INACTIVE') {
          void resync();
        }
      } else {
        setActionError('Não foi possível encerrar o Bat-Sinal.');
      }
    } finally {
      setIsEnding(false);
    }
  }, [
    activeSignal,
    selectedMember,
    isEnding,
    setLatestSignal,
    setRecentSignals,
    resync,
  ]);

  const handleRespond = useCallback(
    async (status: ResponseStatus) => {
      if (!activeSignal || !selectedMember || !selectedCharacter || isResponding) {
        return;
      }

      setIsResponding(true);
      setActionError(null);

      try {
        const res = await respondToSignal(activeSignal.id, {
          memberId: selectedMember.id,
          characterId: selectedCharacter.id,
          status,
        });

        setLatestSignal((prev) => {
          if (!prev || prev.id !== res.response.signal_id) return prev;
          const idx = prev.responses.findIndex(
            (r) =>
              r.id === res.response.id || r.member_id === res.response.member_id,
          );
          const nextResponses = [...prev.responses];
          if (idx >= 0) {
            nextResponses[idx] = res.response;
          } else {
            nextResponses.push(res.response);
          }
          return { ...prev, responses: nextResponses };
        });

        setHistoryRefreshKey((k) => k + 1);
        setStatsRefreshKey((k) => k + 1);
      } catch (error) {
        if (error instanceof ApiClientError) {
          setActionError(error.message);
          if (error.code === 'SIGNAL_INACTIVE') {
            void resync();
          }
        } else {
          setActionError('Erro ao enviar sua resposta.');
        }
      } finally {
        setIsResponding(false);
      }
    },
    [
      activeSignal,
      selectedMember,
      selectedCharacter,
      isResponding,
      setLatestSignal,
      resync,
    ],
  );

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logoutAccess();
    } finally {
      router.replace('/acesso');
      router.refresh();
    }
  }, [isLoggingOut, router]);

  const audioBlocked = Boolean(
    activeSignal &&
      soundEnabled &&
      audioBlockedSignalId === activeSignal.id &&
      selectedMember &&
      activeSignal.member_id !== selectedMember.id,
  );

  return (
    <div className="relative min-h-dvh w-full bg-[#05060a]">
      <NightSky />
      <Searchlight
        active={Boolean(activeSignal)}
        charging={isHoldingButton}
        chargeProgress={holdProgress}
      />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 sm:pt-[calc(1.5rem+env(safe-area-inset-top))]">
        {/* Cabeçalho */}
        <header className="mb-4 flex items-center justify-between gap-2 rounded-3xl border border-white/10 bg-[#0c0e17]/85 px-4 py-3 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FFE600] bg-[#FFE600] text-[#05060a] shadow-[0_0_18px_rgba(255,230,0,0.4)]">
              <span className="text-sm font-black tracking-tighter">TH</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-black tracking-tight text-white sm:text-base">
                Bat-Sinal TH
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                {activeSignal
                  ? 'Sinal aceso no céu agora'
                  : 'Time Humilde em vigília'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {selectedMember && (
              <button
                type="button"
                onClick={() => setMemberModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white transition hover:border-[#FFE600]/50 hover:bg-white/10"
              >
                <span>
                  {selectedCharacter
                    ? getAvatarEmoji(selectedCharacter.avatar)
                    : '🦇'}
                </span>
                <span className="max-w-[92px] truncate">
                  {selectedMember.name}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
              title={soundEnabled ? 'Som ligado' : 'Som silenciado'}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs text-slate-200 transition hover:bg-white/10"
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              title="Sair do QG"
              className="min-h-[44px] rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              Sair
            </button>
          </div>
        </header>

        {/* Estado não configurado */}
        {!configured ? (
          <section className="my-auto rounded-3xl border border-amber-400/35 bg-[#0c0e17]/95 p-6 text-sm text-amber-100 backdrop-blur-md">
            <h2 className="text-lg font-black text-amber-300">
              Banco Supabase ainda não configurado
            </h2>
            <p className="mt-2 leading-relaxed text-slate-300">
              Configure as variáveis{' '}
              <code className="font-mono text-white">
                NEXT_PUBLIC_SUPABASE_URL
              </code>
              ,{' '}
              <code className="font-mono text-white">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{' '}
              e{' '}
              <code className="font-mono text-white">
                SUPABASE_SERVICE_ROLE_KEY
              </code>{' '}
              no ambiente e execute{' '}
              <code className="font-mono text-white">supabase/schema.sql</code>{' '}
              no SQL Editor do Supabase.
            </p>
          </section>
        ) : !hydrated ? (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-3xl border border-white/10 bg-[#0c0e17]/75" />
            <div className="h-64 animate-pulse rounded-3xl border border-white/10 bg-[#0c0e17]/75" />
          </div>
        ) : !selectedMember ? (
          <MemberPicker
            members={members}
            characters={characters}
            selectedMemberId={null}
            onSelectMember={handleSelectMember}
          />
        ) : (
          <main className="flex-1 space-y-4">
            <PushBanner
              member={selectedMember}
              vapidPublicKey={vapidPublicKey}
            />

            {activeTab === 'signal' &&
              (activeSignal ? (
                <ActiveAlert
                  signal={activeSignal}
                  members={members}
                  selectedMember={selectedMember}
                  selectedCharacter={selectedCharacter}
                  memberCharacters={memberCharacters}
                  nowMs={nowMs}
                  soundEnabled={soundEnabled}
                  audioBlocked={audioBlocked}
                  isResponding={isResponding}
                  isEnding={isEnding}
                  errorMessage={actionError}
                  onToggleSound={handleToggleSound}
                  onPlayAlertFallback={() => void handlePlayAlertFallback()}
                  onSelectCharacter={handleSelectCharacter}
                  onCreateCharacter={() =>
                    setCharacterModalState({
                      isOpen: true,
                      mode: 'create',
                      character: null,
                    })
                  }
                  onEditCharacter={(char) =>
                    setCharacterModalState({
                      isOpen: true,
                      mode: 'edit',
                      character: char,
                    })
                  }
                  onRespond={handleRespond}
                  onEndSignal={handleEndSignal}
                />
              ) : (
                <SignalComposer
                  selectedMember={selectedMember}
                  selectedCharacter={selectedCharacter}
                  memberCharacters={memberCharacters}
                  cooldownSeconds={cooldownSeconds}
                  soundEnabled={soundEnabled}
                  isSubmitting={isFiring}
                  errorMessage={actionError}
                  onSelectCharacter={handleSelectCharacter}
                  onCreateCharacter={() =>
                    setCharacterModalState({
                      isOpen: true,
                      mode: 'create',
                      character: null,
                    })
                  }
                  onEditCharacter={(char) =>
                    setCharacterModalState({
                      isOpen: true,
                      mode: 'edit',
                      character: char,
                    })
                  }
                  onFireSignal={handleFireSignal}
                  onHoldStateChange={setIsHoldingButton}
                  onHoldProgressChange={setHoldProgress}
                />
              ))}

            {activeTab === 'history' && (
              <HistoryTab
                members={members}
                nowMs={nowMs}
                refreshKey={historyRefreshKey}
              />
            )}

            {activeTab === 'ranking' && (
              <RankingTab refreshKey={statsRefreshKey} />
            )}
          </main>
        )}
      </div>

      {/* Barra inferior de navegação (3 abas) */}
      {configured && selectedMember && (
        <nav
          aria-label="Navegação principal"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#070910]/95 px-4 pb-[calc(0.55rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl"
        >
          <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('signal')}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl py-2 text-xs font-extrabold transition ${
                activeTab === 'signal'
                  ? 'bg-[#FFE600] text-[#05060a] shadow-[0_0_20px_rgba(255,230,0,0.3)]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="text-base leading-none">
                {activeSignal ? '🚨' : '🔦'}
              </span>
              <span className="mt-1">Bat-Sinal</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl py-2 text-xs font-extrabold transition ${
                activeTab === 'history'
                  ? 'bg-[#FFE600] text-[#05060a] shadow-[0_0_20px_rgba(255,230,0,0.3)]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="text-base leading-none">📜</span>
              <span className="mt-1">Histórico</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ranking')}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl py-2 text-xs font-extrabold transition ${
                activeTab === 'ranking'
                  ? 'bg-[#FFE600] text-[#05060a] shadow-[0_0_20px_rgba(255,230,0,0.3)]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="text-base leading-none">🏆</span>
              <span className="mt-1">Ranking</span>
            </button>
          </div>
        </nav>
      )}

      {/* Modal de troca rápida de membro */}
      {memberModalOpen && (
        <MemberPicker
          members={members}
          characters={characters}
          selectedMemberId={selectedMemberId}
          onSelectMember={handleSelectMember}
          isModal
          onClose={() => setMemberModalOpen(false)}
        />
      )}

      {/* Modal de criar/editar personagem */}
      {selectedMember && (
        <CharacterModal
          isOpen={characterModalState.isOpen}
          mode={characterModalState.mode}
          memberId={selectedMember.id}
          character={characterModalState.character}
          canDelete={memberCharacters.length > 1}
          onClose={() =>
            setCharacterModalState((prev) => ({ ...prev, isOpen: false }))
          }
          onSaved={(saved) => {
            setCharacters((prev) => {
              const exists = prev.some((c) => c.id === saved.id);
              if (exists) {
                return prev.map((c) => (c.id === saved.id ? saved : c));
              }
              return [...prev, saved];
            });
            setSelectedCharacterId(saved.id);
            setStoredCharacterId(saved.id);
          }}
          onDeleted={(deletedId) => {
            setCharacters((prev) => {
              const nextAll = prev.filter((c) => c.id !== deletedId);
              if (selectedCharacterId === deletedId && selectedMember) {
                const fallback = nextAll.find(
                  (c) => c.member_id === selectedMember.id,
                );
                setSelectedCharacterId(fallback?.id ?? null);
                setStoredCharacterId(fallback?.id ?? null);
              }
              return nextAll;
            });
          }}
        />
      )}
    </div>
  );
}
