'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { HOLD_TO_FIRE_MS } from '@/lib/constants';
import { playHoldComplete, startHoldHum, stopHoldHum } from '@/lib/sounds';

interface HoldToFireButtonProps {
  disabled?: boolean;
  isSubmitting?: boolean;
  cooldownSeconds?: number;
  soundEnabled?: boolean;
  reasonEmoji: string;
  reasonLabel: string;
  onTrigger: () => Promise<void> | void;
  onHoldStateChange?: (holding: boolean) => void;
  onHoldProgressChange?: (progress: number) => void;
}

const SVG_SIZE = 208;
const STROKE_WIDTH = 8;
const RADIUS = (SVG_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function formatCooldownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function HoldToFireButton({
  disabled = false,
  isSubmitting = false,
  cooldownSeconds = 0,
  soundEnabled = true,
  reasonEmoji,
  reasonLabel,
  onTrigger,
  onHoldStateChange,
  onHoldProgressChange,
}: HoldToFireButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const triggeredRef = useRef(false);
  const holdingRef = useRef(false);

  const isLocked = disabled || isSubmitting || cooldownSeconds > 0;
  const isLockedRef = useRef(isLocked);

  const stopHold = useCallback(
    (resetProgress = true) => {
      stopHoldHum();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (holdingRef.current) {
        holdingRef.current = false;
        setHolding(false);
        onHoldStateChange?.(false);
      }
      if (resetProgress) {
        setProgress(0);
        onHoldProgressChange?.(0);
      }
    },
    [onHoldProgressChange, onHoldStateChange],
  );

  useEffect(() => {
    isLockedRef.current = isLocked;
    if (isLocked && holdingRef.current) {
      stopHoldHum();
      holdingRef.current = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      onHoldStateChange?.(false);
      onHoldProgressChange?.(0);
    }
  }, [isLocked, onHoldProgressChange, onHoldStateChange]);

  useEffect(() => {
    return () => {
      stopHoldHum();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const startHold = useCallback(() => {
    if (isLockedRef.current || holdingRef.current) {
      return;
    }
    triggeredRef.current = false;
    holdingRef.current = true;
    startTimeRef.current = performance.now();
    setHolding(true);
    setProgress(0);
    onHoldStateChange?.(true);
    onHoldProgressChange?.(0);

    if (soundEnabled) {
      startHoldHum(HOLD_TO_FIRE_MS);
    }

    const frame = () => {
      if (!holdingRef.current || triggeredRef.current || isLockedRef.current) {
        return;
      }

      const elapsed = performance.now() - startTimeRef.current;
      const nextProgress = Math.min(1, elapsed / HOLD_TO_FIRE_MS);
      setProgress(nextProgress);
      onHoldProgressChange?.(nextProgress);

      if (nextProgress >= 1) {
        triggeredRef.current = true;
        stopHold(false);
        if (soundEnabled) {
          playHoldComplete();
        }
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate([40, 30, 90]);
          } catch {
            // Ignorar se bloqueado
          }
        }
        void Promise.resolve(onTrigger()).finally(() => {
          setProgress(0);
          onHoldProgressChange?.(0);
          triggeredRef.current = false;
        });
        return;
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [
    onHoldProgressChange,
    onHoldStateChange,
    onTrigger,
    soundEnabled,
    stopHold,
  ]);

  const effectiveHolding = holding && !isLocked;
  const effectiveProgress = isLocked ? 0 : progress;
  const dashOffset = CIRCUMFERENCE * (1 - effectiveProgress);
  const secondsLeft = Math.max(
    0,
    Math.ceil(((1 - effectiveProgress) * HOLD_TO_FIRE_MS) / 1000),
  );

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-[208px] w-[208px] items-center justify-center">
        {/* Halo pulsante enquanto segura */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-3 rounded-full transition-all duration-300 ${
            effectiveHolding
              ? 'scale-105 bg-[#FFE600]/25 blur-xl opacity-100'
              : isLocked
                ? 'opacity-0'
                : 'bg-[#FFE600]/10 blur-lg opacity-65'
          }`}
        />

        {/* Anel SVG de progresso 2s */}
        <svg
          width={SVG_SIZE}
          height={SVG_SIZE}
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="pointer-events-none absolute inset-0 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={SVG_SIZE / 2}
            cy={SVG_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth={STROKE_WIDTH}
          />
          <circle
            cx={SVG_SIZE / 2}
            cy={SVG_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="#FFE600"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            style={{
              filter:
                effectiveProgress > 0
                  ? 'drop-shadow(0 0 10px rgba(255, 230, 0, 0.85))'
                  : undefined,
            }}
          />
        </svg>

        <button
          type="button"
          disabled={isLocked}
          aria-label={
            cooldownSeconds > 0
              ? `Aguarde ${cooldownSeconds} segundos para acender novamente`
              : `Segure por 2 segundos para acender o Bat-Sinal: ${reasonLabel}`
          }
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            startHold();
          }}
          onPointerUp={() => stopHold(true)}
          onPointerLeave={() => stopHold(true)}
          onPointerCancel={() => stopHold(true)}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              stopHold(true);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-none select-none relative flex h-[172px] w-[172px] flex-col items-center justify-center rounded-full border-2 transition-transform duration-150 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE600]/45 ${
            isLocked
              ? 'cursor-not-allowed border-white/10 bg-[#0d101b] text-slate-500'
              : effectiveHolding
                ? 'scale-[0.96] border-[#FFE600] bg-gradient-to-b from-[#FFE600] to-[#d9b800] text-[#05060a] shadow-[0_0_50px_rgba(255,230,0,0.6)]'
                : 'cursor-pointer border-[#FFE600]/65 bg-gradient-to-b from-[#171b2d] to-[#0a0c15] text-white shadow-[0_0_32px_rgba(255,230,0,0.18)] hover:border-[#FFE600] hover:shadow-[0_0_40px_rgba(255,230,0,0.3)]'
          }`}
        >
          {isSubmitting ? (
            <>
              <span className="mb-2 h-7 w-7 animate-spin rounded-full border-3 border-[#FFE600] border-t-transparent" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFE600]">
                Acendendo...
              </span>
            </>
          ) : cooldownSeconds > 0 ? (
            <>
              <span className="text-2xl">⏳</span>
              <span className="mt-1 font-mono text-2xl font-black tabular-nums text-amber-300">
                {formatCooldownSeconds(cooldownSeconds)}
              </span>
              <span className="mt-1 px-4 text-center text-[11px] font-semibold text-slate-400">
                Cooldown do sinal
              </span>
            </>
          ) : effectiveHolding ? (
            <>
              <span className="text-3xl">{reasonEmoji}</span>
              <span className="mt-1 text-base font-black uppercase tracking-tight">
                Segurando...
              </span>
              <span className="mt-0.5 text-xs font-bold tabular-nums opacity-85">
                {secondsLeft}s
              </span>
            </>
          ) : (
            <>
              <span className="text-3xl">{reasonEmoji}</span>
              <span className="mt-1.5 text-sm font-black uppercase tracking-wide text-[#FFE600]">
                Segure 2s
              </span>
              <span className="mt-0.5 px-4 text-center text-[11px] font-semibold text-slate-300">
                Acender Bat-Sinal
              </span>
            </>
          )}
        </button>
      </div>

      <p className="mt-3 text-center text-xs text-slate-400">
        {cooldownSeconds > 0
          ? 'Aguarde o intervalo de 2 minutos após seu último chamado.'
          : 'Mantenha pressionado por 2 segundos para evitar disparos acidentais.'}
      </p>
    </div>
  );
}
