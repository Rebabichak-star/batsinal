'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchState } from '@/lib/api-client';
import { getBrowserSupabaseClient } from '@/lib/supabase/browser';
import type {
  Character,
  Member,
  Signal,
  SignalResponse,
  SignalWithResponses,
} from '@/lib/types';

const RESYNC_INTERVAL_MS = 30_000;

interface UseLiveDataOptions {
  configured: boolean;
  initialMembers: Member[];
  initialCharacters: Character[];
  initialLatestSignal: SignalWithResponses | null;
  initialRecentSignals: Signal[];
  selectedMemberId: string | null;
  onSignalDetected?: (signal: Signal) => void;
  onResponseDetected?: (response: SignalResponse) => void;
  onClockSync?: (nowMs: number) => void;
  onDataUpdated?: () => void;
}

export function useLiveData({
  configured,
  initialMembers,
  initialCharacters,
  initialLatestSignal,
  initialRecentSignals,
  selectedMemberId,
  onSignalDetected,
  onResponseDetected,
  onClockSync,
  onDataUpdated,
}: UseLiveDataOptions) {
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [characters, setCharacters] = useState<Character[]>(initialCharacters);
  const [latestSignal, setLatestSignal] = useState<SignalWithResponses | null>(
    initialLatestSignal,
  );
  const [recentSignals, setRecentSignals] =
    useState<Signal[]>(initialRecentSignals);

  const selectedMemberIdRef = useRef<string | null>(selectedMemberId);
  const latestSignalIdRef = useRef<string | null>(
    initialLatestSignal?.id ?? null,
  );
  const onSignalDetectedRef = useRef(onSignalDetected);
  const onResponseDetectedRef = useRef(onResponseDetected);
  const onClockSyncRef = useRef(onClockSync);
  const onDataUpdatedRef = useRef(onDataUpdated);
  const inFlightResyncRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    selectedMemberIdRef.current = selectedMemberId;
    latestSignalIdRef.current = latestSignal?.id ?? null;
    onSignalDetectedRef.current = onSignalDetected;
    onResponseDetectedRef.current = onResponseDetected;
    onClockSyncRef.current = onClockSync;
    onDataUpdatedRef.current = onDataUpdated;
  }, [
    selectedMemberId,
    latestSignal,
    onSignalDetected,
    onResponseDetected,
    onClockSync,
    onDataUpdated,
  ]);

  const resync = useCallback(async () => {
    if (!configured) {
      return;
    }

    if (inFlightResyncRef.current) {
      return inFlightResyncRef.current;
    }

    const promise = (async () => {
      try {
        const state = await fetchState(selectedMemberIdRef.current);
        setMembers(state.members);
        setCharacters(state.characters);
        setRecentSignals(state.recentSignals);

        const nextLatest = state.activeSignal ?? state.recentSignals[0] ?? null;
        setLatestSignal(nextLatest);
        latestSignalIdRef.current = nextLatest?.id ?? null;

        onClockSyncRef.current?.(Date.now());
        onDataUpdatedRef.current?.();

        if (state.activeSignal) {
          onSignalDetectedRef.current?.(state.activeSignal);
        }
      } catch {
        // Falhas transitórias de rede não devem quebrar a UI; próximo ciclo/evento ressincroniza
      } finally {
        inFlightResyncRef.current = null;
      }
    })();

    inFlightResyncRef.current = promise;
    return promise;
  }, [configured]);

  // Assinatura em tempo real do Supabase + ressincronização automática em INSERT ou reconexão
  useEffect(() => {
    if (!configured) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel('bat-sinal-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'signals' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Signal;
            setRecentSignals((prev) => {
              const filtered = prev.filter((s) => s.id !== incoming.id);
              return [incoming, ...filtered].slice(0, 20);
            });
            setLatestSignal((prev) => {
              if (prev && prev.id === incoming.id) {
                return { ...incoming, responses: prev.responses };
              }
              return { ...incoming, responses: [] };
            });
            latestSignalIdRef.current = incoming.id;
            onClockSyncRef.current?.(Date.now());
            onSignalDetectedRef.current?.(incoming);
            onDataUpdatedRef.current?.();
            // Garante que respostas já existentes ou frames perdidos não fiquem vazios
            void resync();
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Signal;
            setRecentSignals((prev) =>
              prev.map((s) => (s.id === updated.id ? updated : s)),
            );
            setLatestSignal((prev) => {
              if (!prev || prev.id !== updated.id) return prev;
              return { ...updated, responses: prev.responses };
            });
            onClockSyncRef.current?.(Date.now());
            onDataUpdatedRef.current?.();
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'responses' },
        (payload) => {
          if (
            payload.eventType === 'INSERT' ||
            payload.eventType === 'UPDATE'
          ) {
            const incoming = payload.new as SignalResponse;
            if (latestSignalIdRef.current !== incoming.signal_id) {
              // Possível sinal perdido pelo WebSocket: ressincroniza estado completo
              void resync();
            } else {
              setLatestSignal((prev) => {
                if (!prev || prev.id !== incoming.signal_id) return prev;
                const existingIndex = prev.responses.findIndex(
                  (r) =>
                    r.id === incoming.id || r.member_id === incoming.member_id,
                );
                const nextResponses = [...prev.responses];
                if (existingIndex >= 0) {
                  nextResponses[existingIndex] = incoming;
                } else {
                  nextResponses.push(incoming);
                }
                return { ...prev, responses: nextResponses };
              });
            }

            if (payload.eventType === 'INSERT') {
              onResponseDetectedRef.current?.(incoming);
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<SignalResponse>;
            if (oldRow?.id) {
              setLatestSignal((prev) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  responses: prev.responses.filter((r) => r.id !== oldRow.id),
                };
              });
            }
          }
          onDataUpdatedRef.current?.();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'characters' },
        (payload) => {
          if (
            payload.eventType === 'INSERT' ||
            payload.eventType === 'UPDATE'
          ) {
            const incoming = payload.new as Character;
            setCharacters((prev) => {
              const exists = prev.some((c) => c.id === incoming.id);
              const updated = exists
                ? prev.map((c) => (c.id === incoming.id ? incoming : c))
                : [...prev, incoming];
              return updated.sort((a, b) =>
                a.created_at.localeCompare(b.created_at),
              );
            });
          } else if (payload.eventType === 'DELETE') {
            const deleted = payload.old as Partial<Character>;
            if (deleted?.id) {
              setCharacters((prev) => prev.filter((c) => c.id !== deleted.id));
            }
          }
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void resync();
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [configured, resync]);

  // Fallback HTTP: visibilitychange, window focus, pageshow, online e polling de 30s
  useEffect(() => {
    if (!configured) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void resync();
      }
    };

    const handleFocus = () => {
      void resync();
    };

    const handleOnline = () => {
      void resync();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void resync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pageshow', handlePageShow);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void resync();
      }
    }, RESYNC_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pageshow', handlePageShow);
      window.clearInterval(intervalId);
    };
  }, [configured, resync]);

  return {
    members,
    characters,
    setCharacters,
    latestSignal,
    setLatestSignal,
    recentSignals,
    setRecentSignals,
    resync,
  };
}
