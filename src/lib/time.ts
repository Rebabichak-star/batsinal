import { SIGNAL_COOLDOWN_SECONDS } from './constants';
import type { Signal, SignalLifecycleStatus } from './types';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function isSignalActive(
  signal: Pick<Signal, 'ended_at' | 'expires_at'>,
  nowMs = Date.now(),
): boolean {
  if (signal.ended_at !== null) {
    return false;
  }

  const expiresMs = Date.parse(signal.expires_at);
  return Number.isFinite(expiresMs) && expiresMs > nowMs;
}

export function getSignalLifecycleStatus(
  signal: Pick<Signal, 'ended_at' | 'expires_at'>,
  nowMs = Date.now(),
): SignalLifecycleStatus {
  if (signal.ended_at !== null) {
    return 'ended';
  }

  return isSignalActive(signal, nowMs) ? 'active' : 'expired';
}

export function getCooldownRemainingSeconds(
  latestSignalCreatedAt: string | Date | null | undefined,
  cooldownSeconds = SIGNAL_COOLDOWN_SECONDS,
  nowMs = Date.now(),
): number {
  if (!latestSignalCreatedAt) {
    return 0;
  }

  const createdMs =
    latestSignalCreatedAt instanceof Date
      ? latestSignalCreatedAt.getTime()
      : Date.parse(latestSignalCreatedAt);

  if (!Number.isFinite(createdMs)) {
    return 0;
  }

  const elapsedSeconds = Math.max(0, (nowMs - createdMs) / 1000);
  if (elapsedSeconds >= cooldownSeconds) {
    return 0;
  }

  return Math.max(1, Math.ceil(cooldownSeconds - elapsedSeconds));
}

export function formatElapsedTime(fromIso: string, nowMs = Date.now()): string {
  const fromMs = Date.parse(fromIso);
  if (!Number.isFinite(fromMs)) {
    return '—';
  }

  const diffSeconds = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  if (diffSeconds < 10) {
    return 'agora mesmo';
  }
  if (diffSeconds < 60) {
    return `há ${diffSeconds}s`;
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `há ${diffMinutes} min`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  const remainingMinutes = diffMinutes % 60;
  if (diffHours < 24) {
    return remainingMinutes > 0
      ? `há ${diffHours}h ${remainingMinutes}min`
      : `há ${diffHours}h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? 'há 1 dia' : `há ${diffDays} dias`;
}

export function formatCountdown(
  targetIsoOrMs: string | number,
  nowMs = Date.now(),
): string {
  const targetMs =
    typeof targetIsoOrMs === 'number'
      ? targetIsoOrMs
      : Date.parse(targetIsoOrMs);

  if (!Number.isFinite(targetMs)) {
    return '00:00';
  }

  const remainingSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }

  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatResponseDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '—';
  }

  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (totalMinutes < 60) {
    return seconds > 0 ? `${totalMinutes}min ${seconds}s` : `${totalMinutes}min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
}

export function formatSignalDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    return '—';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(ms));
}
