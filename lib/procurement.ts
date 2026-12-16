export const PROCUREMENT_STAGES = [
  { id: 'tender', label: 'Keşif / İhale', shortLabel: 'İhale' },
  { id: 'ordered', label: 'Sipariş Onayı', shortLabel: 'Sipariş' },
  { id: 'manufacturing', label: 'Fabrika İmalatı', shortLabel: 'İmalat' },
  { id: 'delivered', label: 'Sahaya Teslim', shortLabel: 'Teslim' },
  { id: 'installed', label: 'Montaj Tamam', shortLabel: 'Montaj' },
] as const;

export type ProcurementStageId = (typeof PROCUREMENT_STAGES)[number]['id'];

export type ProcurementRisk = 'Kritik' | 'Yüksek' | 'Normal';

export type ProcurementPackage = {
  code: string;
  title: string;
  discipline: string;
  supplier: string;
  stage: ProcurementStageId;
  risk: ProcurementRisk;
  leadTimeWeeks: number;
  orderDate: string | null;
  targetDelivery: string;
  targetInstallEnd: string;
  budgetNote: string;
  fieldNote: string;
  linkedTaskCodes: string[];
};

const STORAGE_KEY = 'santiye_procurement_packages_v1';

export const DEFAULT_PROCUREMENT_PACKAGES: readonly ProcurementPackage[] = [
  {
    code: 'TED-001',
    title: 'Dikey Ulaşım (Yük & Personel Asansörü) İmalat ve Montaj Paketi',
    discipline: 'Dikey Ulaşım / Mekanik',
    supplier: 'Teklif Değerlendirme',
    stage: 'tender',
    risk: 'Kritik',
    leadTimeWeeks: 12,
    orderDate: null,
    targetDelivery: '2026-11-20',
    targetInstallEnd: '2026-12-12',
    budgetNote: 'Kuyu rölevesi onaylandı; sözleşme aşamasında',
    fieldNote:
      'Uzun terminli kritik kalem; kuyu ölçü teyidi sonrası sipariş kilitlenmeli.',
    linkedTaskCodes: ['PRJ-003'],
  },
  {
    code: 'TED-002',
    title: 'Mekanik HVAC, Havalandırma Santrali & FCU Ekipman Paketi',
    discipline: 'Mekanik & HVAC',
    supplier: 'HVAC Yüklenicisi',
    stage: 'ordered',
    risk: 'Kritik',
    leadTimeWeeks: 8,
    orderDate: '2026-09-15',
    targetDelivery: '2026-11-05',
    targetInstallEnd: '2026-11-30',
    budgetNote: 'Cihaz kapasite listesi onaylı',
    fieldNote:
      'Taze hava ve egzost kanalları için askı/şaft geçişleri sahada hazırlanıyor.',
    linkedTaskCodes: ['PRJ-002', 'PRJ-003'],
  },
  {
    code: 'TED-003',
    title: 'Yangın (EI 60/90) ve İç Mekan Kapı Paketi',
    discipline: 'İnce İşler / Mimari',
    supplier: 'Seçim & Ölçü Teyidi',
    stage: 'tender',
    risk: 'Yüksek',
    leadTimeWeeks: 6,
    orderDate: null,
    targetDelivery: '2026-11-10',
    targetInstallEnd: '2026-12-01',
    budgetNote: 'Kapı açılım listesi Rev.01 ile uyumlu',
    fieldNote:
      'Seramik ve şap kotları netleşen mahallerden kasa rölevesi alınacak.',
    linkedTaskCodes: ['PRJ-004'],
  },
  {
    code: 'TED-004',
    title: 'Ofis Katı Akustik Cam Bölme & Yükseltilmiş Döşeme Sistemi',
    discipline: 'İdari Ofis / İnce',
    supplier: 'İnce İşler Tedarikçisi',
    stage: 'manufacturing',
    risk: 'Normal',
    leadTimeWeeks: 5,
    orderDate: '2026-09-25',
    targetDelivery: '2026-11-15',
    targetInstallEnd: '2026-12-04',
    budgetNote: 'Floor-Box koordinasyonu tamamlandı',
    fieldNote: 'Ofis duvar imalatları bittikten sonra montaja geçilecek.',
    linkedTaskCodes: ['PRJ-005'],
  },
  {
    code: 'TED-005',
    title: 'Ana Dağıtım Panosu, Kompanzasyon ve Jeneratör Paketi',
    discipline: 'Elektrik',
    supplier: 'Elektrik Pano Üreticisi',
    stage: 'delivered',
    risk: 'Yüksek',
    leadTimeWeeks: 6,
    orderDate: '2026-09-05',
    targetDelivery: '2026-10-20',
    targetInstallEnd: '2026-11-18',
    budgetNote: 'Fabrika testleri tamamlandı',
    fieldNote:
      'Teknik oda kaidesi ve kablo kanalları tamamlanınca montaj yapılacak.',
    linkedTaskCodes: ['PRJ-003'],
  },
];

export function loadProcurementPackages(options?: {
  useDefaults?: boolean;
}): ProcurementPackage[] {
  const useDefaults = options?.useDefaults ?? true;
  const fallback = () =>
    useDefaults
      ? DEFAULT_PROCUREMENT_PACKAGES.map((item) => ({
          ...item,
          linkedTaskCodes: [...item.linkedTaskCodes],
        }))
      : [];
  if (typeof window === 'undefined') {
    return fallback();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return fallback();
    }
    return parsed as ProcurementPackage[];
  } catch {
    return fallback();
  }
}

export function saveProcurementPackages(items: ProcurementPackage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function procurementProgressPercent(stage: ProcurementStageId): number {
  const idx = PROCUREMENT_STAGES.findIndex((s) => s.id === stage);
  if (idx < 0) return 0;
  return Math.round(((idx + 1) / PROCUREMENT_STAGES.length) * 100);
}
