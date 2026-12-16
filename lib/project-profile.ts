import {
  DEFAULT_PROJECT_CODE,
  DEFAULT_PROJECT_LOCATION,
  DEFAULT_PROJECT_NAME,
} from './app-config.ts';

export const SUBCONTRACTOR_DISCIPLINES = [
  'Kaba İnşaat',
  'Mekanik & HVAC',
  'Elektrik & Yangın',
  'İnce İşler & Mimari',
  'Soğuk Oda & İzolasyon',
  'Çelik & Cephe',
  'Mutfak & Proses Ekipman',
  'Sıhhi Tesisat & Altyapı',
  'IT & Zayıf Akım',
  'Diğer',
] as const;

export type SubcontractorDiscipline =
  (typeof SUBCONTRACTOR_DISCIPLINES)[number];

export const SUBCONTRACTOR_STATUSES = [
  'Aktif',
  'İhalede',
  'Tamamlandı',
  'Askıda',
] as const;

export type SubcontractorStatus = (typeof SUBCONTRACTOR_STATUSES)[number];

export type ProjectSubcontractor = {
  id: string;
  companyName: string;
  discipline: SubcontractorDiscipline;
  contactName: string;
  phone: string;
  email: string;
  scopeSummary: string;
  status: SubcontractorStatus;
  contractNote?: string;
};

export const COVER_FOCAL_POINTS = ['top', 'center', 'bottom'] as const;

export type CoverFocalPoint = (typeof COVER_FOCAL_POINTS)[number];

export type ProjectProfile = {
  projectCode: string;
  projectName: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  summary: string;
  location: string;
  siteAddress: string;
  mapsUrl: string;
  coverImageUrl: string;
  coverCaption: string;
  coverFocalPoint: CoverFocalPoint;
  clientCompany: string;
  clientRepresentative: string;
  mainContractor: string;
  contractorRepresentative: string;
  architectFirm: string;
  structuralFirm: string;
  mepFirm: string;
  supervisionFirm: string;
  parcelInfo: string;
  permitNumber: string;
  totalAreaSqm: number | null;
  floorCount: string;
  contractStart: string;
  contractEnd: string;
  emergencyPhone: string;
  generalNotes: string;
  subcontractors: ProjectSubcontractor[];
  updatedAt: string;
};

export const DEFAULT_HERO_EYEBROW = 'Proje kontrol merkezi';
export const DEFAULT_HERO_SUBTITLE =
  'Plan, güncel tahmin, tedarik/ihale, saha raporu, belge revizyonu, mahal QA/QC ve Kanban koordinasyonu aynı proje alanında.';

export function resolveHeroCopy(
  profile: Pick<ProjectProfile, 'heroEyebrow' | 'heroTitle' | 'heroSubtitle'>,
  fallback: { projectName: string; hasActivePackage: boolean },
): { eyebrow: string; title: string; subtitle: string; isCustom: boolean } {
  const customEyebrow = profile.heroEyebrow.trim();
  const customTitle = profile.heroTitle.trim();
  const customSubtitle = profile.heroSubtitle.trim();
  return {
    eyebrow: customEyebrow || DEFAULT_HERO_EYEBROW,
    title:
      customTitle ||
      (fallback.hasActivePackage
        ? `${fallback.projectName} iş planı hazır.`
        : 'Şantiye iş planını tek ekrandan yönet.'),
    subtitle: customSubtitle || DEFAULT_HERO_SUBTITLE,
    isCustom: Boolean(customEyebrow || customTitle || customSubtitle),
  };
}

export function isSafeCoverImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^(?:data:image\/(?:png|jpeg|jpg|webp|gif|avif|svg\+xml);base64,|https?:\/\/|\/|\.\/)/i.test(
    trimmed,
  );
}

export const PROJECT_PROFILE_SCHEMA_VERSION = 1;

export type ProjectProfileManifest = {
  schemaVersion: number;
  exportedAt: string;
  profile: ProjectProfile;
};

const STORAGE_KEY_PREFIX = 'santiye_project_profile_v1';

function storageKeyFor(projectCode?: string): string {
  const clean = (projectCode?.trim() || DEFAULT_PROJECT_CODE)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_');
  return `${STORAGE_KEY_PREFIX}_${clean}`;
}

export function createEmptyProjectProfile(
  overrides?: Partial<
    Pick<
      ProjectProfile,
      'projectCode' | 'projectName' | 'location' | 'contractStart' | 'contractEnd'
    >
  >,
): ProjectProfile {
  return {
    projectCode: overrides?.projectCode?.trim() || DEFAULT_PROJECT_CODE,
    projectName: overrides?.projectName?.trim() || DEFAULT_PROJECT_NAME,
    heroEyebrow: '',
    heroTitle: '',
    heroSubtitle: '',
    summary: '',
    location: overrides?.location?.trim() || DEFAULT_PROJECT_LOCATION,
    siteAddress: '',
    mapsUrl: '',
    coverImageUrl: '',
    coverCaption: '',
    coverFocalPoint: 'center',
    clientCompany: '',
    clientRepresentative: '',
    mainContractor: '',
    contractorRepresentative: '',
    architectFirm: '',
    structuralFirm: '',
    mepFirm: '',
    supervisionFirm: '',
    parcelInfo: '',
    permitNumber: '',
    totalAreaSqm: null,
    floorCount: '',
    contractStart: overrides?.contractStart?.trim() || '',
    contractEnd: overrides?.contractEnd?.trim() || '',
    emergencyPhone: '',
    generalNotes: '',
    subcontractors: [],
    updatedAt: '',
  };
}

export const DEMO_PROJECT_PROFILE: ProjectProfile = {
  projectCode: DEFAULT_PROJECT_CODE,
  projectName: DEFAULT_PROJECT_NAME,
  heroEyebrow: '',
  heroTitle: '',
  heroSubtitle: '',
  summary:
    'Üretim, soğuk muhafaza, teknik hacimler ve idari ofis katlarından oluşan ticari tesis yenileme ve fit-out şantiyesi.',
  location: DEFAULT_PROJECT_LOCATION,
  siteAddress: 'Organize Sanayi Bölgesi 4. Cadde No:12, İstanbul',
  mapsUrl: '',
  coverImageUrl: '',
  coverCaption: 'Örnek Ticari Tesis — Saha Künyesi',
  coverFocalPoint: 'center',
  clientCompany: 'Örnek Yatırım ve Gıda A.Ş.',
  clientRepresentative: 'İşveren Yatırım Direktörü',
  mainContractor: 'Örnek Mühendislik & İnşaat Ltd.',
  contractorRepresentative: 'Proje Müdürü',
  architectFirm: 'Örnek Mimarlık & BIM Ofisi',
  structuralFirm: 'Örnek Statik Proje Mühendislik',
  mepFirm: 'Örnek Mekanik & Elektrik Proje',
  supervisionFirm: 'Örnek Yapı Denetim A.Ş.',
  parcelInfo: 'Ada 104 / Parsel 8',
  permitNumber: '2026/0482-RUHSAT',
  totalAreaSqm: 2450,
  floorCount: 'Bodrum + Zemin + 2 Kat + Çatı Ofis',
  contractStart: '2026-09-01',
  contractEnd: '2026-12-15',
  emergencyPhone: '+90 212 000 00 00',
  generalNotes:
    'Haftalık saha koordinasyon toplantısı her Çarşamba 10:00’da şantiye ofisinde yapılır. Mahal teslimlerinde 3/4 disiplin onayı veya Proje Müdürü hızlı onayı aranır.',
  subcontractors: [
    {
      id: 'sub-demo-1',
      companyName: 'Anadolu Mekanik & HVAC Mühendislik',
      discipline: 'Mekanik & HVAC',
      contactName: 'Mekanik Şantiye Şefi',
      phone: '+90 530 000 01 01',
      email: 'mekanik@example.com',
      scopeSummary:
        'Klima santrali, DKP davlumbaz egzost kanalları, VRV ve yangın tesisatı.',
      status: 'Aktif',
      contractNote: 'Test & devreye alma dahil',
    },
    {
      id: 'sub-demo-2',
      companyName: 'Kuzey Elektrik & Otomasyon',
      discipline: 'Elektrik & Yangın',
      contactName: 'Elektrik Saha Mühendisi',
      phone: '+90 530 000 02 02',
      email: 'elektrik@example.com',
      scopeSummary:
        'OG/AG ana pano, tava dağıtımı, acil aydınlatma, yangın algılama ve zayıf akım.',
      status: 'Aktif',
      contractNote: 'Pano tip test raporu teslim edilecek',
    },
    {
      id: 'sub-demo-3',
      companyName: 'Marmara İzolasyon & Soğuk Oda Sistemleri',
      discipline: 'Soğuk Oda & İzolasyon',
      contactName: 'Montaj Sorumlusu',
      phone: '+90 530 000 03 03',
      email: 'sogukoda@example.com',
      scopeSummary:
        'PIR soğuk oda panelleri, hijyenik çarpma kapılar, zemin ısı yalıtımı ve evaporatör montajı.',
      status: 'Aktif',
      contractNote: 'Hava sızdırmazlık testi zorunlu',
    },
    {
      id: 'sub-demo-4',
      companyName: 'Ege Seramik & İnce Yapı Uygulama',
      discipline: 'İnce İşler & Mimari',
      contactName: 'İnce İşler Kalfası',
      phone: '+90 530 000 04 04',
      email: 'inceisler@example.com',
      scopeSummary:
        'Eğim şapı, sürme su yalıtımı, R11/R12 endüstriyel seramik, epoksi derz ve asma tavan.',
      status: 'Aktif',
      contractNote: '24 saat göllenme testi sonrası kaplama',
    },
  ],
  updatedAt: '2026-09-12T10:00:00Z',
};

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeDiscipline(value: unknown): SubcontractorDiscipline {
  const raw = cleanText(value);
  if (
    SUBCONTRACTOR_DISCIPLINES.includes(raw as SubcontractorDiscipline)
  ) {
    return raw as SubcontractorDiscipline;
  }
  return 'Diğer';
}

function normalizeStatus(value: unknown): SubcontractorStatus {
  const raw = cleanText(value);
  if (SUBCONTRACTOR_STATUSES.includes(raw as SubcontractorStatus)) {
    return raw as SubcontractorStatus;
  }
  return 'Aktif';
}

function normalizeSubcontractor(
  raw: unknown,
  index: number,
): ProjectSubcontractor | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const companyName = cleanText(obj.companyName);
  if (!companyName) return null;
  const id = cleanText(obj.id) || `sub-${index + 1}-${companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18)}`;
  return {
    id,
    companyName,
    discipline: normalizeDiscipline(obj.discipline),
    contactName: cleanText(obj.contactName),
    phone: cleanText(obj.phone),
    email: cleanText(obj.email),
    scopeSummary: cleanText(obj.scopeSummary),
    status: normalizeStatus(obj.status),
    ...(cleanText(obj.contractNote)
      ? { contractNote: cleanText(obj.contractNote) }
      : {}),
  };
}

export function normalizeProjectProfile(
  raw: unknown,
  fallback: ProjectProfile,
): ProjectProfile {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...fallback,
      subcontractors: fallback.subcontractors.map((item) => ({ ...item })),
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawArea = obj.totalAreaSqm;
  const parsedArea =
    typeof rawArea === 'number' && Number.isFinite(rawArea) && rawArea >= 0
      ? rawArea
      : typeof rawArea === 'string' && rawArea.trim() !== '' && Number.isFinite(Number(rawArea))
        ? Math.max(0, Number(rawArea))
        : fallback.totalAreaSqm;

  const rawSubs = Array.isArray(obj.subcontractors)
    ? obj.subcontractors
        .map((entry, idx) => normalizeSubcontractor(entry, idx))
        .filter((entry): entry is ProjectSubcontractor => entry !== null)
    : fallback.subcontractors.map((item) => ({ ...item }));

  type StringProfileKey = Exclude<
    keyof ProjectProfile,
    'totalAreaSqm' | 'subcontractors' | 'coverFocalPoint'
  >;
  const textOrFallback = (key: StringProfileKey): string => {
    if (key in obj && typeof obj[key] === 'string') {
      return (obj[key] as string).trim();
    }
    return fallback[key];
  };

  const rawFocal = cleanText(obj.coverFocalPoint);
  const coverFocalPoint: CoverFocalPoint = COVER_FOCAL_POINTS.includes(
    rawFocal as CoverFocalPoint,
  )
    ? (rawFocal as CoverFocalPoint)
    : fallback.coverFocalPoint;

  return {
    projectCode: textOrFallback('projectCode') || fallback.projectCode,
    projectName: textOrFallback('projectName') || fallback.projectName,
    heroEyebrow: textOrFallback('heroEyebrow'),
    heroTitle: textOrFallback('heroTitle'),
    heroSubtitle: textOrFallback('heroSubtitle'),
    summary: textOrFallback('summary'),
    location: textOrFallback('location') || fallback.location,
    siteAddress: textOrFallback('siteAddress'),
    mapsUrl: textOrFallback('mapsUrl'),
    coverImageUrl: textOrFallback('coverImageUrl'),
    coverCaption: textOrFallback('coverCaption'),
    coverFocalPoint,
    clientCompany: textOrFallback('clientCompany'),
    clientRepresentative: textOrFallback('clientRepresentative'),
    mainContractor: textOrFallback('mainContractor'),
    contractorRepresentative: textOrFallback('contractorRepresentative'),
    architectFirm: textOrFallback('architectFirm'),
    structuralFirm: textOrFallback('structuralFirm'),
    mepFirm: textOrFallback('mepFirm'),
    supervisionFirm: textOrFallback('supervisionFirm'),
    parcelInfo: textOrFallback('parcelInfo'),
    permitNumber: textOrFallback('permitNumber'),
    totalAreaSqm: parsedArea,
    floorCount: textOrFallback('floorCount'),
    contractStart: textOrFallback('contractStart'),
    contractEnd: textOrFallback('contractEnd'),
    emergencyPhone: textOrFallback('emergencyPhone'),
    generalNotes: textOrFallback('generalNotes'),
    subcontractors: rawSubs,
    updatedAt: textOrFallback('updatedAt'),
  };
}

export function isProjectProfilePopulated(profile: ProjectProfile): boolean {
  return Boolean(
    profile.heroEyebrow ||
      profile.heroTitle ||
      profile.heroSubtitle ||
      profile.summary ||
      profile.siteAddress ||
      profile.coverImageUrl ||
      profile.clientCompany ||
      profile.mainContractor ||
      profile.architectFirm ||
      profile.structuralFirm ||
      profile.mepFirm ||
      profile.supervisionFirm ||
      profile.parcelInfo ||
      profile.permitNumber ||
      profile.totalAreaSqm !== null ||
      profile.floorCount ||
      profile.emergencyPhone ||
      profile.generalNotes ||
      profile.subcontractors.length > 0,
  );
}

export function mergeProjectProfile(
  serverRaw: unknown,
  localProfile: ProjectProfile,
  fallback: ProjectProfile,
): ProjectProfile {
  const hasServer =
    Boolean(serverRaw) &&
    typeof serverRaw === 'object' &&
    !Array.isArray(serverRaw) &&
    Object.keys(serverRaw as Record<string, unknown>).length > 0;
  if (!hasServer) {
    return normalizeProjectProfile(localProfile, fallback);
  }
  const server = normalizeProjectProfile(serverRaw, fallback);
  const local = normalizeProjectProfile(localProfile, fallback);
  if (
    local.updatedAt &&
    (!server.updatedAt || local.updatedAt > server.updatedAt) &&
    isProjectProfilePopulated(local)
  ) {
    const mergedSubsById = new Map<string, ProjectSubcontractor>();
    for (const sub of server.subcontractors) mergedSubsById.set(sub.id, sub);
    for (const sub of local.subcontractors) mergedSubsById.set(sub.id, sub);
    return {
      ...server,
      ...local,
      subcontractors: Array.from(mergedSubsById.values()),
    };
  }
  return server;
}

export function loadLocalProjectProfile(options?: {
  projectCode?: string;
  useDefaults?: boolean;
  fallback?: ProjectProfile;
}): ProjectProfile {
  const useDefaults = options?.useDefaults ?? true;
  const fallback =
    options?.fallback ??
    (useDefaults
      ? {
          ...DEMO_PROJECT_PROFILE,
          subcontractors: DEMO_PROJECT_PROFILE.subcontractors.map((item) => ({
            ...item,
          })),
        }
      : createEmptyProjectProfile({ projectCode: options?.projectCode }));

  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(
      storageKeyFor(options?.projectCode ?? fallback.projectCode),
    );
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeProjectProfile(parsed, fallback);
  } catch {
    return fallback;
  }
}

export function saveLocalProjectProfile(
  profile: ProjectProfile,
  projectCode?: string,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      storageKeyFor(projectCode ?? profile.projectCode),
      JSON.stringify(profile),
    );
  } catch {
    // ignore storage quota restrictions
  }
}

export function serializeProjectProfileJson(profile: ProjectProfile): string {
  const manifest: ProjectProfileManifest = {
    schemaVersion: PROJECT_PROFILE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profile,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function parseProjectProfileJson(
  rawJson: string,
  fallback: ProjectProfile,
): { profile: ProjectProfile | null; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      profile: null,
      errors: ['Geçersiz JSON dosyası. Lütfen geçerli bir proje künyesi JSON dosyası seçin.'],
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      profile: null,
      errors: ['JSON kök yapısı bir nesne olmalıdır.'],
    };
  }
  const record = parsed as Record<string, unknown>;
  const candidate =
    record.profile && typeof record.profile === 'object' && !Array.isArray(record.profile)
      ? record.profile
      : record;
  const normalized = normalizeProjectProfile(candidate, fallback);
  if (!normalized.projectName.trim()) {
    return {
      profile: null,
      errors: ['Proje adı (projectName) boş olamaz.'],
    };
  }
  return {
    profile: {
      ...normalized,
      updatedAt: new Date().toISOString(),
    },
    errors: [],
  };
}
