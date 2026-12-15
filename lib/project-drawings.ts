import { resolvePublicAssetUrl } from './app-config.ts';
import type { FieldPhotoAttachment } from './room-handover.ts';

export const DRAWING_FLOORS = [
  '-01 FFL',
  '00 FFL',
  '01 FFL',
  '02 FFL',
  '03 FFL',
  'Kesit & Genel',
] as const;

export type DrawingFloor = (typeof DRAWING_FLOORS)[number];

export const DRAWING_FLOOR_LABELS: Record<DrawingFloor, string> = {
  '-01 FFL': 'Bodrum (-01 FFL)',
  '00 FFL': 'Zemin (00 FFL)',
  '01 FFL': '1. Kat (01 FFL)',
  '02 FFL': '2. Kat (02 FFL)',
  '03 FFL': '3. Kat / Çatı (03 FFL)',
  'Kesit & Genel': 'Kesit & Genel',
};

export const DRAWING_DISCIPLINES = [
  'Mimari',
  'Mutfak & Üretim',
  'Tavan (RCP)',
  'Mekanik & HVAC',
  'Elektrik & Yangın',
  'Diğer',
] as const;

export type DrawingDiscipline = (typeof DRAWING_DISCIPLINES)[number];

export type DrawingRoomHotspot = {
  roomCode: string;
  xPercent: number;
  yPercent: number;
  label?: string;
  roomName?: string;
};

export const DRAWING_PIN_CATEGORIES = [
  'Saha Notu',
  'Çakışma',
  'Revizyon Talebi',
  'Eksik / Punch',
] as const;

export type DrawingPinCategory = (typeof DRAWING_PIN_CATEGORIES)[number];

export type DrawingFieldPin = {
  id: string;
  xPercent: number;
  yPercent: number;
  title: string;
  note?: string;
  category?: string;
  roomCode?: string;
  author: string;
  createdAt: string;
  updatedAt?: string;
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string | null;
  photos?: FieldPhotoAttachment[];
  linkedKanbanCode?: string;
  linkedPunchId?: string;
};

export type DrawingRevisionEntry = {
  revision: string;
  storagePath: string;
  thumbStoragePath?: string;
  width?: number;
  height?: number;
  fileSizeKb?: number;
  sourcePdfName?: string;
  sourcePageNumber?: number;
  driveUrl?: string;
  uploadedBy: string;
  uploadedAt: string;
  note?: string;
};

export const REVIT_MAIN_CATEGORIES = [
  {
    id: '0_KEY PLANS',
    shortLabel: '0_KEY PLANS',
    label: '0_KEY PLANS · Anahtar & Şematik Planlar',
  },
  {
    id: '1_UP',
    shortLabel: '1_UP',
    label: '1_UP · Uygulama Projeleri',
  },
  {
    id: '3_DETAILS',
    shortLabel: '3_DETAILS',
    label: '3_DETAILS · Detay Projeleri',
  },
] as const;

export type ProjectDrawingSheet = {
  id: string;
  code: string;
  title: string;
  floor: DrawingFloor;
  discipline: DrawingDiscipline;
  revision: string;
  updatedAt: string;
  storagePath: string;
  thumbStoragePath?: string;
  width: number;
  height: number;
  fileSizeKb: number;
  sourcePdfName: string;
  sourcePageNumber: number;
  driveUrl?: string;
  isArchived?: boolean;
  sourceTag?: string;
  mainCategory?: string;
  subCategory?: string;
  roomHotspots: DrawingRoomHotspot[];
  pins: DrawingFieldPin[];
  revisions: DrawingRevisionEntry[];
};

export type ConvertedDrawingWebpPage = {
  pageNumber: number;
  fullBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  fullSizeKb: number;
  extractedHotspots?: DrawingRoomHotspot[];
  detectedSheetCode?: string;
  detectedTitle?: string;
  detectedRevision?: string;
  detectedFloor?: DrawingFloor;
  detectedDiscipline?: DrawingDiscipline;
};

export type PdfTextItemLike = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
};

export type PdfExtractedMetadata = {
  extractedHotspots: DrawingRoomHotspot[];
  detectedSheetCode?: string;
  detectedTitle?: string;
  detectedRevision?: string;
  detectedFloor?: DrawingFloor;
  detectedDiscipline?: DrawingDiscipline;
};

type PdfJsViewport = {
  width: number;
  height: number;
  transform?: number[];
};

type PdfJsRenderTask = {
  promise: Promise<void>;
};

type PdfJsTextContent = {
  items?: ReadonlyArray<PdfTextItemLike>;
};

type PdfJsPage = {
  getViewport: (params: { scale: number; rotation?: number }) => PdfJsViewport;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfJsViewport;
  }) => PdfJsRenderTask;
  getTextContent?: () => Promise<PdfJsTextContent>;
  cleanup?: () => void;
};

type PdfJsDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy?: () => Promise<void>;
};

type PdfJsLoadingTask = {
  promise: Promise<PdfJsDocument>;
};

type PdfJsModule = {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  getDocument: (params: {
    data: Uint8Array;
    isEvalSupported?: boolean;
    useWorkerFetch?: boolean;
  }) => PdfJsLoadingTask;
};

const PDFJS_MODULE_URL = resolvePublicAssetUrl('vendor/pdfjs/pdf.min.mjs');
const PDFJS_WORKER_URL = resolvePublicAssetUrl(
  'vendor/pdfjs/pdf.worker.min.mjs',
);

export function clampHotspotPercent(n: number): number {
  const safe = Number.isFinite(n) ? n : 50;
  const clamped = Math.min(99.5, Math.max(0.5, safe));
  return Math.round(clamped * 100) / 100;
}

export function normalizeDrawingCode(code: string): string {
  return String(code ?? '')
    .trim()
    .toUpperCase();
}

function parseIsoTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

function compareIsoTimestamps(
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  const msA = parseIsoTimestamp(a);
  const msB = parseIsoTimestamp(b);
  if (msA !== msB) return msA - msB;
  return String(a ?? '').localeCompare(String(b ?? ''));
}

function cloneHotspot(hotspot: DrawingRoomHotspot): DrawingRoomHotspot {
  return {
    ...hotspot,
    roomCode: hotspot.roomCode.trim().toUpperCase(),
    xPercent: clampHotspotPercent(hotspot.xPercent),
    yPercent: clampHotspotPercent(hotspot.yPercent),
  };
}

function clonePhotoAttachment(
  photo: FieldPhotoAttachment,
): FieldPhotoAttachment {
  return { ...photo };
}

function clonePin(pin: DrawingFieldPin): DrawingFieldPin {
  const cloned: DrawingFieldPin = {
    ...pin,
    xPercent: clampHotspotPercent(pin.xPercent),
    yPercent: clampHotspotPercent(pin.yPercent),
  };
  if (Array.isArray(pin.photos)) {
    cloned.photos = pin.photos
      .filter((photo) => Boolean(photo?.id))
      .map(clonePhotoAttachment);
  }
  return cloned;
}

function getPhotoSyncRank(photo: FieldPhotoAttachment): number {
  const hasUrl = Boolean(photo.driveUrl?.trim());
  if (photo.driveStatus === 'synced' && hasUrl) return 4;
  if (photo.driveStatus === 'synced') return 3;
  if (hasUrl) return 2;
  if (photo.driveStatus === 'local') return 1;
  return 0;
}

function mergePinPhotos(
  winnerPhotos?: FieldPhotoAttachment[],
  otherPhotos?: FieldPhotoAttachment[],
): FieldPhotoAttachment[] | undefined {
  const combined = [...(winnerPhotos ?? []), ...(otherPhotos ?? [])];
  if (combined.length === 0) return undefined;

  const byId = new Map<string, FieldPhotoAttachment>();
  for (const rawPhoto of combined) {
    const photoId = rawPhoto?.id?.trim();
    if (!photoId) continue;
    const photo: FieldPhotoAttachment = { ...rawPhoto, id: photoId };
    const existing = byId.get(photoId);
    if (!existing) {
      byId.set(photoId, photo);
      continue;
    }

    const preferCandidate =
      getPhotoSyncRank(photo) > getPhotoSyncRank(existing);
    const preferred = preferCandidate ? photo : existing;
    const fallback = preferCandidate ? existing : photo;

    byId.set(photoId, {
      ...fallback,
      ...preferred,
      id: photoId,
      dataUrl: preferred.dataUrl || fallback.dataUrl,
      caption: preferred.caption?.trim() ? preferred.caption : fallback.caption,
      driveFileId: preferred.driveFileId || fallback.driveFileId,
      driveUrl: preferred.driveUrl || fallback.driveUrl,
      driveFolderUrl: preferred.driveFolderUrl || fallback.driveFolderUrl,
      driveError:
        preferred.driveStatus === 'synced'
          ? undefined
          : (preferred.driveError ?? fallback.driveError),
    });
  }

  const merged = Array.from(byId.values());
  return merged.length > 0 ? merged : undefined;
}

function mergeDrawingRevisions(
  winnerRevs: DrawingRevisionEntry[],
  otherRevs: DrawingRevisionEntry[],
): DrawingRevisionEntry[] {
  const byPath = new Map<string, DrawingRevisionEntry>();
  const combined = [...winnerRevs, ...otherRevs];

  for (const rev of combined) {
    const pathKey = rev?.storagePath?.trim();
    if (!pathKey) continue;
    const existing = byPath.get(pathKey);
    if (!existing) {
      byPath.set(pathKey, { ...rev, storagePath: pathKey });
      continue;
    }

    const cmp = compareIsoTimestamps(rev.uploadedAt, existing.uploadedAt);
    const newer = cmp > 0 ? rev : existing;
    const older = cmp > 0 ? existing : rev;

    byPath.set(pathKey, {
      ...older,
      ...newer,
      storagePath: pathKey,
      thumbStoragePath: newer.thumbStoragePath || older.thumbStoragePath,
      driveUrl: newer.driveUrl || older.driveUrl,
      note: newer.note?.trim() ? newer.note : older.note,
      width: newer.width ?? older.width,
      height: newer.height ?? older.height,
      fileSizeKb: newer.fileSizeKb ?? older.fileSizeKb,
      sourcePdfName: newer.sourcePdfName || older.sourcePdfName,
      sourcePageNumber: newer.sourcePageNumber ?? older.sourcePageNumber,
    });
  }

  return Array.from(byPath.values()).sort((a, b) =>
    compareIsoTimestamps(b.uploadedAt, a.uploadedAt),
  );
}

function getPinEffectiveTimestamp(pin: DrawingFieldPin): string {
  return pin.updatedAt || pin.resolvedAt || pin.createdAt || '';
}

function mergeDrawingPins(
  winnerPins: DrawingFieldPin[],
  otherPins: DrawingFieldPin[],
): DrawingFieldPin[] {
  const byId = new Map<string, DrawingFieldPin>();

  for (const rawPin of [...winnerPins, ...otherPins]) {
    const pinId = rawPin?.id?.trim();
    if (!pinId) continue;
    const pin = clonePin({ ...rawPin, id: pinId });
    const existing = byId.get(pinId);
    if (!existing) {
      byId.set(pinId, pin);
      continue;
    }

    const cmp = compareIsoTimestamps(
      getPinEffectiveTimestamp(pin),
      getPinEffectiveTimestamp(existing),
    );

    let preferred: DrawingFieldPin;
    let fallback: DrawingFieldPin;
    let resolved: boolean;

    if (cmp > 0) {
      preferred = pin;
      fallback = existing;
      resolved = pin.resolved;
    } else if (cmp < 0) {
      preferred = existing;
      fallback = pin;
      resolved = existing.resolved;
    } else if (pin.resolved !== existing.resolved) {
      preferred = pin.resolved ? pin : existing;
      fallback = pin.resolved ? existing : pin;
      resolved = true;
    } else {
      preferred = existing;
      fallback = pin;
      resolved = existing.resolved;
    }

    const mergedPhotos = mergePinPhotos(preferred.photos, fallback.photos);
    const linkedKanbanCode =
      preferred.linkedKanbanCode?.trim() ||
      fallback.linkedKanbanCode?.trim() ||
      undefined;
    const linkedPunchId =
      preferred.linkedPunchId?.trim() ||
      fallback.linkedPunchId?.trim() ||
      undefined;

    const mergedPin: DrawingFieldPin = {
      ...fallback,
      ...preferred,
      resolved,
      note: preferred.note?.trim() ? preferred.note : fallback.note,
      roomCode: preferred.roomCode || fallback.roomCode,
    };

    if (mergedPhotos) {
      mergedPin.photos = mergedPhotos;
    } else {
      delete mergedPin.photos;
    }

    if (linkedKanbanCode) {
      mergedPin.linkedKanbanCode = linkedKanbanCode;
    } else {
      delete mergedPin.linkedKanbanCode;
    }

    if (linkedPunchId) {
      mergedPin.linkedPunchId = linkedPunchId;
    } else {
      delete mergedPin.linkedPunchId;
    }

    byId.set(pinId, mergedPin);
  }

  return Array.from(byId.values()).sort((a, b) =>
    compareIsoTimestamps(a.createdAt, b.createdAt),
  );
}

function mergeRoomHotspots(
  winnerHotspots: DrawingRoomHotspot[],
  otherHotspots: DrawingRoomHotspot[],
): DrawingRoomHotspot[] {
  const byRoom = new Map<string, DrawingRoomHotspot>();

  for (const rawHotspot of [...winnerHotspots, ...otherHotspots]) {
    const roomKey = rawHotspot?.roomCode?.trim().toUpperCase();
    if (!roomKey) continue;
    const hotspot = cloneHotspot({ ...rawHotspot, roomCode: roomKey });
    const existing = byRoom.get(roomKey);
    if (!existing) {
      byRoom.set(roomKey, hotspot);
      continue;
    }
    byRoom.set(roomKey, {
      ...hotspot,
      ...existing,
      label: existing.label?.trim() ? existing.label : hotspot.label,
      roomName: existing.roomName?.trim()
        ? existing.roomName
        : hotspot.roomName,
    });
  }

  return Array.from(byRoom.values());
}

function mergeSingleDrawingSheet(
  primary: ProjectDrawingSheet,
  secondary: ProjectDrawingSheet,
): ProjectDrawingSheet {
  const timeDiff = compareIsoTimestamps(secondary.updatedAt, primary.updatedAt);
  const winner = timeDiff > 0 ? secondary : primary;
  const other = timeDiff > 0 ? primary : secondary;

  const revisions = mergeDrawingRevisions(
    winner.revisions ?? [],
    other.revisions ?? [],
  );
  const pins = mergeDrawingPins(winner.pins ?? [], other.pins ?? []);
  const roomHotspots = mergeRoomHotspots(
    winner.roomHotspots ?? [],
    other.roomHotspots ?? [],
  );
  const isArchived =
    typeof winner.isArchived === 'boolean'
      ? winner.isArchived
      : other.isArchived;
  const sourceTag =
    winner.sourceTag?.trim() || other.sourceTag?.trim() || undefined;
  const mainCategory =
    winner.mainCategory?.trim() || other.mainCategory?.trim() || undefined;
  const subCategory =
    winner.subCategory?.trim() || other.subCategory?.trim() || undefined;

  const mergedSheet: ProjectDrawingSheet = {
    ...other,
    ...winner,
    code: winner.code.trim(),
    thumbStoragePath: winner.thumbStoragePath || other.thumbStoragePath,
    driveUrl: winner.driveUrl || other.driveUrl,
    revisions,
    pins,
    roomHotspots,
  };

  if (typeof isArchived === 'boolean') {
    mergedSheet.isArchived = isArchived;
  } else {
    delete mergedSheet.isArchived;
  }

  if (sourceTag) {
    mergedSheet.sourceTag = sourceTag;
  } else {
    delete mergedSheet.sourceTag;
  }

  if (mainCategory) {
    mergedSheet.mainCategory = mainCategory;
  } else {
    delete mergedSheet.mainCategory;
  }

  if (subCategory) {
    mergedSheet.subCategory = subCategory;
  } else {
    delete mergedSheet.subCategory;
  }

  return mergedSheet;
}

/**
 * Losslessly merges two ProjectDrawingSheet arrays by uppercase trimmed `code`.
 * Zero deletion: sheets present on either side are always retained.
 * For matching codes, keeps newer `updatedAt` sheet metadata and unions
 * revisions (by storagePath), pins (by id, keeping resolved updates), and roomHotspots (by uppercase roomCode).
 */
export function mergeProjectDrawings(
  primary: ProjectDrawingSheet[],
  secondary: ProjectDrawingSheet[],
): ProjectDrawingSheet[] {
  const orderedKeys: string[] = [];
  const byCode = new Map<string, ProjectDrawingSheet>();

  for (const sheet of primary) {
    const key = normalizeDrawingCode(sheet?.code);
    if (!key) continue;
    const existing = byCode.get(key);
    if (!existing) {
      orderedKeys.push(key);
      byCode.set(key, {
        ...sheet,
        code: sheet.code.trim(),
        roomHotspots: (sheet.roomHotspots ?? []).map(cloneHotspot),
        pins: (sheet.pins ?? []).map(clonePin),
        revisions: [...(sheet.revisions ?? [])],
      });
    } else {
      byCode.set(key, mergeSingleDrawingSheet(existing, sheet));
    }
  }

  for (const sheet of secondary) {
    const key = normalizeDrawingCode(sheet?.code);
    if (!key) continue;
    const existing = byCode.get(key);
    if (!existing) {
      orderedKeys.push(key);
      byCode.set(key, {
        ...sheet,
        code: sheet.code.trim(),
        roomHotspots: (sheet.roomHotspots ?? []).map(cloneHotspot),
        pins: (sheet.pins ?? []).map(clonePin),
        revisions: [...(sheet.revisions ?? [])],
      });
    } else {
      byCode.set(key, mergeSingleDrawingSheet(existing, sheet));
    }
  }

  return orderedKeys
    .map((key) => byCode.get(key))
    .filter((sheet): sheet is ProjectDrawingSheet => Boolean(sheet));
}

export function isLegacyDriveSeedSheet(sheet: ProjectDrawingSheet): boolean {
  return sheet.sourceTag === 'Drive Arşiv Seti';
}

export function isLocalPublicDrawingPath(
  storagePath: string | undefined,
): boolean {
  const trimmed = (storagePath ?? '').trim();
  return (
    trimmed.startsWith('demo-drawings/') ||
    trimmed.startsWith('/demo-drawings/') ||
    /^(?:https?:|data:|blob:)/i.test(trimmed)
  );
}

export function resolveDrawingAssetUrl(
  storagePath: string | undefined,
  signedUrls: Record<string, string>,
  basePathOverride?: string,
): string {
  const trimmed = (storagePath ?? '').trim();
  if (!trimmed) return '';
  if (signedUrls[trimmed]) return signedUrls[trimmed];
  if (isLocalPublicDrawingPath(trimmed)) {
    return resolvePublicAssetUrl(trimmed, basePathOverride);
  }
  return '';
}

export function findNearestRoomHotspot(
  hotspots: readonly DrawingRoomHotspot[],
  xPercent: number,
  yPercent: number,
  maxDistancePercent = 12,
): DrawingRoomHotspot | null {
  if (
    !hotspots.length ||
    !Number.isFinite(xPercent) ||
    !Number.isFinite(yPercent) ||
    !Number.isFinite(maxDistancePercent) ||
    maxDistancePercent < 0
  ) {
    return null;
  }

  let nearest: DrawingRoomHotspot | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const hotspot of hotspots) {
    if (!hotspot?.roomCode?.trim()) continue;
    if (
      !Number.isFinite(hotspot.xPercent) ||
      !Number.isFinite(hotspot.yPercent)
    ) {
      continue;
    }
    const dist = Math.hypot(
      hotspot.xPercent - xPercent,
      hotspot.yPercent - yPercent,
    );
    if (dist <= maxDistancePercent && dist < bestDistance) {
      bestDistance = dist;
      nearest = hotspot;
    }
  }

  return nearest;
}

const REVIT_SUBCATEGORY_MAP = {
  '000': {
    mainCategory: '0_KEY PLANS',
    subCategory: '000_CIRCULATION DIAGRAM',
  },
  '001': {
    mainCategory: '0_KEY PLANS',
    subCategory: '001_DEPARTMENT PLANS',
  },
  '002': {
    mainCategory: '0_KEY PLANS',
    subCategory: '002_RELATED ROOMS',
  },
  '003': {
    mainCategory: '0_KEY PLANS',
    subCategory: '003_HACCP PLANS',
  },
  '004': {
    mainCategory: '0_KEY PLANS',
    subCategory: '004_TEMPERATURE LEVELS',
  },
  '005': {
    mainCategory: '0_KEY PLANS',
    subCategory: '005_3D',
  },
  '006': {
    mainCategory: '0_KEY PLANS',
    subCategory: '006_FIRE ESCAPE PLAN',
  },
  '007': {
    mainCategory: '0_KEY PLANS',
    subCategory: '007_MECHANICAL PLAN',
  },
  '008': {
    mainCategory: '0_KEY PLANS',
    subCategory: '008_KITCHEN DIAGRAM',
  },
  '011': {
    mainCategory: '0_KEY PLANS',
    subCategory: '011_MATERIAL & FINISH TYPES',
  },
  '013': {
    mainCategory: '0_KEY PLANS',
    subCategory: '013_WALL OPENINGS',
  },
  '014': {
    mainCategory: '0_KEY PLANS',
    subCategory: '014_QUANTITIES',
  },
  '015': {
    mainCategory: '0_KEY PLANS',
    subCategory: '015_SYSTEM DETAILS',
  },
  '101': {
    mainCategory: '1_UP',
    subCategory: '101_FLOOR PLANS',
  },
  '102': {
    mainCategory: '1_UP',
    subCategory: '102_SECTIONS',
  },
  '103': {
    mainCategory: '1_UP',
    subCategory: '103_SITE PLAN',
  },
  '104': {
    mainCategory: '1_UP',
    subCategory: '104_CEILING PLANS',
  },
  '105': {
    mainCategory: '1_UP',
    subCategory: '105_ROOM LIST',
  },
  '106': {
    mainCategory: '1_UP',
    subCategory: '106_WALL PLANS',
  },
  '107': {
    mainCategory: '1_UP',
    subCategory: '107_DOOR TENDER PLANS',
  },
  '301': {
    mainCategory: '3_DETAILS',
    subCategory: '301_WET AREAS',
  },
  '302': {
    mainCategory: '3_DETAILS',
    subCategory: '302_ROOF & STRUCTURAL DETAILS',
  },
  '303': {
    mainCategory: '3_DETAILS',
    subCategory: '303_STAIR PLANS',
  },
} as const satisfies Record<
  string,
  { mainCategory: string; subCategory: string }
>;

export function inferRevitSheetGrouping(
  code: string,
  title = '',
): { mainCategory: string; subCategory: string } {
  const upperCode = normalizeDrawingCode(code);
  const upperTitle = String(title ?? '').toLocaleUpperCase('tr-TR');

  const tokenMatches = Array.from(
    upperCode.matchAll(/(?:^|[-_.\s])(\d{3})(?=$|[-_.\s])/g),
  )
    .map((match) => match[1])
    .filter((token): token is string => Boolean(token));

  for (const token of tokenMatches) {
    if (Object.prototype.hasOwnProperty.call(REVIT_SUBCATEGORY_MAP, token)) {
      const exact =
        REVIT_SUBCATEGORY_MAP[token as keyof typeof REVIT_SUBCATEGORY_MAP];
      return { ...exact };
    }
  }

  if (/^(?:HVAC|MEK)(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['007'] };
  }
  if (/^DAV(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['008'] };
  }
  if (/^SAFT(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['015'] };
  }
  if (/^MUT(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['008'] };
  }
  if (/^RCP(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['104'] };
  }
  if (/^(?:ELK|YNG)(?:[-_.\s]|$)/.test(upperCode)) {
    return { ...REVIT_SUBCATEGORY_MAP['006'] };
  }

  for (const token of tokenMatches) {
    if (token.startsWith('0')) {
      return {
        mainCategory: '0_KEY PLANS',
        subCategory: `${token}_KEY PLANS`,
      };
    }
    if (token.startsWith('1') || token.startsWith('2')) {
      return {
        mainCategory: '1_UP',
        subCategory: `${token}_APPLICATION PLANS`,
      };
    }
    if (token.startsWith('3')) {
      return {
        mainCategory: '3_DETAILS',
        subCategory: `${token}_DETAILS`,
      };
    }
  }

  if (/^0\d{2}/.test(upperCode)) {
    return {
      mainCategory: '0_KEY PLANS',
      subCategory: `${upperCode.slice(0, 3)}_KEY PLANS`,
    };
  }
  if (/^[12]\d{2}/.test(upperCode)) {
    return {
      mainCategory: '1_UP',
      subCategory: `${upperCode.slice(0, 3)}_APPLICATION PLANS`,
    };
  }
  if (/^3\d{2}/.test(upperCode)) {
    return {
      mainCategory: '3_DETAILS',
      subCategory: `${upperCode.slice(0, 3)}_DETAILS`,
    };
  }

  if (/CIRCULATION|GROSS\s*AREA/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['000'] };
  }
  if (/DEPARTMENT/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['001'] };
  }
  if (/RELATED\s*ROOMS/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['002'] };
  }
  if (/HACCP/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['003'] };
  }
  if (/TEMPERATURE/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['004'] };
  }
  if (/\b3D\b/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['005'] };
  }
  if (/FIRE\s*ESCAPE|YANGIN\s*KAÇIŞ/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['006'] };
  }
  if (/MECHANICAL|HVAC|HAVALANDIRMA/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['007'] };
  }
  if (/KITCHEN|MUTFAK|DAVLUMBAZ/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['008'] };
  }
  if (/CEILING|TAVAN|RCP/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['104'] };
  }
  if (/DOOR\s*TENDER|KAPI\s*İHALE/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['107'] };
  }
  if (/WALL\s*PLAN|DUVAR\s*PLANI/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['106'] };
  }
  if (/SITE\s*PLAN|VAZİYET/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['103'] };
  }
  if (/SECTION|KESİT/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['102'] };
  }
  if (/FLOOR\s*PLAN|MİMARİ\s*PLAN|KAT\s*PLANI/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['101'] };
  }
  if (/WET\s*AREA|ISLAK\s*HACİM/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['301'] };
  }
  if (/STAIR|MERDİVEN/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['303'] };
  }
  if (/ROOF|ÇATI|DETAY|DETAIL/.test(upperTitle)) {
    return { ...REVIT_SUBCATEGORY_MAP['302'] };
  }

  return {
    mainCategory: '1_UP',
    subCategory: '900_OTHER DRAWINGS',
  };
}

export function compareDrawingSheetCodes(a: string, b: string): number {
  return String(a ?? '')
    .trim()
    .localeCompare(String(b ?? '').trim(), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
}

export function inferDrawingFloorFromText(text: string): DrawingFloor {
  const upper = text.toLocaleUpperCase('tr-TR');
  if (
    /(?:^|[^A-Z0-9])-0?1(?:\s*FFL|\.\s*(?:FLOOR|KAT)|\s+(?:FLOOR|KAT)\b)|BODRUM|BASEMENT|\bB1\b/.test(
      upper,
    )
  ) {
    return '-01 FFL';
  }
  if (/\b00\s*FFL|\b00\.\s*(?:FLOOR|KAT)|ZEM[İI]N|GROUND\s*FLOOR/.test(upper)) {
    return '00 FFL';
  }
  if (
    /\b0?1\s*FFL|\b0?1\.\s*(?:FLOOR|KAT)|\bKAT\s*1\b|FIRST\s*FLOOR/.test(upper)
  ) {
    return '01 FFL';
  }
  if (
    /\b0?2\s*FFL|\b0?2\.\s*(?:FLOOR|KAT)|\bKAT\s*2\b|SECOND\s*FLOOR/.test(upper)
  ) {
    return '02 FFL';
  }
  if (
    /\b0?3\s*FFL|\b0?3\.\s*(?:FLOOR|KAT)|\bKAT\s*3\b|ÇATI|CATI|ROOF\b|THIRD\s*FLOOR|ADMINISTRATION\s*FLOOR|OF[İI]S\s*KATI/.test(
      upper,
    )
  ) {
    return '03 FFL';
  }
  if (
    /KES[İI]T|SECTION|VAZ[İI]YET|SITE\s*PLAN|SAFT|ŞAFT|SHAFT|DETAY|DETAIL|GENEL|DIAGRAM|CIRCULATION|GROSS\s*AREA|DEPARTMENT|RELATED\s*ROOMS|TEMPERATURE|QUANTITIES|ROOM\s*LIST|FACADE|\b3D\b|WET\s*AREA|STAIR/.test(
      upper,
    )
  ) {
    return 'Kesit & Genel';
  }
  return '00 FFL';
}

export function inferDrawingDisciplineFromText(
  text: string,
): DrawingDiscipline {
  const upper = text.toLocaleUpperCase('tr-TR');
  if (/RCP|TAVAN|ASMA|CEILING/.test(upper)) return 'Tavan (RCP)';
  if (/MUTFAK|EK[İI]PMAN|MUT-|KITCHEN/.test(upper)) return 'Mutfak & Üretim';
  if (
    /HVAC|HAVALANDIRMA|MEKAN[İI]K|MECHANICAL|DAVLUMBAZ|DAV-|SAFT|ŞAFT|SHAFT|DKP|MEK-/.test(
      upper,
    )
  ) {
    return 'Mekanik & HVAC';
  }
  if (
    /ELEKTR[İI]K|YANGIN|SPR[İI]NKLER|ELK-|YNG-|FIRE(?:\s*ESCAPE)?|ELECTRICAL|LIGHTING|AYDINLATMA/.test(
      upper,
    )
  ) {
    return 'Elektrik & Yangın';
  }
  if (
    /M[İI]MAR|MIM-|PLAN|KES[İI]T|SECTION|VAZ[İI]YET|ARCH|FLOOR\s*PLAN|WALL|DOOR\s*TENDER|WET\s*AREA|STAIR|SITE\s*PLAN|HACCP/.test(
      upper,
    )
  ) {
    return 'Mimari';
  }
  return 'Diğer';
}

export function inferDrawingCodeFromFilename(
  fileName: string,
  pageNumber = 1,
  totalPages = 1,
): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').trim();
  const revitPrefixMatch =
    /^\s*(\d{3}-\d{2,3}(?:-[A-Z0-9]+)?)\s*(?:-\s|$)/i.exec(withoutExt);
  if (revitPrefixMatch?.[1]) {
    const base = revitPrefixMatch[1].toUpperCase();
    if (totalPages <= 1) return base;
    return `${base}-${String(pageNumber).padStart(2, '0')}`;
  }

  const stem = withoutExt
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const base = stem || 'PAFTA';
  if (totalPages <= 1) return base;
  return `${base}-${String(pageNumber).padStart(2, '0')}`;
}

function projectPdfTextItemToPercent(
  item: PdfTextItemLike,
  viewportWidth: number,
  viewportHeight: number,
  viewportTransform?: number[],
): { xPercent: number; yPercent: number } | null {
  if (
    viewportWidth <= 0 ||
    viewportHeight <= 0 ||
    !Array.isArray(item.transform) ||
    item.transform.length < 6
  ) {
    return null;
  }
  const tx = item.transform[4];
  const ty = item.transform[5];
  if (
    typeof tx !== 'number' ||
    typeof ty !== 'number' ||
    !Number.isFinite(tx) ||
    !Number.isFinite(ty)
  ) {
    return null;
  }

  let vx: number;
  let vy: number;
  if (
    Array.isArray(viewportTransform) &&
    viewportTransform.length >= 6 &&
    viewportTransform
      .slice(0, 6)
      .every((n) => typeof n === 'number' && Number.isFinite(n))
  ) {
    const a = viewportTransform[0] ?? 1;
    const b = viewportTransform[1] ?? 0;
    const c = viewportTransform[2] ?? 0;
    const d = viewportTransform[3] ?? 1;
    const e = viewportTransform[4] ?? 0;
    const f = viewportTransform[5] ?? 0;
    vx = a * tx + c * ty + e;
    vy = b * tx + d * ty + f;
  } else {
    vx = tx;
    vy = viewportHeight - ty;
  }

  return {
    xPercent: clampHotspotPercent((vx / viewportWidth) * 100),
    yPercent: clampHotspotPercent((vy / viewportHeight) * 100),
  };
}

function isTitleblockCoord(
  coords: { xPercent: number; yPercent: number } | null,
): boolean {
  if (!coords) return false;
  return (
    coords.xPercent >= 65 ||
    coords.yPercent >= 78 ||
    (coords.xPercent >= 52 && coords.yPercent >= 65)
  );
}

function hasExplicitFloorSignal(text: string): boolean {
  const upper = text.toLocaleUpperCase('tr-TR');
  return /(?:^|[^A-Z0-9])-0?1(?:\s*FFL|\.\s*(?:FLOOR|KAT)|\s+(?:FLOOR|KAT)\b)|BODRUM|BASEMENT|\bB1\b|\b00\s*FFL|\b00\.\s*(?:FLOOR|KAT)|ZEM[İI]N|GROUND\s*FLOOR|\b0?1\s*FFL|\b0?1\.\s*(?:FLOOR|KAT)|\bKAT\s*1\b|FIRST\s*FLOOR|\b0?2\s*FFL|\b0?2\.\s*(?:FLOOR|KAT)|\bKAT\s*2\b|SECOND\s*FLOOR|\b0?3\s*FFL|\b0?3\.\s*(?:FLOOR|KAT)|\bKAT\s*3\b|ÇATI|CATI|ROOF\b|THIRD\s*FLOOR|ADMINISTRATION\s*FLOOR|OF[İI]S\s*KATI|KES[İI]T|SECTION|VAZ[İI]YET|SITE\s*PLAN|SAFT|ŞAFT|SHAFT|DETAY|DETAIL|GENEL/.test(
    upper,
  );
}

function extractSheetCodeFromText(
  text: string,
  allowNumericSheetCode = false,
): string | undefined {
  const primaryRegex =
    /\b((?:MIM|MUT|RCP|HVAC|DAV|ELK|SAFT|ŞAFT|ARC|KES|DET|PLN)-[A-Z0-9]+(?:-[A-Z0-9]+)*)\b/gi;
  for (const match of text.matchAll(primaryRegex)) {
    const candidate = match[1];
    if (candidate && /\d/.test(candidate)) {
      return candidate.replace(/ŞAFT/gi, 'SAFT').toUpperCase();
    }
  }

  const secondaryRegex = /\b((?:MEK|YNG|[AMESP])-\d{2,4}(?:-[A-Z0-9]+)*)\b/gi;
  for (const match of text.matchAll(secondaryRegex)) {
    const candidate = match[1];
    if (candidate && /\d/.test(candidate)) {
      return candidate.toUpperCase();
    }
  }

  if (allowNumericSheetCode) {
    const numericSheetRegex = /\b((?:0\d{2}|1\d{2}|3\d{2})-\d{2,3})\b/g;
    for (const match of text.matchAll(numericSheetRegex)) {
      const candidate = match[1];
      if (candidate) {
        return candidate.toUpperCase();
      }
    }
  }

  return undefined;
}

function extractRevisionFromText(text: string): string | undefined {
  const revMatch = /\bREV(?:\.|İZYON|ISION)?\s*[:#-]?\s*(\d{1,3})\b/i.exec(
    text,
  );
  if (revMatch?.[1]) {
    const digits = revMatch[1].trim();
    return `Rev.${digits.padStart(2, '0')}`;
  }

  const isoMatch = /\b([CP]\d{2})(?!\/)\b/i.exec(text);
  if (isoMatch?.[1]) {
    return isoMatch[1].toUpperCase();
  }

  return undefined;
}

export function extractMetadataAndHotspotsFromPdfTextItems(
  items: ReadonlyArray<PdfTextItemLike>,
  viewportWidth: number,
  viewportHeight: number,
  viewportTransform?: number[],
): PdfExtractedMetadata {
  type NormalizedEntry = {
    trimmed: string;
    coords: { xPercent: number; yPercent: number } | null;
    inTitleblock: boolean;
  };

  const entries: NormalizedEntry[] = [];
  for (const item of items) {
    const trimmed = typeof item?.str === 'string' ? item.str.trim() : '';
    if (!trimmed) continue;
    const coords = projectPdfTextItemToPercent(
      item,
      viewportWidth,
      viewportHeight,
      viewportTransform,
    );
    entries.push({
      trimmed,
      coords,
      inTitleblock: isTitleblockCoord(coords),
    });
  }

  const extractedHotspots: DrawingRoomHotspot[] = [];
  const seenRoomCodes = new Set<string>();

  const recordHotspot = (
    rawCode: string,
    coords: { xPercent: number; yPercent: number } | null,
  ) => {
    const roomCode = rawCode.trim().toUpperCase();
    if (!roomCode || seenRoomCodes.has(roomCode)) return;
    seenRoomCodes.add(roomCode);
    extractedHotspots.push({
      roomCode,
      xPercent: coords?.xPercent ?? 50,
      yPercent: coords?.yPercent ?? 50,
    });
  };

  const fullRoomRegex =
    /(?<![A-Z0-9])([A-Z]{2,5}\/\d{2,4}\/\d{2,4}|(?:M|ODA)-\d{2,4})(?![A-Z0-9])/gi;
  const partialRoomTailRegex =
    /[A-Z]{2,5}(?:\s*\/\s*\d{0,4}(?:\s*\/\s*\d{0,3})?)?$/i;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry) continue;

    for (const match of entry.trimmed.matchAll(fullRoomRegex)) {
      if (match[1]) {
        recordHotspot(match[1], entry.coords);
      }
    }

    const tailMatch = partialRoomTailRegex.exec(entry.trimmed);
    if (!tailMatch) continue;

    let combined = tailMatch[0].replace(/\s+/g, '');
    for (
      let offset = 1;
      offset <= 4 && i + offset < entries.length;
      offset += 1
    ) {
      const nextEntry = entries[i + offset];
      if (!nextEntry) break;
      if (
        entry.coords &&
        nextEntry.coords &&
        Math.hypot(
          nextEntry.coords.xPercent - entry.coords.xPercent,
          nextEntry.coords.yPercent - entry.coords.yPercent,
        ) > 25
      ) {
        break;
      }

      combined += nextEntry.trimmed.replace(/\s+/g, '');
      if (combined.length > 24) break;

      const splitMatch =
        /(?<![A-Z0-9])([A-Z]{2,5}\/\d{2,4}\/\d{2,4})(?!\d)/i.exec(combined);
      if (splitMatch?.[1]) {
        recordHotspot(splitMatch[1], entry.coords);
        break;
      }
    }
  }

  if (entries.length === 0) {
    return { extractedHotspots };
  }

  const titleblockEntries = entries.filter((entry) => entry.inTitleblock);
  const titleblockText = titleblockEntries
    .map((entry) => entry.trimmed)
    .join(' ');
  const fullText = entries.map((entry) => entry.trimmed).join(' ');

  let detectedSheetCode: string | undefined;
  for (const candidatePool of [titleblockEntries, entries]) {
    for (const entry of candidatePool) {
      const found = extractSheetCodeFromText(entry.trimmed);
      if (found) {
        detectedSheetCode = found;
        break;
      }
    }
    if (detectedSheetCode) break;
  }
  if (!detectedSheetCode) {
    detectedSheetCode =
      extractSheetCodeFromText(titleblockText) ??
      extractSheetCodeFromText(fullText);
  }
  if (!detectedSheetCode) {
    for (const entry of titleblockEntries) {
      const found = extractSheetCodeFromText(entry.trimmed, true);
      if (found) {
        detectedSheetCode = found;
        break;
      }
    }
    if (!detectedSheetCode) {
      detectedSheetCode = extractSheetCodeFromText(titleblockText, true);
    }
  }

  const detectedRevision =
    extractRevisionFromText(titleblockText) ??
    extractRevisionFromText(fullText);

  const titleKeywordRegex =
    /PLAN|KES[İI]T|TAVAN|MUTFAK|HAVALANDIRMA|DAVLUMBAZ|ELEKTR[İI]K|YANGIN|ŞAFT|SAFT|VAZ[İI]YET|DETAY|CEILING|SECTION|FLOOR|KITCHEN|HVAC|EXHAUST|WALL|DOOR|WET\s*AREA|STAIR|HACCP|CIRCULATION|DEPARTMENT|QUANTITIES|FACADE|LIGHTING|MECHANICAL|FIRE/i;
  const titleNoiseRegex =
    /^(?:[A-Z]{2,5}\/\d{2,4}\/\d{2,4}|(?:M|ODA)-\d{2,4}|REV(?:\.|İZYON)?\s*\d+|C\d{2}|P\d{2}|ÖLÇEK|SCALE|TARİH|DATE|\d+[/:]\d+|[\d.,×x\s/%+-]+)$/i;

  let detectedTitle: string | undefined;
  for (const candidatePool of [titleblockEntries, entries]) {
    for (const entry of candidatePool) {
      const clean = entry.trimmed.replace(/\s+/g, ' ');
      if (clean.length < 6 || clean.length > 110) continue;
      if (titleNoiseRegex.test(clean)) continue;
      if (detectedSheetCode && clean.toUpperCase() === detectedSheetCode) {
        continue;
      }
      if (titleKeywordRegex.test(clean)) {
        detectedTitle = clean;
        break;
      }
    }
    if (detectedTitle) break;
  }

  const floorPriorityText = [detectedTitle, titleblockText]
    .filter(Boolean)
    .join(' ');
  const detectedFloor = hasExplicitFloorSignal(floorPriorityText)
    ? inferDrawingFloorFromText(floorPriorityText)
    : inferDrawingFloorFromText(fullText);

  const disciplinePriorityText = [
    detectedSheetCode,
    detectedTitle,
    titleblockText,
  ]
    .filter(Boolean)
    .join(' ');
  const priorityDiscipline = inferDrawingDisciplineFromText(
    disciplinePriorityText,
  );
  const detectedDiscipline =
    priorityDiscipline !== 'Diğer'
      ? priorityDiscipline
      : inferDrawingDisciplineFromText(fullText);

  return {
    extractedHotspots,
    detectedSheetCode,
    detectedTitle,
    detectedRevision,
    detectedFloor,
    detectedDiscipline,
  };
}

function canvasToWebpBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            resolve(pngBlob);
          } else {
            reject(new Error('Pafta görseli WebP formatına dönüştürülemedi.'));
          }
        }, 'image/png');
      },
      'image/webp',
      quality,
    );
  });
}

function createThumbnailCanvas(
  sourceCanvas: HTMLCanvasElement,
  thumbDimension: number,
): HTMLCanvasElement {
  const srcWidth = sourceCanvas.width;
  const srcHeight = sourceCanvas.height;
  const scale = Math.min(1, thumbDimension / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = targetWidth;
  thumbCanvas.height = targetHeight;
  const ctx = thumbCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, targetWidth, targetHeight);
  }
  return thumbCanvas;
}

function loadImageFromObjectUrl(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel dosyası çözümlenemedi.'));
    img.src = objectUrl;
  });
}

async function convertImageToDrawingWebpPage(
  file: File,
  maxDimension: number,
  thumbDimension: number,
  quality: number,
  onPageProgress?: (done: number, total: number) => void,
): Promise<ConvertedDrawingWebpPage[]> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromObjectUrl(objectUrl);
    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Görsel boyutları okunamadı.');
    }

    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tarayıcı 2D çizim alanı oluşturulamadı.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const fullBlob = await canvasToWebpBlob(canvas, quality);
    const thumbCanvas = createThumbnailCanvas(canvas, thumbDimension);
    const thumbBlob = await canvasToWebpBlob(thumbCanvas, 0.78);

    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
    canvas.width = 0;
    canvas.height = 0;

    onPageProgress?.(1, 1);

    return [
      {
        pageNumber: 1,
        fullBlob,
        thumbBlob,
        width,
        height,
        fullSizeKb: Math.max(1, Math.round(fullBlob.size / 1024)),
      },
    ];
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function loadSelfHostedPdfJs(): Promise<PdfJsModule> {
  const loaded = (await import(
    /* @vite-ignore */ PDFJS_MODULE_URL
  )) as PdfJsModule;
  if (!loaded || typeof loaded.getDocument !== 'function') {
    throw new Error(`PDF işleme modülü (${PDFJS_MODULE_URL}) yüklenemedi.`);
  }
  loaded.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
  return loaded;
}

export async function convertFileToDrawingWebpPages(
  file: File,
  options?: {
    maxDimension?: number;
    thumbDimension?: number;
    quality?: number;
    onPageProgress?: (done: number, total: number) => void;
  },
): Promise<ConvertedDrawingWebpPage[]> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new Error('Çizim dönüştürme yalnızca tarayıcı ortamında çalışır.');
  }

  const maxDimension = options?.maxDimension ?? 3200;
  const thumbDimension = options?.thumbDimension ?? 560;
  const quality = options?.quality ?? 0.82;

  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isImage =
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);

  if (!isPdf && !isImage) {
    throw new Error(
      `Desteklenmeyen dosya türü: ${file.name}. PDF, PNG, JPG veya WebP seçin.`,
    );
  }

  if (isImage) {
    return convertImageToDrawingWebpPage(
      file,
      maxDimension,
      thumbDimension,
      quality,
      options?.onPageProgress,
    );
  }

  const pdfjs = await loadSelfHostedPdfJs();
  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data,
    isEvalSupported: false,
    useWorkerFetch: false,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pages: ConvertedDrawingWebpPage[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const baseMax = Math.max(baseViewport.width, baseViewport.height);
      const scale = baseMax > 0 ? maxDimension / baseMax : 2;
      const viewport = page.getViewport({ scale });

      const width = Math.max(1, Math.round(viewport.width));
      const height = Math.max(1, Math.round(viewport.height));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error(`Sayfa ${pageNumber} için canvas bağlamı açılamadı.`);
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      let extractedHotspots: DrawingRoomHotspot[] | undefined;
      let detectedSheetCode: string | undefined;
      let detectedTitle: string | undefined;
      let detectedRevision: string | undefined;
      let detectedFloor: DrawingFloor | undefined;
      let detectedDiscipline: DrawingDiscipline | undefined;

      if (typeof page.getTextContent === 'function') {
        try {
          const textContent = await page.getTextContent();
          const rawItems = Array.isArray(textContent?.items)
            ? textContent.items
            : [];
          const extracted = extractMetadataAndHotspotsFromPdfTextItems(
            rawItems,
            viewport.width,
            viewport.height,
            viewport.transform,
          );
          if (extracted.extractedHotspots.length > 0) {
            extractedHotspots = extracted.extractedHotspots;
          }
          detectedSheetCode = extracted.detectedSheetCode;
          detectedTitle = extracted.detectedTitle;
          detectedRevision = extracted.detectedRevision;
          detectedFloor = extracted.detectedFloor;
          detectedDiscipline = extracted.detectedDiscipline;
        } catch {
          // Non-fatal: continue with rendered WebP even if PDF text extraction fails
        }
      }

      page.cleanup?.();

      const fullBlob = await canvasToWebpBlob(canvas, quality);
      const thumbCanvas = createThumbnailCanvas(canvas, thumbDimension);
      const thumbBlob = await canvasToWebpBlob(thumbCanvas, 0.78);

      thumbCanvas.width = 0;
      thumbCanvas.height = 0;
      canvas.width = 0;
      canvas.height = 0;

      pages.push({
        pageNumber,
        fullBlob,
        thumbBlob,
        width,
        height,
        fullSizeKb: Math.max(1, Math.round(fullBlob.size / 1024)),
        extractedHotspots,
        detectedSheetCode,
        detectedTitle,
        detectedRevision,
        detectedFloor,
        detectedDiscipline,
      });

      options?.onPageProgress?.(pageNumber, totalPages);
    }
  } finally {
    await pdfDoc.destroy?.();
  }

  return pages;
}
