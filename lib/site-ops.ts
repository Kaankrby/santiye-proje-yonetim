import { APP_NAME, getPortalUrl } from './app-config.ts';

export type DailyManpowerEntry = {
  date: string;
  weather: string;
  hseScore: number; // 0..100
  trades: {
    kabaInce: number;
    seramikSap: number;
    mekanikHvac: number;
    elektrik: number;
    sogukOda: number;
    isgYonetim: number;
  };
  note: string;
};

export type WebhookNotificationConfig = {
  enabled: boolean;
  webhookUrl: string;
  notifyOnConflict: boolean;
  notifyOnQuorumComplete: boolean;
};

const MANPOWER_KEY = 'santiye_daily_manpower_v1';
const WEBHOOK_KEY = 'santiye_webhook_notifications_v1';

export const DEFAULT_MANPOWER_LOG: readonly DailyManpowerEntry[] = [
  {
    date: '2026-09-14',
    weather: '21°C · Açık',
    hseScore: 88,
    trades: {
      kabaInce: 8,
      seramikSap: 6,
      mekanikHvac: 6,
      elektrik: 4,
      sogukOda: 2,
      isgYonetim: 3,
    },
    note: 'Zemin kat su yalıtımı sızdırmazlık testi ve 1. kat kanal montajı sürüyor.',
  },
  {
    date: '2026-09-13',
    weather: '20°C · Parçalı Bulutlu',
    hseScore: 86,
    trades: {
      kabaInce: 7,
      seramikSap: 5,
      mekanikHvac: 6,
      elektrik: 5,
      sogukOda: 2,
      isgYonetim: 3,
    },
    note: 'Bodrum teknik oda kablo tavaları ve ana şaft askıları kontrol edildi.',
  },
  {
    date: '2026-09-12',
    weather: '19°C · Açık',
    hseScore: 84,
    trades: {
      kabaInce: 8,
      seramikSap: 4,
      mekanikHvac: 5,
      elektrik: 4,
      sogukOda: 2,
      isgYonetim: 2,
    },
    note: 'Haftalık İSG saha turu yapıldı, korkuluk ve pano kapakları kontrol edildi.',
  },
  {
    date: '2026-09-11',
    weather: '22°C · Açık',
    hseScore: 85,
    trades: {
      kabaInce: 6,
      seramikSap: 4,
      mekanikHvac: 5,
      elektrik: 4,
      sogukOda: 2,
      isgYonetim: 2,
    },
    note: 'Zemin kat tesisat basınç testleri tamamlandı.',
  },
];

export function totalHeadcount(entry: DailyManpowerEntry): number {
  const t = entry.trades;
  return (
    t.kabaInce +
    t.seramikSap +
    t.mekanikHvac +
    t.elektrik +
    t.sogukOda +
    t.isgYonetim
  );
}

export function loadManpowerLog(): DailyManpowerEntry[] {
  if (typeof window === 'undefined') {
    return DEFAULT_MANPOWER_LOG.map((e) => ({ ...e, trades: { ...e.trades } }));
  }
  try {
    const raw = window.localStorage.getItem(MANPOWER_KEY);
    if (!raw) {
      return DEFAULT_MANPOWER_LOG.map((e) => ({
        ...e,
        trades: { ...e.trades },
      }));
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length
      ? (parsed as DailyManpowerEntry[])
      : DEFAULT_MANPOWER_LOG.map((e) => ({ ...e, trades: { ...e.trades } }));
  } catch {
    return DEFAULT_MANPOWER_LOG.map((e) => ({ ...e, trades: { ...e.trades } }));
  }
}

export function saveManpowerLog(entries: DailyManpowerEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MANPOWER_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

export function loadWebhookConfig(): WebhookNotificationConfig {
  if (typeof window === 'undefined') {
    return {
      enabled: false,
      webhookUrl: '',
      notifyOnConflict: true,
      notifyOnQuorumComplete: true,
    };
  }
  try {
    const raw = window.localStorage.getItem(WEBHOOK_KEY);
    if (!raw) {
      return {
        enabled: false,
        webhookUrl: '',
        notifyOnConflict: true,
        notifyOnQuorumComplete: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<WebhookNotificationConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      webhookUrl:
        typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl : '',
      notifyOnConflict: parsed.notifyOnConflict ?? true,
      notifyOnQuorumComplete: parsed.notifyOnQuorumComplete ?? true,
    };
  } catch {
    return {
      enabled: false,
      webhookUrl: '',
      notifyOnConflict: true,
      notifyOnQuorumComplete: true,
    };
  }
}

export function saveWebhookConfig(config: WebhookNotificationConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEBHOOK_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export async function dispatchSiteWebhookNotification(
  config: WebhookNotificationConfig,
  payload: {
    event: 'room_conflict' | 'room_quorum_complete' | 'test';
    title: string;
    message: string;
    entityCode: string;
  },
): Promise<{ sent: boolean; error?: string }> {
  if (!config.enabled || !config.webhookUrl.trim()) {
    return { sent: false };
  }
  const portalUrl = getPortalUrl();
  try {
    const response = await fetch(config.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: [
          `🏗️ [${APP_NAME}] ${payload.title}`,
          payload.message,
          `Kod: ${payload.entityCode}`,
          ...(portalUrl ? [portalUrl] : []),
        ].join('\n'),
        ...payload,
        timestamp: new Date().toISOString(),
      }),
    });
    if (!response.ok) {
      return { sent: false, error: `HTTP ${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Webhook erişilemedi.',
    };
  }
}
