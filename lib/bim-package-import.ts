import { mergeDocumentLists } from './documents-ops.ts';
import type { DocumentImport } from './plan-import.ts';
import {
  DRAWING_DISCIPLINES,
  DRAWING_FLOORS,
  clampHotspotPercent,
  inferDrawingDisciplineFromText,
  inferDrawingFloorFromText,
  mergeFloorPlansByKey,
  normalizeDrawingCode,
  type DrawingDiscipline,
  type DrawingFloor,
  type DrawingFloorPlanKey,
  type DrawingFloorPlanVector,
  type DrawingRoomHotspot,
  type DrawingRoomOverlay,
  type ProjectDrawingSheet,
} from './project-drawings.ts';
import {
  createEmptyProjectProfile,
  parseProjectProfileJson,
  type ProjectProfile,
} from './project-profile.ts';
import {
  ROOM_FLOOR_KEYS,
  ROOM_PROFILES,
  parseRoomCatalogManifest,
  type RoomFloorKey,
  type RoomHandover,
  type RoomProfile,
  type RoomRegime,
  type RoomSpecs,
} from './room-handover.ts';

export const BIM_PACKAGE_FORMAT = 'parametrically-bim-package' as const;
export const BIM_PACKAGE_SCHEMA_VERSION = 'tsf-bim-sync-v1' as const;
export const BIM_PACKAGE_VERSION = 1 as const;

export interface ParametricallyBimPackageSource {
  exporter: string;
  exporterVersion: string;
  revitVersion: string;
  revitBuild: string;
  documentTitle: string;
  documentUid: string;
  isWorkshared: boolean;
  mappingPreset: string;
}

export interface ParametricallyBimPackageSummary {
  levelCount: number;
  roomCount: number;
  totalRoomAreaSqm: number;
  drawingCount: number;
  hotspotCount: number;
  floorPlanSvgCount: number;
  documentCount: number;
  scheduleCount: number;
  linkCount: number;
}

export interface ParametricallyBimRoomSpec {
  profile: RoomProfile;
  floorKey: RoomFloorKey;
  floorFinish: string;
  wallFinish: string;
  ceilingFinish: string;
  climateTarget: string;
  humidityTarget: string;
  beamClearHeight: string;
  mepSummary: string;
  fireClass: string;
}

export interface ParametricallyBimRoom {
  code: string;
  name: string;
  floor: string;
  areaSqm: number;
  regime: RoomRegime;
  recordNo: string;
  specs: ParametricallyBimRoomSpec;
  bim: {
    revitUniqueId: string;
    revitElementId: string;
    levelName: string;
    department: string;
    volumeCum: number;
    perimeterMeters: number;
    clearHeightMeters: number;
    equipmentCount: number;
    sourceHash: string;
  };
}

export interface ParametricallyBimSheetHotspot {
  roomCode: string;
  roomName: string;
  xPercent: number;
  yPercent: number;
  label: string;
}

export interface ParametricallyBimSheetRevision {
  sequence: string;
  revisionNumber: string;
  date: string;
  description: string;
}

export interface ParametricallyBimSheet {
  id: string;
  code: string;
  title: string;
  floor: DrawingFloor;
  floorPlanKey: DrawingFloorPlanKey | '';
  discipline: DrawingDiscipline;
  revision: string;
  updatedAt: string;
  revitUniqueId: string;
  sourcePdfName: string;
  sourcePageNumber: number;
  pdfWidthMm: number;
  pdfHeightMm: number;
  scaleDenominator: number;
  calibratedMetersPerPercentX: number;
  calibratedMetersPerPercentY: number;
  mainCategory: string;
  subCategory: string;
  sourceTag: string;
  roomHotspots: ParametricallyBimSheetHotspot[];
  revitRevisions: ParametricallyBimSheetRevision[];
}

export interface ParametricallyBimDocument {
  BelgeKodu: string;
  BelgeAdi: string;
  Disiplin: string;
  Revizyon: string;
  BelgeTarihi: string;
  Durum: string;
  IlgiliGorevler: string;
  DosyaAdi: string;
  Not: string;
}

export interface ParametricallyBimQuantities {
  totalRoomAreaSqm: number;
  totalWallNetAreaSqm: number;
  byFloor: Array<{
    floorKey: string;
    roomCount: number;
    totalAreaSqm: number;
    totalVolumeCum: number;
  }>;
  byFinish: Array<{
    surface: string;
    materialName: string;
    roomCount: number;
    totalRoomAreaSqm: number;
  }>;
}

export interface ParametricallyBimSchedule {
  elementIdStr: string;
  uniqueId: string;
  name: string;
  categoryName: string;
  headers: string[];
  rows: Array<Record<string, string>>;
}

export interface ParametricallyBimModelContext {
  coordinates: {
    projectBasePointMeters: { x: number; y: number; z: number };
    surveyPointMeters: { x: number; y: number; z: number };
    trueNorthAngleDeg: number;
  };
  phases: Array<{
    elementIdStr: string;
    uniqueId: string;
    name: string;
    kind: string;
  }>;
  designOptions: Array<{
    elementIdStr: string;
    uniqueId: string;
    name: string;
    kind: string;
  }>;
  worksets: Array<{
    elementIdStr: string;
    uniqueId: string;
    name: string;
    kind: string;
  }>;
  links: Array<{
    elementIdStr: string;
    uniqueId: string;
    name: string;
    path: string;
    loadStatus: string;
    transformMatrix4x4: number[];
  }>;
  levels: Array<{
    elementIdStr: string;
    uniqueId: string;
    name: string;
    floorKey: string;
    elevationMeters: number;
    elevationFeet: number;
  }>;
  modelHealth: {
    warningCount: number;
    inPlaceFamilyCount: number;
    importCadCount: number;
    unplacedRoomCount: number;
    untemplatedViewCount: number;
  };
}

export interface ParametricallyBimDiff {
  previousSha256: string;
  currentSha256: string;
  hasChanges: boolean;
  addedRooms: number;
  removedRooms: number;
  modifiedRooms: number;
  addedSheets: number;
  removedSheets: number;
  modifiedSheets: number;
  levelDelta: number;
  linkDelta: number;
  scheduleDelta: number;
  roomDeltas: Array<{
    key: string;
    code: string;
    name: string;
    changeType: string;
    previousAreaSqm: number;
    currentAreaSqm: number;
    areaDeltaSqm: number;
    changedFields: string[];
  }>;
  sheetDeltas: Array<{
    key: string;
    sheetNumber: string;
    sheetName: string;
    changeType: string;
    previousRevision: string;
    currentRevision: string;
    hotspotCountDelta: number;
  }>;
}

export interface ParametricallyBimPackageV1 {
  format: typeof BIM_PACKAGE_FORMAT;
  schemaVersion: typeof BIM_PACKAGE_SCHEMA_VERSION;
  packageVersion: typeof BIM_PACKAGE_VERSION;
  projectCode: string;
  snapshotSha256: string;
  exportedAt: string;
  exportedAtUtc: string;
  source: ParametricallyBimPackageSource;
  summary: ParametricallyBimPackageSummary;
  projectProfile: {
    schemaVersion: number;
    exportedAt: string;
    profile: {
      projectCode: string;
      projectName: string;
      location: string;
      siteAddress: string;
      clientCompany: string;
      architectFirm: string;
      parcelInfo: string;
      permitNumber: string;
      totalAreaSqm: number;
      floorCount: string;
      updatedAt: string;
    };
  };
  roomCatalog: {
    schemaVersion: number;
    projectCode: string;
    exportedAt: string;
    rooms: ParametricallyBimRoom[];
  };
  drawingCatalog: {
    schemaVersion: number;
    projectCode: string;
    exportedAt: string;
    sourceTag: string;
    sheets: ParametricallyBimSheet[];
  };
  floorPlans: DrawingFloorPlanVector[];
  documents: ParametricallyBimDocument[];
  quantities: ParametricallyBimQuantities;
  schedules: ParametricallyBimSchedule[];
  modelContext: ParametricallyBimModelContext | null;
  diff: ParametricallyBimDiff | null;
  retailFlowLevels: Array<Record<string, unknown>> | null;
}

export type BimImportOptions = {
  importProfile: boolean;
  importRooms: boolean;
  importDrawings: boolean;
  importFloorPlanSvgs: boolean;
  importDocuments: boolean;
  overwriteNonEmptySpecs: boolean;
};

export const DEFAULT_BIM_IMPORT_OPTIONS: BimImportOptions = {
  importProfile: true,
  importRooms: true,
  importDrawings: true,
  importFloorPlanSvgs: true,
  importDocuments: true,
  overwriteNonEmptySpecs: false,
};

export type BimRawRoomSpecPatch = Partial<RoomSpecs>;

export type BimPackageParseResult = {
  pkg: ParametricallyBimPackageV1 | null;
  parsedProfile: ProjectProfile | null;
  parsedRooms: RoomHandover[];
  rawRoomSpecsByCode: Record<string, BimRawRoomSpecPatch>;
  sanitizedFloorPlans: DrawingFloorPlanVector[];
  parsedDocuments: DocumentImport[];
  errors: string[];
  warnings: string[];
};

export type BimWorkspaceSnapshot = {
  projectProfile: ProjectProfile;
  rooms: RoomHandover[];
  drawings: ProjectDrawingSheet[];
  floorPlansByKey: Record<string, DrawingFloorPlanVector>;
  documents: DocumentImport[];
};

export type BimProfileFieldChange = {
  field: string;
  label: string;
  previousValue: string;
  nextValue: string;
};

export type BimRoomDiffItem = {
  code: string;
  name: string;
  floor: string;
  areaSqm: number | null;
  changedFields: string[];
};

export type BimSheetDiffItem = {
  code: string;
  title: string;
  floor: DrawingFloor;
  revision: string;
  hotspotCount: number;
  pdfPending: boolean;
  changedFields: string[];
};

export type BimMergePlan = {
  options: BimImportOptions;
  projectCode: string;
  snapshotSha256: string;
  profile: {
    hasChanges: boolean;
    changes: BimProfileFieldChange[];
    nextProfile: ProjectProfile;
  };
  rooms: {
    toInsert: RoomHandover[];
    toUpdate: RoomHandover[];
    unchanged: RoomHandover[];
    missingInRevit: RoomHandover[];
    upsertRooms: RoomHandover[];
    nextRooms: RoomHandover[];
    diffs: {
      insert: BimRoomDiffItem[];
      update: BimRoomDiffItem[];
      missing: BimRoomDiffItem[];
    };
  };
  drawings: {
    toInsert: ProjectDrawingSheet[];
    toUpdate: ProjectDrawingSheet[];
    unchanged: ProjectDrawingSheet[];
    missingInRevit: ProjectDrawingSheet[];
    pdfPendingCount: number;
    hotspotCount: number;
    nextSheets: ProjectDrawingSheet[];
    diffs: {
      insert: BimSheetDiffItem[];
      update: BimSheetDiffItem[];
      missing: BimSheetDiffItem[];
    };
  };
  floorPlans: {
    incomingCount: number;
    addedKeys: string[];
    updatedKeys: string[];
    nextFloorPlansByKey: Record<string, DrawingFloorPlanVector>;
  };
  documents: {
    toInsert: DocumentImport[];
    toUpdate: DocumentImport[];
    unchanged: DocumentImport[];
    missingInRevit: DocumentImport[];
    toUpsert: DocumentImport[];
    nextDocuments: DocumentImport[];
  };
  meta: {
    quantities: ParametricallyBimQuantities;
    schedules: ParametricallyBimSchedule[];
    modelHealth: ParametricallyBimModelContext['modelHealth'] | null;
    linkCount: number;
    revitDiff: ParametricallyBimDiff | null;
  };
};

export type BimModulePermissions = {
  canWriteProfile: boolean;
  canWriteRooms: boolean;
  canWriteDrawings: boolean;
  canWriteDocuments: boolean;
};

export type BimModuleApplyResult = {
  status: 'applied' | 'skipped' | 'locked' | 'error';
  created: number;
  updated: number;
  message: string;
};

export type BimApplyReport = {
  profile: BimModuleApplyResult;
  rooms: BimModuleApplyResult;
  drawings: BimModuleApplyResult;
  documents: BimModuleApplyResult;
  hasErrors: boolean;
};

const VALID_FLOOR_PLAN_KEYS: ReadonlySet<string> = new Set([
  '-01 FFL',
  '00 FFL',
  '01 FFL',
  '02 FFL',
  '03 FFL',
]);

const VALID_ROOM_PROFILES: ReadonlySet<string> = new Set(ROOM_PROFILES);
const VALID_ROOM_FLOOR_KEYS: ReadonlySet<string> = new Set(ROOM_FLOOR_KEYS);

const SPEC_TEXT_KEYS = [
  'floorFinish',
  'wallFinish',
  'ceilingFinish',
  'climateTarget',
  'humidityTarget',
  'beamClearHeight',
  'mepSummary',
  'fireClass',
] as const;

const SPEC_FIELD_LABELS: Record<(typeof SPEC_TEXT_KEYS)[number], string> = {
  floorFinish: 'Zemin Kaplama',
  wallFinish: 'Duvar Kaplama',
  ceilingFinish: 'Tavan',
  climateTarget: 'İklimlendirme',
  humidityTarget: 'Nem Hedefi',
  beamClearHeight: 'Kiriş Altı Kot',
  mepSummary: 'MEP Özeti',
  fireClass: 'Yangın Sınıfı',
};

const PROFILE_PROTECTED_OR_MANUAL_KEYS: ReadonlySet<keyof ProjectProfile> =
  new Set([
    'subcontractors',
    'coverImageUrl',
    'coverCaption',
    'coverFocalPoint',
    'heroEyebrow',
    'heroTitle',
    'heroSubtitle',
    'summary',
    'mapsUrl',
    'clientRepresentative',
    'mainContractor',
    'contractorRepresentative',
    'structuralFirm',
    'mepFirm',
    'supervisionFirm',
    'contractStart',
    'contractEnd',
    'emergencyPhone',
    'generalNotes',
  ]);

const PROFILE_FILL_IF_EMPTY_FIELDS: ReadonlyArray<{
  key: Exclude<
    keyof ProjectProfile,
    'totalAreaSqm' | 'subcontractors' | 'coverFocalPoint'
  >;
  label: string;
}> = [
  { key: 'projectCode', label: 'Proje Kodu' },
  { key: 'projectName', label: 'Proje Adı' },
  { key: 'location', label: 'Lokasyon' },
  { key: 'siteAddress', label: 'Şantiye Adresi' },
  { key: 'clientCompany', label: 'İşveren Firma' },
  { key: 'architectFirm', label: 'Mimarlık Ofisi' },
  { key: 'parcelInfo', label: 'Ada / Parsel' },
  { key: 'permitNumber', label: 'Ruhsat No' },
];

const DANGEROUS_SVG_TAGS = [
  'script',
  'foreignObject',
  'iframe',
  'object',
  'embed',
  'applet',
  'style',
  'audio',
  'video',
  'animate',
  'animateMotion',
  'animateTransform',
  'animateColor',
  'set',
  'handler',
  'use',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
] as const;

const DANGEROUS_URI_ATTR_NAMES: ReadonlySet<string> = new Set([
  'href',
  'xlink:href',
  'src',
  'action',
  'formaction',
  'data',
  'poster',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(',', '.');
    if (cleaned) {
      const parsed = Number(cleaned);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '')
    .replace(/&newline;/gi, '')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function normalizeForDangerScan(value: string): string {
  const decoded = decodeHtmlEntities(value);
  let out = '';
  for (let i = 0; i < decoded.length; i += 1) {
    const code = decoded.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) continue;
    out += decoded[i];
  }
  return out.toLowerCase();
}

function containsDangerousUri(rawValue: string): boolean {
  const normalized = normalizeForDangerScan(rawValue);
  return (
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:text/html') ||
    normalized.includes('data:application/') ||
    normalized.includes('data:image/svg') ||
    normalized.includes('expression(') ||
    normalized.includes('-moz-binding') ||
    normalized.includes('behavior:')
  );
}

function stripUnsafeTagAttributes(tagSource: string): string {
  // Matches `<tagName ...>` or `</tagName>` or `<tagName .../>`
  const openMatch = tagSource.match(/^<([a-zA-Z][\w:-]*)([\s\S]*?)(\/?)>$/);
  if (!openMatch) return tagSource;
  const [, tagName, rawAttrs, selfClose] = openMatch;
  if (!rawAttrs || !rawAttrs.trim()) {
    return `<${tagName}${selfClose}>`;
  }

  const keptAttrs: string[] = [];
  const attrPattern =
    /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null = attrPattern.exec(rawAttrs);
  while (match !== null) {
    const attrName = match[1];
    const lowerName = attrName.toLowerCase();
    const doubleVal = match[2];
    const singleVal = match[3];
    const bareVal = match[4];
    const hasValue =
      doubleVal !== undefined ||
      singleVal !== undefined ||
      bareVal !== undefined;
    const rawVal = doubleVal ?? singleVal ?? bareVal ?? '';

    if (lowerName.startsWith('on')) {
      match = attrPattern.exec(rawAttrs);
      continue;
    }
    if (DANGEROUS_URI_ATTR_NAMES.has(lowerName)) {
      match = attrPattern.exec(rawAttrs);
      continue;
    }
    if (lowerName === 'style') {
      const styleScan = normalizeForDangerScan(rawVal);
      if (
        styleScan.includes('url(') ||
        styleScan.includes('expression(') ||
        styleScan.includes('javascript:') ||
        styleScan.includes('vbscript:') ||
        styleScan.includes('-moz-binding') ||
        styleScan.includes('behavior:')
      ) {
        match = attrPattern.exec(rawAttrs);
        continue;
      }
    }
    if (containsDangerousUri(rawVal)) {
      match = attrPattern.exec(rawAttrs);
      continue;
    }

    if (!hasValue) {
      keptAttrs.push(attrName);
    } else if (doubleVal !== undefined) {
      keptAttrs.push(`${attrName}="${doubleVal}"`);
    } else if (singleVal !== undefined) {
      keptAttrs.push(`${attrName}="${singleVal.replace(/"/g, '&quot;')}"`);
    } else {
      keptAttrs.push(`${attrName}="${rawVal.replace(/"/g, '&quot;')}"`);
    }
    match = attrPattern.exec(rawAttrs);
  }

  const attrPart = keptAttrs.length > 0 ? ` ${keptAttrs.join(' ')}` : '';
  return `<${tagName}${attrPart}${selfClose}>`;
}

/**
 * Strictly sanitizes an SVG string emitted by Revit for safe preview via
 * sandboxed data URL `<img>` rendering. Works in both browser and Node.
 */
export function sanitizeBimSvg(rawSvg: string): string {
  if (typeof rawSvg !== 'string') return '';
  let working = rawSvg
    .replace(/^\uFEFF/, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  if (!working) return '';

  const startIdx = working.search(/<svg\b/i);
  if (startIdx < 0) return '';
  const endMatch = /<\/svg\s*>/gi;
  let lastEnd = -1;
  let foundEnd: RegExpExecArray | null = endMatch.exec(working);
  while (foundEnd !== null) {
    lastEnd = foundEnd.index + foundEnd[0].length;
    foundEnd = endMatch.exec(working);
  }
  if (lastEnd <= startIdx) return '';

  working = working.slice(startIdx, lastEnd);

  // Repeatedly strip dangerous tags until output stabilizes (prevents nested tricks)
  let previous = '';
  let guard = 0;
  while (working !== previous && guard < 12) {
    previous = working;
    guard += 1;
    for (const tag of DANGEROUS_SVG_TAGS) {
      const paired = new RegExp(
        `<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`,
        'gi',
      );
      working = working.replace(paired, '');
      const unclosedOrSelf = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
      working = working.replace(unclosedOrSelf, '');
      const strayClose = new RegExp(`<\\/${tag}\\s*>`, 'gi');
      working = working.replace(strayClose, '');
    }
  }

  // Strip unsafe attributes (on*, href/xlink:href/src/..., dangerous style/URIs)
  working = working.replace(/<[a-zA-Z][\w:-]*\b[^>]*>/g, (tagSource) =>
    stripUnsafeTagAttributes(tagSource),
  );

  // Ensure root <svg> has xmlns="http://www.w3.org/2000/svg"
  working = working.replace(/^<svg\b([^>]*)>/i, (full, attrs: string) => {
    if (/\bxmlns\s*=/i.test(attrs)) {
      return full;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg"${attrs}>`;
  });

  // Final verification that root still starts with <svg and ends with </svg>
  const trimmed = working.trim();
  if (!/^<svg\b/i.test(trimmed) || !/<\/svg\s*>$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

/**
 * Converts an SVG string into a safe UTF-8 data URL after running `sanitizeBimSvg`.
 */
export function bimSvgToSafeDataUrl(svg: string): string {
  const clean = sanitizeBimSvg(svg);
  if (!clean) return '';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
}

function normalizeDocumentDate(raw: unknown): string | null {
  const value = readString(raw);
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const isoPrefix = value.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoPrefix) return isoPrefix[1];
  const trDate = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (trDate) {
    return `${trDate[3]}-${trDate[2]}-${trDate[1]}`;
  }
  return null;
}

function parseRelatedTasks(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
  }
  const str = readString(raw);
  if (!str) return [];
  return Array.from(
    new Set(
      str
        .split(/[;,]+/)
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean),
    ),
  );
}

function makeDeterministicSheetId(code: string, rawId?: string): string {
  const cleanRaw = readString(rawId);
  if (cleanRaw && !cleanRaw.startsWith('demo-sheet-')) {
    return cleanRaw;
  }
  const slug = normalizeDrawingCode(code)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `sheet-${slug || 'pafta'}`;
}

function normalizeFloorPlanVector(
  raw: unknown,
  warnings: string[],
  index: number,
): DrawingFloorPlanVector | null {
  if (!isRecord(raw)) {
    warnings.push(`Kat planı #${index + 1}: Geçersiz nesne atlandı.`);
    return null;
  }
  const rawFloorKey = readString(raw.floorKey);
  if (!VALID_FLOOR_PLAN_KEYS.has(rawFloorKey)) {
    warnings.push(
      `Kat planı #${index + 1}: Geçersiz kat anahtarı ('${rawFloorKey || 'boş'}') atlandı.`,
    );
    return null;
  }
  const floorKey = rawFloorKey as DrawingFloorPlanKey;
  const rawSvg = typeof raw.svgContent === 'string' ? raw.svgContent : '';
  const sanitizedSvg = sanitizeBimSvg(rawSvg);
  if (!sanitizedSvg) {
    warnings.push(
      `${floorKey} kat planı SVG içeriği geçersiz veya boş olduğu için atlandı.`,
    );
    return null;
  }
  if (rawSvg.trim() && sanitizedSvg !== rawSvg.trim()) {
    const normalizedInput = rawSvg.replace(/^\uFEFF/, '').trim();
    if (
      /<\s*(script|foreignObject|iframe|object|embed|style|use|animate)/i.test(
        normalizedInput,
      ) ||
      /\bon[a-z]+\s*=/i.test(normalizedInput) ||
      /javascript:/i.test(normalizedInput)
    ) {
      warnings.push(
        `${floorKey} kat planı SVG içeriğinden güvenli olmayan etiket/öznitelikler temizlendi.`,
      );
    }
  }

  const roomHotspots: DrawingRoomHotspot[] = [];
  if (Array.isArray(raw.roomHotspots)) {
    for (const hs of raw.roomHotspots) {
      if (!isRecord(hs)) continue;
      const roomCode = readString(hs.roomCode).toUpperCase();
      if (!roomCode) continue;
      roomHotspots.push({
        roomCode,
        roomName: readString(hs.roomName) || roomCode,
        xPercent: clampHotspotPercent(readNumber(hs.xPercent, 50)),
        yPercent: clampHotspotPercent(readNumber(hs.yPercent, 50)),
        label: readString(hs.label) || roomCode,
      });
    }
  }

  const roomOverlays: DrawingRoomOverlay[] = [];
  if (Array.isArray(raw.roomOverlays)) {
    for (const ov of raw.roomOverlays) {
      if (!isRecord(ov)) continue;
      const roomCode = readString(ov.roomCode).toUpperCase();
      if (!roomCode || !Array.isArray(ov.polygonPercent)) continue;
      const polygonPercent: Array<[number, number]> = [];
      for (const pt of ov.polygonPercent) {
        if (
          Array.isArray(pt) &&
          pt.length >= 2 &&
          typeof pt[0] === 'number' &&
          Number.isFinite(pt[0]) &&
          typeof pt[1] === 'number' &&
          Number.isFinite(pt[1])
        ) {
          polygonPercent.push([
            clampHotspotPercent(pt[0]),
            clampHotspotPercent(pt[1]),
          ]);
        }
      }
      if (polygonPercent.length < 3) continue;
      roomOverlays.push({
        roomCode,
        roomName: readString(ov.roomName) || roomCode,
        regime: readString(ov.regime),
        profile: readString(ov.profile),
        areaSqm: Math.max(0, readNumber(ov.areaSqm, 0)),
        labelXPercent: clampHotspotPercent(readNumber(ov.labelXPercent, 50)),
        labelYPercent: clampHotspotPercent(readNumber(ov.labelYPercent, 50)),
        polygonPercent,
      });
    }
  }

  const width = Math.max(100, Math.round(readNumber(raw.width, 840)));
  const height = Math.max(100, Math.round(readNumber(raw.height, 480)));
  const worldWidthMeters = Math.max(0, readNumber(raw.worldWidthMeters, 0));
  const worldHeightMeters = Math.max(0, readNumber(raw.worldHeightMeters, 0));

  return {
    id:
      readString(raw.id) ||
      `rvt-fp-${floorKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    floorKey,
    floorLabel: readString(raw.floorLabel) || floorKey,
    levelIdStr: readString(raw.levelIdStr),
    levelName: readString(raw.levelName) || floorKey,
    elevationMeters: readNumber(raw.elevationMeters, 0),
    width,
    height,
    pixelsPerMeter: Math.max(0, readNumber(raw.pixelsPerMeter, 0)),
    worldWidthMeters,
    worldHeightMeters,
    calibratedMetersPerPercentX: Math.max(
      0,
      readNumber(
        raw.calibratedMetersPerPercentX,
        worldWidthMeters > 0 ? worldWidthMeters / 100 : 0,
      ),
    ),
    calibratedMetersPerPercentY: Math.max(
      0,
      readNumber(
        raw.calibratedMetersPerPercentY,
        worldHeightMeters > 0 ? worldHeightMeters / 100 : 0,
      ),
    ),
    svgContent: sanitizedSvg,
    roomHotspots,
    roomOverlays,
  };
}

/**
 * Parses and validates a single UTF-8 `.bim.json` file conforming to
 * `parametrically-bim-package` / `tsf-bim-sync-v1` (packageVersion 1).
 */
export function parseBimPackageV1(rawJson: string): BimPackageParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const cleaned = String(rawJson ?? '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!cleaned) {
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors: ['BIM paketi (.bim.json) içeriği boş.'],
      warnings,
    };
  }

  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(cleaned) as unknown;
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : 'Sözdizimi hatası';
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors: [`Geçersiz JSON dosyası: ${detail}`],
      warnings,
    };
  }

  if (!isRecord(rawParsed)) {
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors: ['BIM paketi kök yapısı bir JSON nesnesi olmalıdır.'],
      warnings,
    };
  }

  if (rawParsed.format !== BIM_PACKAGE_FORMAT) {
    errors.push(
      `Desteklenmeyen paket formatı ('${readString(rawParsed.format) || 'tanımsız'}'). Beklenen: '${BIM_PACKAGE_FORMAT}'.`,
    );
  }
  if (rawParsed.schemaVersion !== BIM_PACKAGE_SCHEMA_VERSION) {
    errors.push(
      `Desteklenmeyen şema sürümü ('${readString(rawParsed.schemaVersion) || 'tanımsız'}'). Beklenen: '${BIM_PACKAGE_SCHEMA_VERSION}'.`,
    );
  }
  if (rawParsed.packageVersion !== BIM_PACKAGE_VERSION) {
    const rawVer = rawParsed.packageVersion;
    const verLabel =
      typeof rawVer === 'number' ||
      typeof rawVer === 'string' ||
      typeof rawVer === 'boolean'
        ? String(rawVer)
        : rawVer === undefined || rawVer === null
          ? 'tanımsız'
          : JSON.stringify(rawVer);
    errors.push(
      `Desteklenmeyen paket sürümü ('${verLabel}'). Beklenen: ${BIM_PACKAGE_VERSION}.`,
    );
  }

  const projectCode = readString(rawParsed.projectCode);
  if (!projectCode) {
    errors.push("Zorunlu 'projectCode' alanı eksik.");
  }
  if (!isRecord(rawParsed.source)) {
    errors.push("Zorunlu 'source' bloğu eksik.");
  }
  if (!isRecord(rawParsed.summary)) {
    errors.push("Zorunlu 'summary' bloğu eksik.");
  }
  if (!isRecord(rawParsed.projectProfile) || !isRecord(rawParsed.projectProfile.profile)) {
    errors.push("Zorunlu 'projectProfile.profile' bloğu eksik.");
  }
  if (!isRecord(rawParsed.roomCatalog) || !Array.isArray(rawParsed.roomCatalog.rooms)) {
    errors.push("Zorunlu 'roomCatalog.rooms' dizisi eksik.");
  }
  if (
    !isRecord(rawParsed.drawingCatalog) ||
    !Array.isArray(rawParsed.drawingCatalog.sheets)
  ) {
    errors.push("Zorunlu 'drawingCatalog.sheets' dizisi eksik.");
  }
  if (!Array.isArray(rawParsed.floorPlans)) {
    errors.push("Zorunlu 'floorPlans' dizisi eksik.");
  }
  if (!Array.isArray(rawParsed.documents)) {
    errors.push("Zorunlu 'documents' dizisi eksik.");
  }

  if (errors.length > 0) {
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors,
      warnings,
    };
  }

  const rawProfileWrapper = rawParsed.projectProfile as Record<string, unknown>;
  const emptyBaseline = createEmptyProjectProfile({
    projectCode,
    projectName: '',
    location: '',
  });
  const profileCheck = parseProjectProfileJson(
    JSON.stringify(rawProfileWrapper),
    emptyBaseline,
  );
  if (profileCheck.errors.length > 0 || !profileCheck.profile) {
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors: profileCheck.errors.map((err) => `Proje künyesi: ${err}`),
      warnings,
    };
  }

  const rawRoomCatalog = rawParsed.roomCatalog as Record<string, unknown>;
  const rawRoomsArray = rawRoomCatalog.rooms as unknown[];
  const rawRoomSpecsByCode: Record<string, BimRawRoomSpecPatch> = {};
  let parsedRooms: RoomHandover[] = [];

  if (rawRoomsArray.length > 0) {
    const roomCheck = parseRoomCatalogManifest(JSON.stringify(rawRoomCatalog));
    if (roomCheck.errors.length > 0) {
      errors.push(...roomCheck.errors.map((err) => `Mahal kataloğu: ${err}`));
    }
    if (roomCheck.warnings.length > 0) {
      warnings.push(...roomCheck.warnings);
    }
    parsedRooms = roomCheck.rooms;

    for (const item of rawRoomsArray) {
      if (!isRecord(item)) continue;
      const code = readString(item.code).toUpperCase();
      if (!code) continue;
      const patch: BimRawRoomSpecPatch = {};
      if (isRecord(item.specs)) {
        const rawProfile = readString(item.specs.profile);
        if (rawProfile && VALID_ROOM_PROFILES.has(rawProfile)) {
          patch.profile = rawProfile as RoomProfile;
        }
        const rawFloorKey = readString(item.specs.floorKey);
        if (rawFloorKey && VALID_ROOM_FLOOR_KEYS.has(rawFloorKey)) {
          patch.floorKey = rawFloorKey as RoomFloorKey;
        }
        for (const key of SPEC_TEXT_KEYS) {
          const val = readString(item.specs[key]);
          if (val) {
            patch[key] = val;
          }
        }
      }
      rawRoomSpecsByCode[code] = patch;
    }
  }

  const sanitizedFloorPlans: DrawingFloorPlanVector[] = [];
  for (let i = 0; i < (rawParsed.floorPlans as unknown[]).length; i += 1) {
    const normalizedFp = normalizeFloorPlanVector(
      (rawParsed.floorPlans as unknown[])[i],
      warnings,
      i,
    );
    if (normalizedFp) {
      sanitizedFloorPlans.push(normalizedFp);
    }
  }

  const parsedDocuments: DocumentImport[] = [];
  const seenDocCodes = new Set<string>();
  const rawDocs = rawParsed.documents as unknown[];
  for (let i = 0; i < rawDocs.length; i += 1) {
    const entry = rawDocs[i];
    if (!isRecord(entry)) {
      warnings.push(`Belge #${i + 1}: Geçersiz nesne atlandı.`);
      continue;
    }
    const code = (
      readString(entry.BelgeKodu) || readString(entry.code)
    ).toUpperCase();
    const name = readString(entry.BelgeAdi) || readString(entry.name);
    if (!code || !name) {
      warnings.push(`Belge #${i + 1}: BelgeKodu veya BelgeAdi eksik, atlandı.`);
      continue;
    }
    if (seenDocCodes.has(code)) {
      warnings.push(`Belge ${code}: Yinelenen kayıt atlandı.`);
      continue;
    }
    seenDocCodes.add(code);
    parsedDocuments.push({
      code,
      name,
      discipline: readString(entry.Disiplin) || readString(entry.discipline) || 'Genel',
      revision: readString(entry.Revizyon) || readString(entry.revision) || 'Rev.01',
      date: normalizeDocumentDate(entry.BelgeTarihi ?? entry.date),
      status: readString(entry.Durum) || readString(entry.status) || 'Güncel',
      relatedTasks: parseRelatedTasks(entry.IlgiliGorevler ?? entry.relatedTasks),
      fileName: readString(entry.DosyaAdi) || readString(entry.fileName),
      note: readString(entry.Not) || readString(entry.note),
    });
  }

  const normalizedPkg: ParametricallyBimPackageV1 = {
    ...(rawParsed as unknown as ParametricallyBimPackageV1),
    floorPlans: sanitizedFloorPlans,
  };

  if (errors.length > 0) {
    return {
      pkg: null,
      parsedProfile: null,
      parsedRooms: [],
      rawRoomSpecsByCode: {},
      sanitizedFloorPlans: [],
      parsedDocuments: [],
      errors,
      warnings,
    };
  }

  return {
    pkg: normalizedPkg,
    parsedProfile: profileCheck.profile,
    parsedRooms,
    rawRoomSpecsByCode,
    sanitizedFloorPlans,
    parsedDocuments,
    errors,
    warnings,
  };
}

function mergeProfileNonDestructive(
  current: ProjectProfile,
  incoming: ProjectProfile | null,
): { nextProfile: ProjectProfile; changes: BimProfileFieldChange[] } {
  if (!incoming) {
    return {
      nextProfile: {
        ...current,
        subcontractors: current.subcontractors.map((sub) => ({ ...sub })),
      },
      changes: [],
    };
  }

  const next: ProjectProfile = {
    ...current,
    subcontractors: current.subcontractors.map((sub) => ({ ...sub })),
  };
  const changes: BimProfileFieldChange[] = [];

  for (const { key, label } of PROFILE_FILL_IF_EMPTY_FIELDS) {
    if (PROFILE_PROTECTED_OR_MANUAL_KEYS.has(key)) continue;
    const prevVal = current[key].trim();
    const incVal = incoming[key].trim();
    if (!prevVal && incVal) {
      next[key] = incVal;
      changes.push({
        field: key,
        label,
        previousValue: '',
        nextValue: incVal,
      });
    }
  }

  if (
    typeof incoming.totalAreaSqm === 'number' &&
    Number.isFinite(incoming.totalAreaSqm) &&
    incoming.totalAreaSqm > 0 &&
    incoming.totalAreaSqm !== current.totalAreaSqm
  ) {
    changes.push({
      field: 'totalAreaSqm',
      label: 'Toplam Alan (m²)',
      previousValue:
        current.totalAreaSqm !== null ? String(current.totalAreaSqm) : '',
      nextValue: String(incoming.totalAreaSqm),
    });
    next.totalAreaSqm = incoming.totalAreaSqm;
  }

  const incFloorCount = incoming.floorCount.trim();
  const prevFloorCount = current.floorCount.trim();
  if (incFloorCount && incFloorCount !== prevFloorCount) {
    changes.push({
      field: 'floorCount',
      label: 'Kat Sayısı / Yapı',
      previousValue: prevFloorCount,
      nextValue: incFloorCount,
    });
    next.floorCount = incFloorCount;
  }

  if (changes.length > 0) {
    next.updatedAt = new Date().toISOString();
  }

  return { nextProfile: next, changes };
}

function mergeSpecsNonDestructive(
  existing: RoomHandover,
  incomingPatch: BimRawRoomSpecPatch,
  overwriteNonEmptySpecs: boolean,
): { specs: RoomSpecs | undefined; changedFields: string[] } {
  const existingSpecs = existing.specs;
  const changedFields: string[] = [];

  if (!existingSpecs) {
    const hasIncoming =
      Boolean(incomingPatch.profile) ||
      Boolean(incomingPatch.floorKey) ||
      SPEC_TEXT_KEYS.some((key) => Boolean(incomingPatch[key]?.trim()));
    if (!hasIncoming) {
      return { specs: undefined, changedFields };
    }
    const created: RoomSpecs = {
      profile: incomingPatch.profile ?? 'wet-production',
      floorKey: incomingPatch.floorKey ?? '',
      floorFinish: incomingPatch.floorFinish ?? '',
      wallFinish: incomingPatch.wallFinish ?? '',
      ceilingFinish: incomingPatch.ceilingFinish ?? '',
      climateTarget: incomingPatch.climateTarget ?? '',
      humidityTarget: incomingPatch.humidityTarget ?? '',
      beamClearHeight: incomingPatch.beamClearHeight ?? '',
      mepSummary: incomingPatch.mepSummary ?? '',
      fireClass: incomingPatch.fireClass ?? '',
    };
    for (const key of SPEC_TEXT_KEYS) {
      if (created[key]) changedFields.push(SPEC_FIELD_LABELS[key]);
    }
    return { specs: created, changedFields };
  }

  const next: RoomSpecs = { ...existingSpecs };

  if (incomingPatch.profile) {
    if (
      (overwriteNonEmptySpecs || !existingSpecs.profile) &&
      existingSpecs.profile !== incomingPatch.profile
    ) {
      next.profile = incomingPatch.profile;
      changedFields.push('Profil');
    }
  }

  if (incomingPatch.floorKey) {
    if (
      (overwriteNonEmptySpecs || !existingSpecs.floorKey) &&
      existingSpecs.floorKey !== incomingPatch.floorKey
    ) {
      next.floorKey = incomingPatch.floorKey;
      changedFields.push('Kat Anahtarı');
    }
  }

  for (const key of SPEC_TEXT_KEYS) {
    const prevVal = (existingSpecs[key] ?? '').trim();
    const incVal = (incomingPatch[key] ?? '').trim();
    if (!incVal) continue;
    if (!prevVal) {
      next[key] = incVal;
      changedFields.push(SPEC_FIELD_LABELS[key]);
    } else if (overwriteNonEmptySpecs && prevVal !== incVal) {
      next[key] = incVal;
      changedFields.push(SPEC_FIELD_LABELS[key]);
    }
  }

  return { specs: next, changedFields };
}

function mergeSheetHotspotsRevitWins(
  existing: readonly DrawingRoomHotspot[],
  incoming: readonly ParametricallyBimSheetHotspot[],
): DrawingRoomHotspot[] {
  const byCode = new Map<string, DrawingRoomHotspot>();
  for (const hs of existing) {
    const key = hs.roomCode.trim().toUpperCase();
    if (!key) continue;
    byCode.set(key, {
      roomCode: key,
      xPercent: clampHotspotPercent(hs.xPercent),
      yPercent: clampHotspotPercent(hs.yPercent),
      ...(hs.label?.trim() ? { label: hs.label.trim() } : {}),
      ...(hs.roomName?.trim() ? { roomName: hs.roomName.trim() } : {}),
    });
  }
  for (const hs of incoming) {
    const key = readString(hs.roomCode).toUpperCase();
    if (!key) continue;
    const prev = byCode.get(key);
    byCode.set(key, {
      roomCode: key,
      xPercent: clampHotspotPercent(readNumber(hs.xPercent, 50)),
      yPercent: clampHotspotPercent(readNumber(hs.yPercent, 50)),
      label: readString(hs.label) || prev?.label || key,
      roomName: readString(hs.roomName) || prev?.roomName || key,
    });
  }
  return Array.from(byCode.values()).sort((a, b) =>
    a.roomCode.localeCompare(b.roomCode),
  );
}

function serializeHotspotsForCompare(
  hotspots: readonly DrawingRoomHotspot[],
): string {
  return JSON.stringify(
    [...hotspots]
      .map((hs) => ({
        c: hs.roomCode.trim().toUpperCase(),
        x: Math.round(clampHotspotPercent(hs.xPercent) * 100) / 100,
        y: Math.round(clampHotspotPercent(hs.yPercent) * 100) / 100,
      }))
      .sort((a, b) => a.c.localeCompare(b.c)),
  );
}

function resolveIncomingDrawingFloor(
  sheet: ParametricallyBimSheet,
): DrawingFloor {
  const raw = readString(sheet.floor);
  if (raw && DRAWING_FLOORS.includes(raw as DrawingFloor)) {
    return raw as DrawingFloor;
  }
  return inferDrawingFloorFromText([raw, sheet.code, sheet.title].join(' '));
}

function resolveIncomingDrawingDiscipline(
  sheet: ParametricallyBimSheet,
): DrawingDiscipline {
  const raw = readString(sheet.discipline);
  if (raw && DRAWING_DISCIPLINES.includes(raw as DrawingDiscipline)) {
    return raw as DrawingDiscipline;
  }
  return inferDrawingDisciplineFromText(
    [raw, sheet.code, sheet.title].join(' '),
  );
}

function inferSheetDimensions(
  sheet: ParametricallyBimSheet,
  floorPlan: DrawingFloorPlanVector | undefined,
): { width: number; height: number } {
  if (floorPlan && floorPlan.width > 0 && floorPlan.height > 0) {
    return { width: floorPlan.width, height: floorPlan.height };
  }
  if (sheet.pdfWidthMm > 0 && sheet.pdfHeightMm > 0) {
    const ratio = sheet.pdfHeightMm / sheet.pdfWidthMm;
    const width = 1600;
    const height = Math.max(400, Math.round(width * ratio));
    return { width, height };
  }
  return { width: 1600, height: 1131 };
}

/**
 * Computes a dry-run, non-destructive diff & merge plan comparing the current
 * portal state against a parsed `.bim.json` package.
 */
export function planBimPackageMerge(
  currentState: BimWorkspaceSnapshot,
  parsed: BimPackageParseResult,
  optionOverrides?: Partial<BimImportOptions>,
): BimMergePlan {
  const options: BimImportOptions = {
    ...DEFAULT_BIM_IMPORT_OPTIONS,
    ...optionOverrides,
  };
  const pkg = parsed.pkg;
  if (!pkg) {
    throw new Error('Geçersiz BIM paketi ile birleştirme planı oluşturulamaz.');
  }

  // 1. Project profile
  const profileMerge = options.importProfile
    ? mergeProfileNonDestructive(
        currentState.projectProfile,
        parsed.parsedProfile,
      )
    : {
        nextProfile: {
          ...currentState.projectProfile,
          subcontractors: currentState.projectProfile.subcontractors.map(
            (sub) => ({ ...sub }),
          ),
        },
        changes: [],
      };

  // 2. Rooms (strictly preserving checklist, handovers, punchList, version)
  const existingRoomByCode = new Map<string, RoomHandover>();
  for (const room of currentState.rooms) {
    const key = room.code.trim().toUpperCase();
    if (key) existingRoomByCode.set(key, room);
  }
  const incomingRoomByCode = new Map<string, RoomHandover>();
  const roomsToInsert: RoomHandover[] = [];
  const roomsToUpdate: RoomHandover[] = [];
  const roomsUnchanged: RoomHandover[] = [];
  const roomInsertDiffs: BimRoomDiffItem[] = [];
  const roomUpdateDiffs: BimRoomDiffItem[] = [];
  const nextRoomsByCode = new Map<string, RoomHandover>(existingRoomByCode);

  for (const incomingRoom of parsed.parsedRooms) {
    const key = incomingRoom.code.trim().toUpperCase();
    if (!key) continue;
    incomingRoomByCode.set(key, incomingRoom);
    if (!options.importRooms) continue;

    const existing = existingRoomByCode.get(key);
    const rawPatch = parsed.rawRoomSpecsByCode[key] ?? {};
    if (!existing) {
      roomsToInsert.push(incomingRoom);
      nextRoomsByCode.set(key, incomingRoom);
      roomInsertDiffs.push({
        code: incomingRoom.code,
        name: incomingRoom.name,
        floor: incomingRoom.floor,
        areaSqm: incomingRoom.areaSqm,
        changedFields: ['Yeni mahal'],
      });
      continue;
    }

    const changedFields: string[] = [];
    const nextName = incomingRoom.name.trim() || existing.name;
    if (nextName !== existing.name) changedFields.push('Ad');

    const nextFloor = incomingRoom.floor.trim() || existing.floor;
    if (nextFloor !== existing.floor) changedFields.push('Kat');

    const nextArea =
      typeof incomingRoom.areaSqm === 'number' &&
      Number.isFinite(incomingRoom.areaSqm) &&
      incomingRoom.areaSqm > 0
        ? incomingRoom.areaSqm
        : existing.areaSqm;
    if (nextArea !== existing.areaSqm) changedFields.push('Alan (m²)');

    const nextRegime = incomingRoom.regime || existing.regime;
    if (nextRegime !== existing.regime) changedFields.push('Rejim');

    const nextRecordNo =
      existing.recordNo?.trim() || incomingRoom.recordNo?.trim() || '';
    if (nextRecordNo !== (existing.recordNo ?? '')) {
      changedFields.push('Kayıt No');
    }

    const specMerge = mergeSpecsNonDestructive(
      existing,
      rawPatch,
      options.overwriteNonEmptySpecs,
    );
    changedFields.push(...specMerge.changedFields);

    if (changedFields.length === 0) {
      roomsUnchanged.push(existing);
      continue;
    }

    // Strictly copy existing checklist, handovers, punchList, version, id, code
    const updatedRoom: RoomHandover = {
      ...existing,
      name: nextName,
      floor: nextFloor,
      areaSqm: nextArea,
      regime: nextRegime,
      recordNo: nextRecordNo,
      checklist: existing.checklist,
      handovers: existing.handovers,
      punchList: existing.punchList,
      version: existing.version,
      ...(specMerge.specs ? { specs: specMerge.specs } : {}),
    };
    roomsToUpdate.push(updatedRoom);
    nextRoomsByCode.set(key, updatedRoom);
    roomUpdateDiffs.push({
      code: updatedRoom.code,
      name: updatedRoom.name,
      floor: updatedRoom.floor,
      areaSqm: updatedRoom.areaSqm,
      changedFields,
    });
  }

  const roomsMissingInRevit = currentState.rooms.filter((room) => {
    const key = room.code.trim().toUpperCase();
    return key && !incomingRoomByCode.has(key);
  });

  // 3. Floor plans (deduplicated by floorKey)
  const incomingFloorPlansByKey: Record<string, DrawingFloorPlanVector> = {};
  const addedFloorPlanKeys: string[] = [];
  const updatedFloorPlanKeys: string[] = [];
  if (options.importFloorPlanSvgs) {
    for (const fp of parsed.sanitizedFloorPlans) {
      incomingFloorPlansByKey[fp.floorKey] = fp;
      const existingFp = currentState.floorPlansByKey[fp.floorKey];
      if (!existingFp) {
        addedFloorPlanKeys.push(fp.floorKey);
      } else if (
        existingFp.svgContent !== fp.svgContent ||
        existingFp.roomOverlays.length !== fp.roomOverlays.length ||
        existingFp.width !== fp.width ||
        existingFp.height !== fp.height
      ) {
        updatedFloorPlanKeys.push(fp.floorKey);
      }
    }
  }
  const nextFloorPlansByKey = options.importFloorPlanSvgs
    ? mergeFloorPlansByKey(
        incomingFloorPlansByKey,
        currentState.floorPlansByKey,
      )
    : mergeFloorPlansByKey({}, currentState.floorPlansByKey);

  // 4. Drawings (strictly preserving storage paths, pins, revisions, isArchived, driveUrl)
  const existingSheetByCode = new Map<string, ProjectDrawingSheet>();
  for (const sheet of currentState.drawings) {
    const key = normalizeDrawingCode(sheet.code);
    if (key) existingSheetByCode.set(key, sheet);
  }
  const incomingSheetKeys = new Set<string>();
  const sheetsToInsert: ProjectDrawingSheet[] = [];
  const sheetsToUpdate: ProjectDrawingSheet[] = [];
  const sheetsUnchanged: ProjectDrawingSheet[] = [];
  const sheetInsertDiffs: BimSheetDiffItem[] = [];
  const sheetUpdateDiffs: BimSheetDiffItem[] = [];
  const nextSheetByCode = new Map<string, ProjectDrawingSheet>(
    existingSheetByCode,
  );
  let pdfPendingCount = 0;
  let totalHotspotCount = 0;

  for (const incoming of pkg.drawingCatalog.sheets) {
    const key = normalizeDrawingCode(incoming.code);
    if (!key) continue;
    incomingSheetKeys.add(key);

    const floor = resolveIncomingDrawingFloor(incoming);
    const floorPlanKey: DrawingFloorPlanKey | '' =
      incoming.floorPlanKey && VALID_FLOOR_PLAN_KEYS.has(incoming.floorPlanKey)
        ? incoming.floorPlanKey
        : floor !== 'Kesit & Genel'
          ? floor
          : '';
    const matchedFloorPlan = floorPlanKey
      ? nextFloorPlansByKey[floorPlanKey]
      : undefined;
    const discipline = resolveIncomingDrawingDiscipline(incoming);
    const existing = existingSheetByCode.get(key);
    const hotspotCount = incoming.roomHotspots?.length ?? 0;
    totalHotspotCount += hotspotCount;

    if (!options.importDrawings) continue;

    if (!existing) {
      const dims = inferSheetDimensions(incoming, matchedFloorPlan);
      const newSheet: ProjectDrawingSheet = {
        id: makeDeterministicSheetId(incoming.code, incoming.id),
        code: incoming.code.trim(),
        title: incoming.title.trim() || incoming.code.trim(),
        floor,
        ...(floorPlanKey ? { floorPlanKey } : {}),
        discipline,
        revision: incoming.revision.trim() || 'Rev.01',
        updatedAt: incoming.updatedAt || pkg.exportedAt || new Date().toISOString(),
        ...(incoming.revitUniqueId?.trim()
          ? { revitUniqueId: incoming.revitUniqueId.trim() }
          : {}),
        storagePath: '',
        width: dims.width,
        height: dims.height,
        fileSizeKb: 0,
        sourcePdfName: incoming.sourcePdfName?.trim() || `${incoming.code}.pdf`,
        sourcePageNumber: Math.max(1, Math.round(incoming.sourcePageNumber || 1)),
        ...(incoming.pdfWidthMm > 0 ? { pdfWidthMm: incoming.pdfWidthMm } : {}),
        ...(incoming.pdfHeightMm > 0 ? { pdfHeightMm: incoming.pdfHeightMm } : {}),
        ...(incoming.scaleDenominator > 0
          ? { scaleDenominator: Math.round(incoming.scaleDenominator) }
          : {}),
        ...(incoming.calibratedMetersPerPercentX > 0 &&
        incoming.calibratedMetersPerPercentY > 0
          ? {
              calibratedMetersPerPercentX: incoming.calibratedMetersPerPercentX,
              calibratedMetersPerPercentY: incoming.calibratedMetersPerPercentY,
            }
          : {}),
        isArchived: false,
        sourceTag:
          incoming.sourceTag?.trim() ||
          pkg.drawingCatalog.sourceTag?.trim() ||
          'revit-json-exporter',
        ...(incoming.mainCategory?.trim()
          ? { mainCategory: incoming.mainCategory.trim() }
          : {}),
        ...(incoming.subCategory?.trim()
          ? { subCategory: incoming.subCategory.trim() }
          : {}),
        roomHotspots: mergeSheetHotspotsRevitWins([], incoming.roomHotspots ?? []),
        pins: [],
        revisions: [],
      };
      pdfPendingCount += 1;
      sheetsToInsert.push(newSheet);
      nextSheetByCode.set(key, newSheet);
      sheetInsertDiffs.push({
        code: newSheet.code,
        title: newSheet.title,
        floor: newSheet.floor,
        revision: newSheet.revision,
        hotspotCount: newSheet.roomHotspots.length,
        pdfPending: true,
        changedFields: ['Yeni Revit paftası'],
      });
      continue;
    }

    const hasExistingAsset = Boolean(existing.storagePath?.trim());
    if (!hasExistingAsset) pdfPendingCount += 1;

    const changedFields: string[] = [];
    const nextTitle = incoming.title.trim() || existing.title;
    if (nextTitle !== existing.title) changedFields.push('Başlık');
    if (floor !== existing.floor) changedFields.push('Kat');
    if (floorPlanKey && floorPlanKey !== (existing.floorPlanKey ?? '')) {
      changedFields.push('Kat Planı Eşlemesi');
    }
    if (discipline !== existing.discipline) changedFields.push('Disiplin');
    const nextRevision = incoming.revision.trim() || existing.revision;
    if (nextRevision !== existing.revision) changedFields.push('Revizyon');
    const nextRevitUid =
      incoming.revitUniqueId?.trim() || existing.revitUniqueId;
    if (nextRevitUid && nextRevitUid !== existing.revitUniqueId) {
      changedFields.push('Revit UID');
    }
    const nextScale =
      incoming.scaleDenominator > 0
        ? Math.round(incoming.scaleDenominator)
        : existing.scaleDenominator;
    if (nextScale !== existing.scaleDenominator) changedFields.push('Ölçek');
    const nextCalX =
      incoming.calibratedMetersPerPercentX > 0 &&
      incoming.calibratedMetersPerPercentY > 0
        ? incoming.calibratedMetersPerPercentX
        : existing.calibratedMetersPerPercentX;
    const nextCalY =
      incoming.calibratedMetersPerPercentX > 0 &&
      incoming.calibratedMetersPerPercentY > 0
        ? incoming.calibratedMetersPerPercentY
        : existing.calibratedMetersPerPercentY;
    if (
      nextCalX !== existing.calibratedMetersPerPercentX ||
      nextCalY !== existing.calibratedMetersPerPercentY
    ) {
      changedFields.push('Kalibrasyon');
    }
    const nextPdfWidthMm =
      incoming.pdfWidthMm > 0 ? incoming.pdfWidthMm : existing.pdfWidthMm;
    const nextPdfHeightMm =
      incoming.pdfHeightMm > 0 ? incoming.pdfHeightMm : existing.pdfHeightMm;
    if (
      nextPdfWidthMm !== existing.pdfWidthMm ||
      nextPdfHeightMm !== existing.pdfHeightMm
    ) {
      changedFields.push('Kağıt Boyutu');
    }
    const nextMainCat =
      incoming.mainCategory?.trim() || existing.mainCategory;
    const nextSubCat = incoming.subCategory?.trim() || existing.subCategory;
    if (
      nextMainCat !== existing.mainCategory ||
      nextSubCat !== existing.subCategory
    ) {
      changedFields.push('Kategori');
    }
    const mergedHotspots = mergeSheetHotspotsRevitWins(
      existing.roomHotspots ?? [],
      incoming.roomHotspots ?? [],
    );
    if (
      serializeHotspotsForCompare(mergedHotspots) !==
      serializeHotspotsForCompare(existing.roomHotspots ?? [])
    ) {
      changedFields.push('Mahal Hotspot');
    }

    if (changedFields.length === 0) {
      sheetsUnchanged.push(existing);
      continue;
    }

    // Strictly preserve id, storagePath, thumbStoragePath, pdfStoragePath,
    // driveUrl, pins, revisions, isArchived, and asset dimensions when asset exists.
    const updatedSheet: ProjectDrawingSheet = {
      ...existing,
      title: nextTitle,
      floor,
      ...(floorPlanKey ? { floorPlanKey } : {}),
      discipline,
      revision: nextRevision,
      updatedAt: incoming.updatedAt || existing.updatedAt,
      ...(nextRevitUid ? { revitUniqueId: nextRevitUid } : {}),
      ...(nextPdfWidthMm ? { pdfWidthMm: nextPdfWidthMm } : {}),
      ...(nextPdfHeightMm ? { pdfHeightMm: nextPdfHeightMm } : {}),
      ...(nextScale ? { scaleDenominator: nextScale } : {}),
      ...(nextCalX && nextCalY
        ? {
            calibratedMetersPerPercentX: nextCalX,
            calibratedMetersPerPercentY: nextCalY,
          }
        : {}),
      ...(nextMainCat ? { mainCategory: nextMainCat } : {}),
      ...(nextSubCat ? { subCategory: nextSubCat } : {}),
      sourceTag:
        incoming.sourceTag?.trim() ||
        existing.sourceTag ||
        pkg.drawingCatalog.sourceTag?.trim(),
      roomHotspots: mergedHotspots,
      id: existing.id,
      storagePath: existing.storagePath,
      thumbStoragePath: existing.thumbStoragePath,
      pdfStoragePath: existing.pdfStoragePath,
      driveUrl: existing.driveUrl,
      pins: existing.pins,
      revisions: existing.revisions,
      isArchived: existing.isArchived,
      ...(hasExistingAsset
        ? {
            width: existing.width,
            height: existing.height,
            fileSizeKb: existing.fileSizeKb,
            sourcePdfName: existing.sourcePdfName,
            sourcePageNumber: existing.sourcePageNumber,
          }
        : {}),
    };
    if (!updatedSheet.thumbStoragePath) delete updatedSheet.thumbStoragePath;
    if (!updatedSheet.pdfStoragePath) delete updatedSheet.pdfStoragePath;
    if (!updatedSheet.driveUrl) delete updatedSheet.driveUrl;
    if (typeof updatedSheet.isArchived !== 'boolean') {
      delete updatedSheet.isArchived;
    }

    sheetsToUpdate.push(updatedSheet);
    nextSheetByCode.set(key, updatedSheet);
    sheetUpdateDiffs.push({
      code: updatedSheet.code,
      title: updatedSheet.title,
      floor: updatedSheet.floor,
      revision: updatedSheet.revision,
      hotspotCount: updatedSheet.roomHotspots.length,
      pdfPending: !hasExistingAsset,
      changedFields,
    });
  }

  const sheetsMissingInRevit = currentState.drawings.filter((sheet) => {
    const key = normalizeDrawingCode(sheet.code);
    return key && !incomingSheetKeys.has(key);
  });

  // 5. Documents (non-destructive merge preserving existing notes & absent docs)
  const existingDocByCode = new Map<string, DocumentImport>();
  for (const doc of currentState.documents) {
    const key = doc.code.trim().toUpperCase();
    if (key) existingDocByCode.set(key, doc);
  }
  const incomingDocCodes = new Set<string>();
  const docsToInsert: DocumentImport[] = [];
  const docsToUpdate: DocumentImport[] = [];
  const docsUnchanged: DocumentImport[] = [];

  for (const incoming of parsed.parsedDocuments) {
    const key = incoming.code.trim().toUpperCase();
    if (!key) continue;
    incomingDocCodes.add(key);
    if (!options.importDocuments) continue;

    const existing = existingDocByCode.get(key);
    if (!existing) {
      docsToInsert.push(incoming);
      continue;
    }
    const mergedRelated = Array.from(
      new Set([
        ...(existing.relatedTasks ?? []).map((t) => t.trim().toUpperCase()),
        ...(incoming.relatedTasks ?? []).map((t) => t.trim().toUpperCase()),
      ].filter(Boolean)),
    ).sort();
    const existingRelatedSorted = (existing.relatedTasks ?? [])
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean)
      .sort();
    const mergedDoc: DocumentImport = {
      code: key,
      name: incoming.name || existing.name,
      discipline: incoming.discipline || existing.discipline,
      revision: incoming.revision || existing.revision,
      date: incoming.date ?? existing.date,
      status: incoming.status || existing.status,
      relatedTasks: mergedRelated,
      fileName: incoming.fileName || existing.fileName,
      note: existing.note?.trim() ? existing.note : incoming.note,
    };
    const isSame =
      mergedDoc.name === existing.name &&
      mergedDoc.discipline === existing.discipline &&
      mergedDoc.revision === existing.revision &&
      mergedDoc.date === existing.date &&
      mergedDoc.status === existing.status &&
      mergedDoc.fileName === existing.fileName &&
      mergedDoc.note === existing.note &&
      JSON.stringify(mergedRelated) === JSON.stringify(existingRelatedSorted);

    if (isSame) {
      docsUnchanged.push(existing);
    } else {
      docsToUpdate.push(mergedDoc);
    }
  }

  const docsMissingInRevit = currentState.documents.filter((doc) => {
    const key = doc.code.trim().toUpperCase();
    return key && !incomingDocCodes.has(key);
  });
  const docsToUpsert = [...docsToInsert, ...docsToUpdate];
  const nextDocuments = options.importDocuments
    ? mergeDocumentLists(currentState.documents, docsToUpsert).next
    : currentState.documents;

  return {
    options,
    projectCode: pkg.projectCode,
    snapshotSha256: pkg.snapshotSha256,
    profile: {
      hasChanges: profileMerge.changes.length > 0,
      changes: profileMerge.changes,
      nextProfile: profileMerge.nextProfile,
    },
    rooms: {
      toInsert: roomsToInsert,
      toUpdate: roomsToUpdate,
      unchanged: roomsUnchanged,
      missingInRevit: roomsMissingInRevit,
      upsertRooms: [...roomsToInsert, ...roomsToUpdate],
      nextRooms: Array.from(nextRoomsByCode.values()),
      diffs: {
        insert: roomInsertDiffs,
        update: roomUpdateDiffs,
        missing: roomsMissingInRevit.map((room) => ({
          code: room.code,
          name: room.name,
          floor: room.floor,
          areaSqm: room.areaSqm,
          changedFields: ['Revit paketinde yok (korundu)'],
        })),
      },
    },
    drawings: {
      toInsert: sheetsToInsert,
      toUpdate: sheetsToUpdate,
      unchanged: sheetsUnchanged,
      missingInRevit: sheetsMissingInRevit,
      pdfPendingCount,
      hotspotCount: totalHotspotCount,
      nextSheets: Array.from(nextSheetByCode.values()),
      diffs: {
        insert: sheetInsertDiffs,
        update: sheetUpdateDiffs,
        missing: sheetsMissingInRevit.map((sheet) => ({
          code: sheet.code,
          title: sheet.title,
          floor: sheet.floor,
          revision: sheet.revision,
          hotspotCount: sheet.roomHotspots.length,
          pdfPending: !sheet.storagePath?.trim(),
          changedFields: ['Revit paketinde yok (korundu)'],
        })),
      },
    },
    floorPlans: {
      incomingCount: parsed.sanitizedFloorPlans.length,
      addedKeys: addedFloorPlanKeys,
      updatedKeys: updatedFloorPlanKeys,
      nextFloorPlansByKey,
    },
    documents: {
      toInsert: docsToInsert,
      toUpdate: docsToUpdate,
      unchanged: docsUnchanged,
      missingInRevit: docsMissingInRevit,
      toUpsert: docsToUpsert,
      nextDocuments,
    },
    meta: {
      quantities: pkg.quantities,
      schedules: pkg.schedules ?? [],
      modelHealth: pkg.modelContext?.modelHealth ?? null,
      linkCount:
        pkg.modelContext?.links?.length ?? pkg.summary?.linkCount ?? 0,
      revitDiff: pkg.diff ?? null,
    },
  };
}

/**
 * Pure local-state applicator for offline/demo mode and unit tests.
 */
export function applyBimMergePlanToLocalState(
  currentState: BimWorkspaceSnapshot,
  plan: BimMergePlan,
): BimWorkspaceSnapshot {
  return {
    projectProfile: plan.options.importProfile
      ? plan.profile.nextProfile
      : currentState.projectProfile,
    rooms: plan.options.importRooms ? plan.rooms.nextRooms : currentState.rooms,
    drawings: plan.options.importDrawings
      ? plan.drawings.nextSheets
      : currentState.drawings,
    floorPlansByKey: plan.options.importFloorPlanSvgs
      ? plan.floorPlans.nextFloorPlansByKey
      : currentState.floorPlansByKey,
    documents: plan.options.importDocuments
      ? plan.documents.nextDocuments
      : currentState.documents,
  };
}

/**
 * RBAC-guarded selective applicator shared by both live Supabase and local flows.
 * Modules without write permission are cleanly marked `locked` and never executed.
 */
export async function applyBimMergePlanWithPermissions(
  plan: BimMergePlan,
  permissions: BimModulePermissions,
  handlers: {
    applyProfile: (nextProfile: ProjectProfile) => Promise<void>;
    applyRooms: (
      upsertRooms: RoomHandover[],
    ) => Promise<{ created: number; updated: number }>;
    applyDrawingsAndFloorPlans: (
      nextSheets: ProjectDrawingSheet[],
      nextFloorPlansByKey: Record<string, DrawingFloorPlanVector>,
    ) => Promise<void>;
    applyDocuments: (
      toUpsert: DocumentImport[],
    ) => Promise<{ created: number; updated: number }>;
  },
): Promise<BimApplyReport> {
  const skipped = (message: string): BimModuleApplyResult => ({
    status: 'skipped',
    created: 0,
    updated: 0,
    message,
  });
  const locked = (message: string): BimModuleApplyResult => ({
    status: 'locked',
    created: 0,
    updated: 0,
    message,
  });

  let profileResult: BimModuleApplyResult;
  if (!plan.options.importProfile) {
    profileResult = skipped('Seçim dışı bırakıldı.');
  } else if (!permissions.canWriteProfile) {
    profileResult = locked('Künye düzenleme yetkisi yok.');
  } else if (!plan.profile.hasChanges) {
    profileResult = skipped('Proje künyesinde değişiklik yok.');
  } else {
    try {
      await handlers.applyProfile(plan.profile.nextProfile);
      profileResult = {
        status: 'applied',
        created: 0,
        updated: plan.profile.changes.length,
        message: `${plan.profile.changes.length} künye alanı güncellendi.`,
      };
    } catch (cause) {
      profileResult = {
        status: 'error',
        created: 0,
        updated: 0,
        message:
          cause instanceof Error
            ? cause.message
            : 'Proje künyesi kaydedilemedi.',
      };
    }
  }

  let roomsResult: BimModuleApplyResult;
  if (!plan.options.importRooms) {
    roomsResult = skipped('Seçim dışı bırakıldı.');
  } else if (!permissions.canWriteRooms) {
    roomsResult = locked('Mahal düzenleme yetkisi yok.');
  } else if (plan.rooms.upsertRooms.length === 0) {
    roomsResult = skipped('Mahallerde değişiklik yok.');
  } else {
    try {
      const res = await handlers.applyRooms(plan.rooms.upsertRooms);
      roomsResult = {
        status: 'applied',
        created: res.created,
        updated: res.updated,
        message: `${res.created} yeni, ${res.updated} güncellendi (checklist ve eksikler korundu).`,
      };
    } catch (cause) {
      roomsResult = {
        status: 'error',
        created: 0,
        updated: 0,
        message:
          cause instanceof Error ? cause.message : 'Mahaller kaydedilemedi.',
      };
    }
  }

  let drawingsResult: BimModuleApplyResult;
  const wantsDrawings =
    plan.options.importDrawings || plan.options.importFloorPlanSvgs;
  const hasDrawingChanges =
    (plan.options.importDrawings &&
      (plan.drawings.toInsert.length > 0 ||
        plan.drawings.toUpdate.length > 0)) ||
    (plan.options.importFloorPlanSvgs &&
      (plan.floorPlans.addedKeys.length > 0 ||
        plan.floorPlans.updatedKeys.length > 0));
  if (!wantsDrawings) {
    drawingsResult = skipped('Seçim dışı bırakıldı.');
  } else if (!permissions.canWriteDrawings) {
    drawingsResult = locked('Pafta düzenleme yetkisi yok.');
  } else if (!hasDrawingChanges) {
    drawingsResult = skipped('Pafta ve kat planlarında değişiklik yok.');
  } else {
    try {
      await handlers.applyDrawingsAndFloorPlans(
        plan.drawings.nextSheets,
        plan.floorPlans.nextFloorPlansByKey,
      );
      const fpCount =
        plan.options.importFloorPlanSvgs
          ? plan.floorPlans.addedKeys.length +
            plan.floorPlans.updatedKeys.length
          : 0;
      drawingsResult = {
        status: 'applied',
        created: plan.drawings.toInsert.length,
        updated: plan.drawings.toUpdate.length,
        message: `${plan.drawings.toInsert.length} yeni pafta, ${plan.drawings.toUpdate.length} güncel, ${fpCount} vektör kat planı.`,
      };
    } catch (cause) {
      drawingsResult = {
        status: 'error',
        created: 0,
        updated: 0,
        message:
          cause instanceof Error
            ? cause.message
            : 'Paftalar ve kat planları kaydedilemedi.',
      };
    }
  }

  let documentsResult: BimModuleApplyResult;
  if (!plan.options.importDocuments) {
    documentsResult = skipped('Seçim dışı bırakıldı.');
  } else if (!permissions.canWriteDocuments) {
    documentsResult = locked('Belge düzenleme yetkisi yok.');
  } else if (plan.documents.toUpsert.length === 0) {
    documentsResult = skipped('Belge kütüğünde değişiklik yok.');
  } else {
    try {
      const res = await handlers.applyDocuments(plan.documents.toUpsert);
      documentsResult = {
        status: 'applied',
        created: res.created,
        updated: res.updated,
        message: `${res.created} yeni, ${res.updated} güncellendi.`,
      };
    } catch (cause) {
      documentsResult = {
        status: 'error',
        created: 0,
        updated: 0,
        message:
          cause instanceof Error ? cause.message : 'Belgeler kaydedilemedi.',
      };
    }
  }

  return {
    profile: profileResult,
    rooms: roomsResult,
    drawings: drawingsResult,
    documents: documentsResult,
    hasErrors:
      profileResult.status === 'error' ||
      roomsResult.status === 'error' ||
      drawingsResult.status === 'error' ||
      documentsResult.status === 'error',
  };
}
