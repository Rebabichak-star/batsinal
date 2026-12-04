import type { PlatformInfo } from './types';

export function supportsWebPush(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isBrowserStandalone(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;

  const navStandalone =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

  return mediaStandalone || navStandalone;
}

export function detectPlatform(
  userAgent?: string,
  isStandaloneOverride?: boolean,
): PlatformInfo {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');

  const isIOSUA = /iphone|ipad|ipod/i.test(ua);
  const isIPadDesktopMode =
    typeof navigator !== 'undefined' &&
    /macintosh/i.test(ua) &&
    navigator.maxTouchPoints > 1;
  const isIOS = isIOSUA || isIPadDesktopMode;
  const isAndroid = /android/i.test(ua);
  const isSafari =
    /safari/i.test(ua) && !/chrome|crios|fxios|edg|opr|android/i.test(ua);
  const isStandalone = isStandaloneOverride ?? isBrowserStandalone();
  const supportsPush = supportsWebPush();
  const needsInstallForPush = isIOS && !isStandalone;

  return {
    isIOS,
    isAndroid,
    isSafari,
    isStandalone,
    supportsPush,
    needsInstallForPush,
  };
}

export function urlBase64ToUint8Array(
  base64String: string,
): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  let rawBytes: Uint8Array;

  if (typeof atob === 'function') {
    const rawData = atob(base64);
    rawBytes = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i += 1) {
      rawBytes[i] = rawData.charCodeAt(i);
    }
  } else {
    const buffer = Buffer.from(base64, 'base64');
    rawBytes = new Uint8Array(buffer);
  }

  const outputBuffer = new ArrayBuffer(rawBytes.length);
  const outputArray = new Uint8Array(outputBuffer);
  outputArray.set(rawBytes);

  return outputArray;
}
