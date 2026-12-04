import { LOCAL_STORAGE_KEYS } from './constants';

function safeGetItem(key: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignorar erro de quota / modo privado
  }
}

function safeRemoveItem(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignorar
  }
}

export function getStoredMemberId(): string | null {
  return safeGetItem(LOCAL_STORAGE_KEYS.selectedMemberId);
}

export function setStoredMemberId(memberId: string | null): void {
  if (memberId) {
    safeSetItem(LOCAL_STORAGE_KEYS.selectedMemberId, memberId);
  } else {
    safeRemoveItem(LOCAL_STORAGE_KEYS.selectedMemberId);
  }
}

export function getStoredCharacterId(): string | null {
  return safeGetItem(LOCAL_STORAGE_KEYS.selectedCharacterId);
}

export function setStoredCharacterId(characterId: string | null): void {
  if (characterId) {
    safeSetItem(LOCAL_STORAGE_KEYS.selectedCharacterId, characterId);
  } else {
    safeRemoveItem(LOCAL_STORAGE_KEYS.selectedCharacterId);
  }
}

export function getStoredSoundEnabled(): boolean {
  const raw = safeGetItem(LOCAL_STORAGE_KEYS.soundEnabled);
  if (raw === null) {
    return true;
  }
  return raw !== 'false';
}

export function setStoredSoundEnabled(enabled: boolean): void {
  safeSetItem(LOCAL_STORAGE_KEYS.soundEnabled, enabled ? 'true' : 'false');
}

export function getStoredPwaDismissed(): boolean {
  return safeGetItem(LOCAL_STORAGE_KEYS.pwaDismissed) === 'true';
}

export function setStoredPwaDismissed(dismissed: boolean): void {
  if (dismissed) {
    safeSetItem(LOCAL_STORAGE_KEYS.pwaDismissed, 'true');
  } else {
    safeRemoveItem(LOCAL_STORAGE_KEYS.pwaDismissed);
  }
}

function readPushLinkedMap(): Record<string, string> {
  const raw = safeGetItem(LOCAL_STORAGE_KEYS.pushLinkedMembers);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.length > 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function getStoredPushLinkedMemberId(endpoint: string): string | null {
  if (!endpoint) {
    return null;
  }
  const map = readPushLinkedMap();
  return map[endpoint] ?? null;
}

export function setStoredPushLinkedMemberId(
  endpoint: string,
  memberId: string | null,
): void {
  if (!endpoint) {
    return;
  }
  const map = readPushLinkedMap();
  if (memberId) {
    map[endpoint] = memberId;
  } else {
    delete map[endpoint];
  }
  if (Object.keys(map).length === 0) {
    safeRemoveItem(LOCAL_STORAGE_KEYS.pushLinkedMembers);
  } else {
    safeSetItem(LOCAL_STORAGE_KEYS.pushLinkedMembers, JSON.stringify(map));
  }
}
