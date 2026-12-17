import { APP_SHORT_NAME } from './app-config.ts';

export type ChatNotificationPrefs = {
  browserAlertsEnabled: boolean;
  soundEnabled: boolean;
  webPushActive: boolean;
};

export type PushSubscriptionPayload = {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel: string;
  userAgent: string;
};

const PREFS_STORAGE_KEY = 'santiye_chat_notif_prefs_v1';

export const DEFAULT_CHAT_NOTIFICATION_PREFS: ChatNotificationPrefs = {
  browserAlertsEnabled: false,
  soundEnabled: true,
  webPushActive: false,
};

export function loadChatNotificationPrefs(): ChatNotificationPrefs {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CHAT_NOTIFICATION_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CHAT_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw) as Partial<ChatNotificationPrefs>;
    return {
      browserAlertsEnabled: Boolean(parsed.browserAlertsEnabled),
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      webPushActive: Boolean(parsed.webPushActive),
    };
  } catch {
    return { ...DEFAULT_CHAT_NOTIFICATION_PREFS };
  }
}

export function saveChatNotificationPrefs(prefs: ChatNotificationPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosSafariWithoutPwa(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return !standalone;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Tarayıcı';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone (PWA)';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android Telefon';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac Tarayıcı';
  if (/Windows/i.test(ua)) return 'Windows Tarayıcı';
  return 'Web Tarayıcı';
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const clean = base64String.trim();
  const padding = '='.repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData =
    typeof atob === 'function'
      ? atob(base64)
      : Buffer.from(base64, 'base64').toString('binary');
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Plays a gentle two-tone chime via Web Audio API (zero external audio file needed).
 */
export function playChatNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 740, start: 0, dur: 0.11 },
      { freq: 987.77, start: 0.12, dur: 0.16 },
    ];
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, now + tone.start);
      gain.gain.setValueAtTime(0.001, now + tone.start);
      gain.gain.exponentialRampToValueAtTime(0.08, now + tone.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + tone.start + tone.dur,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + tone.start);
      osc.stop(now + tone.start + tone.dur + 0.02);
    }
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 450);
  } catch {
    // Autoplay policies may block audio until user interacts; silently ignore.
  }
}

/**
 * Updates browser tab title prefix "(N)" and OS-level PWA App Badge when supported.
 */
export function updateAppUnreadBadge(
  unreadCount: number,
  baseTitle: string,
): void {
  if (typeof document !== 'undefined') {
    const cleanBase = baseTitle.replace(/^\(\d+\)\s*/, '');
    document.title =
      unreadCount > 0 ? `(${unreadCount}) ${cleanBase}` : cleanBase;
  }
  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (unreadCount > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(unreadCount).catch(() => undefined);
    } else if (unreadCount <= 0 && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => undefined);
    }
  }
}

export async function showBrowserChatNotification(input: {
  title: string;
  body: string;
  channelSlug: string;
  channelId: string;
  onFallbackClick?: () => void;
}): Promise<void> {
  if (getNotificationPermissionState() !== 'granted') return;
  const tag = `santiye-chat-${input.channelSlug || 'general'}`;
  const url = `./?view=chat${input.channelSlug ? `&channel=${encodeURIComponent(input.channelSlug)}` : ''}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(input.title || APP_SHORT_NAME, {
          body: input.body,
          icon: './favicon.svg',
          badge: './favicon.svg',
          tag,
          data: {
            url,
            channelSlug: input.channelSlug,
            channelId: input.channelId,
          },
        });
        return;
      }
    }
  } catch {
    // Fall back to direct Window Notification
  }

  try {
    const notif = new Notification(input.title || APP_SHORT_NAME, {
      body: input.body,
      icon: './favicon.svg',
      tag,
    });
    notif.onclick = () => {
      window.focus();
      input.onFallbackClick?.();
      notif.close();
    };
  } catch {
    // ignore
  }
}

export async function requestChatNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function subscribeBrowserToWebPush(
  vapidPublicKey: string,
): Promise<PushSubscriptionPayload> {
  if (!isWebPushSupported()) {
    throw new Error('Bu tarayıcı Web Push bildirimlerini desteklemiyor.');
  }
  const cleanKey = vapidPublicKey.trim();
  if (!cleanKey) {
    throw new Error('VAPID Public Key henüz yapılandırılmamış.');
  }
  const permission = await requestChatNotificationPermission();
  if (permission !== 'granted') {
    throw new Error(
      'Bildirim izni verilmedi. Tarayıcı veya telefon ayarlarından izin vermeniz gerekir.',
    );
  }

  const registration = await navigator.serviceWorker.ready;
  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cleanKey),
    });
  }

  const p256dh = arrayBufferToBase64Url(sub.getKey('p256dh'));
  const auth = arrayBufferToBase64Url(sub.getKey('auth'));
  if (!sub.endpoint || !p256dh || !auth) {
    throw new Error('Tarayıcı push abonelik anahtarları oluşturulamadı.');
  }

  return {
    endpoint: sub.endpoint,
    p256dh,
    auth,
    deviceLabel: detectDeviceLabel(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 220) : '',
  };
}

export async function unsubscribeBrowserFromWebPush(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return null;
  const sub = await registration.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}

export async function getActiveBrowserPushEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return null;
    const sub = await registration.pushManager.getSubscription();
    return sub?.endpoint ?? null;
  } catch {
    return null;
  }
}
