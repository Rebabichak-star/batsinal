import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  detectPlatform,
  isBrowserStandalone,
  supportsWebPush,
  urlBase64ToUint8Array,
} from '@/lib/platform';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IOS_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1';
const IOS_FIREFOX_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/126.0 Mobile/15E148 Safari/605.1.15';
const IPAD_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('supportsWebPush', () => {
  it('returns false when window or navigator globals are missing', () => {
    expect(supportsWebPush()).toBe(false);
  });

  it('returns false when required push APIs are missing and true when all exist', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', {});
    expect(supportsWebPush()).toBe(false);

    vi.stubGlobal('window', { PushManager: {}, Notification: {} });
    vi.stubGlobal('navigator', { serviceWorker: {} });
    expect(supportsWebPush()).toBe(true);
  });
});

describe('isBrowserStandalone', () => {
  it('returns false without window global', () => {
    expect(isBrowserStandalone()).toBe(false);
  });

  it('detects standalone via matchMedia display-mode', () => {
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({
        matches: query === '(display-mode: standalone)',
      }),
    });
    vi.stubGlobal('navigator', {});

    expect(isBrowserStandalone()).toBe(true);
  });

  it('detects standalone via iOS navigator.standalone', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal('navigator', { standalone: true });

    expect(isBrowserStandalone()).toBe(true);
  });

  it('returns false when neither matchMedia nor navigator.standalone indicates standalone', () => {
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal('navigator', { standalone: false });

    expect(isBrowserStandalone()).toBe(false);
  });
});

describe('detectPlatform', () => {
  it('detects iOS Safari non-standalone as needing PWA install for push', () => {
    const info = detectPlatform(IOS_SAFARI_UA, false);
    expect(info).toEqual({
      isIOS: true,
      isAndroid: false,
      isSafari: true,
      isStandalone: false,
      supportsPush: false,
      needsInstallForPush: true,
    });
  });

  it('detects iOS Chrome (CriOS) and Firefox (FxiOS) with isSafari: false', () => {
    const chromeInfo = detectPlatform(IOS_CHROME_UA, false);
    expect(chromeInfo).toEqual({
      isIOS: true,
      isAndroid: false,
      isSafari: false,
      isStandalone: false,
      supportsPush: false,
      needsInstallForPush: true,
    });

    const firefoxInfo = detectPlatform(IOS_FIREFOX_UA, false);
    expect(firefoxInfo).toEqual({
      isIOS: true,
      isAndroid: false,
      isSafari: false,
      isStandalone: false,
      supportsPush: false,
      needsInstallForPush: true,
    });
  });

  it('detects iOS Safari standalone as not needing install for push', () => {
    vi.stubGlobal('window', {
      PushManager: {},
      Notification: {},
      matchMedia: () => ({ matches: true }),
    });
    vi.stubGlobal('navigator', {
      userAgent: IOS_SAFARI_UA,
      serviceWorker: {},
      standalone: true,
      maxTouchPoints: 5,
    });

    const info = detectPlatform();
    expect(info).toEqual({
      isIOS: true,
      isAndroid: false,
      isSafari: true,
      isStandalone: true,
      supportsPush: true,
      needsInstallForPush: false,
    });
  });

  it('detects iPadOS desktop mode (Macintosh UA + maxTouchPoints > 1) as iOS', () => {
    vi.stubGlobal('navigator', {
      userAgent: IPAD_DESKTOP_UA,
      maxTouchPoints: 5,
    });

    const info = detectPlatform(undefined, false);
    expect(info.isIOS).toBe(true);
    expect(info.isSafari).toBe(true);
    expect(info.needsInstallForPush).toBe(true);
  });

  it('does not treat desktop macOS (maxTouchPoints === 0) as iOS', () => {
    vi.stubGlobal('navigator', {
      userAgent: IPAD_DESKTOP_UA,
      maxTouchPoints: 0,
    });

    const info = detectPlatform(undefined, false);
    expect(info.isIOS).toBe(false);
    expect(info.isSafari).toBe(true);
    expect(info.needsInstallForPush).toBe(false);
  });

  it('detects Android Chrome accurately', () => {
    const info = detectPlatform(ANDROID_CHROME_UA, false);
    expect(info).toEqual({
      isIOS: false,
      isAndroid: true,
      isSafari: false,
      isStandalone: false,
      supportsPush: false,
      needsInstallForPush: false,
    });
  });

  it('detects Desktop Chrome accurately', () => {
    vi.stubGlobal('window', {
      PushManager: {},
      Notification: {},
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal('navigator', {
      userAgent: DESKTOP_CHROME_UA,
      serviceWorker: {},
      maxTouchPoints: 0,
    });

    const info = detectPlatform();
    expect(info).toEqual({
      isIOS: false,
      isAndroid: false,
      isSafari: false,
      isStandalone: false,
      supportsPush: true,
      needsInstallForPush: false,
    });
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodes URL-safe base64 VAPID keys accurately (both with atob and Buffer fallback)', () => {
    // 65-byte uncompressed P-256 point starting with 0x04 and containing '-' and '_' in base64url
    const sourceBytes = new Uint8Array(65);
    sourceBytes[0] = 0x04;
    for (let i = 1; i < sourceBytes.length; i += 1) {
      sourceBytes[i] = (i * 17 + 251) & 0xff;
    }

    const base64Url = Buffer.from(sourceBytes)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');

    expect(base64Url).toMatch(/[-_]/);

    // Node 20+ has global atob; test that path
    const decodedWithAtob = urlBase64ToUint8Array(base64Url);
    expect(decodedWithAtob).toBeInstanceOf(Uint8Array);
    expect(decodedWithAtob.buffer).toBeInstanceOf(ArrayBuffer);
    expect(Array.from(decodedWithAtob)).toEqual(Array.from(sourceBytes));

    // Also verify Buffer fallback when atob is absent
    vi.stubGlobal('atob', undefined);
    const decodedWithBuffer = urlBase64ToUint8Array(base64Url);
    expect(Array.from(decodedWithBuffer)).toEqual(Array.from(sourceBytes));
  });
});
