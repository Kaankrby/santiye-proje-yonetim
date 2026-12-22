import { resolvePublicAssetUrl } from './app-config.ts';
import { extractScaleDenominatorFromText } from './drawing-measure.ts';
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
  pdfStoragePath?: string;
  pdfWidthMm?: number;
  pdfHeightMm?: number;
  scaleDenominator?: number;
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

export type DrawingFloorPlanKey = Exclude<DrawingFloor, 'Kesit & Genel'>;

export type DrawingRoomOverlay = {
  roomCode: string;
  roomName: string;
  regime: string;
  profile: string;
  areaSqm: number;
  labelXPercent: number;
  labelYPercent: number;
  polygonPercent: Array<[number, number]>;
};

export type DrawingFloorPlanVector = {
  id: string;
  floorKey: DrawingFloorPlanKey;
  floorLabel: string;
  levelIdStr: string;
  levelName: string;
  elevationMeters: number;
  width: number;
  height: number;
  pixelsPerMeter: number;
  worldWidthMeters: number;
  worldHeightMeters: number;
  calibratedMetersPerPercentX: number;
  calibratedMetersPerPercentY: number;
  svgContent: string;
  roomHotspots: DrawingRoomHotspot[];
  roomOverlays: DrawingRoomOverlay[];
};

export type ProjectDrawingsStatePayload = {
  schemaVersion: 2;
  sheets: ProjectDrawingSheet[];
  floorPlansByKey: Record<string, DrawingFloorPlanVector>;
};

export type ProjectDrawingSheet = {
  id: string;
  code: string;
  title: string;
  floor: DrawingFloor;
  floorPlanKey?: DrawingFloorPlanKey | '';
  discipline: DrawingDiscipline;
  revision: string;
  updatedAt: string;
  revitUniqueId?: string;
  storagePath: string;
  thumbStoragePath?: string;
  pdfStoragePath?: string;
  pdfWidthMm?: number;
  pdfHeightMm?: number;
  scaleDenominator?: number;
  calibratedMetersPerPercentX?: number;
  calibratedMetersPerPercentY?: number;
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
  vectorSvgPreview?: string;
  roomOverlays?: DrawingRoomOverlay[];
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
  pdfWidthMm?: number;
  pdfHeightMm?: number;
  detectedScaleDenominator?: number;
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
  detectedScaleDenominator?: number;
};

export type PdfJsViewport = {
  width: number;
  height: number;
  transform?: number[];
};

export type PdfJsRenderTask = {
  promise: Promise<void>;
  cancel?: () => void;
};

export type PdfJsTextContent = {
  items?: ReadonlyArray<PdfTextItemLike>;
};

export type PdfJsOperatorList = {
  fnArray: number[];
  argsArray: unknown[];
};

export type PdfJsPage = {
  getViewport: (params: { scale: number; rotation?: number }) => PdfJsViewport;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfJsViewport;
    transform?: number[];
    background?: string;
  }) => PdfJsRenderTask;
  getTextContent?: () => Promise<PdfJsTextContent>;
  getOperatorList?: () => Promise<PdfJsOperatorList>;
  cleanup?: () => void;
};

export type PdfJsDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy?: () => Promise<void>;
};

export type PdfJsLoadingTask = {
  promise: Promise<PdfJsDocument>;
};

export type PdfJsModule = {
  GlobalWorkerOptions: {
    workerSrc: string;
  };
  OPS?: Record<string, number>;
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
      pdfStoragePath: newer.pdfStoragePath || older.pdfStoragePath,
      pdfWidthMm: newer.pdfWidthMm ?? older.pdfWidthMm,
      pdfHeightMm: newer.pdfHeightMm ?? older.pdfHeightMm,
      scaleDenominator: newer.scaleDenominator ?? older.scaleDenominator,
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

  const winnerHasStorage = Boolean(winner.storagePath?.trim());
  const otherHasStorage = Boolean(other.storagePath?.trim());
  const storagePath =
    winner.storagePath?.trim() || other.storagePath?.trim() || '';
  const assetSource = winnerHasStorage
    ? winner
    : otherHasStorage
      ? other
      : winner;
  const floorPlanKey =
    winner.floorPlanKey || other.floorPlanKey || undefined;
  const revitUniqueId =
    winner.revitUniqueId?.trim() || other.revitUniqueId?.trim() || undefined;
  const vectorSvgPreview =
    winner.vectorSvgPreview?.trim() ||
    other.vectorSvgPreview?.trim() ||
    undefined;
  const roomOverlays =
    winner.roomOverlays && winner.roomOverlays.length > 0
      ? winner.roomOverlays.map((ov) => ({
          ...ov,
          polygonPercent: ov.polygonPercent.map(
            (pt) => [pt[0], pt[1]] as [number, number],
          ),
        }))
      : other.roomOverlays && other.roomOverlays.length > 0
        ? other.roomOverlays.map((ov) => ({
            ...ov,
            polygonPercent: ov.polygonPercent.map(
              (pt) => [pt[0], pt[1]] as [number, number],
            ),
          }))
        : undefined;

  const mergedSheet: ProjectDrawingSheet = {
    ...other,
    ...winner,
    code: winner.code.trim(),
    storagePath,
    width: assetSource.width || other.width || winner.width,
    height: assetSource.height || other.height || winner.height,
    fileSizeKb: assetSource.fileSizeKb ?? other.fileSizeKb ?? winner.fileSizeKb,
    thumbStoragePath: winner.thumbStoragePath || other.thumbStoragePath,
    pdfStoragePath: winner.pdfStoragePath || other.pdfStoragePath,
    pdfWidthMm: winner.pdfWidthMm ?? other.pdfWidthMm,
    pdfHeightMm: winner.pdfHeightMm ?? other.pdfHeightMm,
    scaleDenominator: winner.scaleDenominator ?? other.scaleDenominator,
    calibratedMetersPerPercentX:
      winner.calibratedMetersPerPercentX ?? other.calibratedMetersPerPercentX,
    calibratedMetersPerPercentY:
      winner.calibratedMetersPerPercentY ?? other.calibratedMetersPerPercentY,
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

  if (floorPlanKey) {
    mergedSheet.floorPlanKey = floorPlanKey;
  } else {
    delete mergedSheet.floorPlanKey;
  }

  if (revitUniqueId) {
    mergedSheet.revitUniqueId = revitUniqueId;
  } else {
    delete mergedSheet.revitUniqueId;
  }

  if (vectorSvgPreview) {
    mergedSheet.vectorSvgPreview = vectorSvgPreview;
  } else {
    delete mergedSheet.vectorSvgPreview;
  }

  if (roomOverlays) {
    mergedSheet.roomOverlays = roomOverlays;
  } else {
    delete mergedSheet.roomOverlays;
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

const VALID_FLOOR_PLAN_KEYS: ReadonlySet<string> = new Set([
  '-01 FFL',
  '00 FFL',
  '01 FFL',
  '02 FFL',
  '03 FFL',
]);

function cloneFloorPlanVector(
  plan: DrawingFloorPlanVector,
): DrawingFloorPlanVector {
  return {
    ...plan,
    roomHotspots: (plan.roomHotspots ?? []).map(cloneHotspot),
    roomOverlays: (plan.roomOverlays ?? []).map((ov) => ({
      ...ov,
      polygonPercent: ov.polygonPercent.map(
        (pt) => [pt[0], pt[1]] as [number, number],
      ),
    })),
  };
}

/**
 * Unpacks `project_app_state['project_drawings']` supporting both the legacy
 * plain array format (`ProjectDrawingSheet[]`) and the deduplicated v2 envelope
 * (`{ schemaVersion: 2, sheets, floorPlansByKey }`).
 */
export function unpackProjectDrawingsState(raw: unknown): {
  sheets: ProjectDrawingSheet[];
  floorPlansByKey: Record<string, DrawingFloorPlanVector>;
} {
  if (Array.isArray(raw)) {
    return {
      sheets: raw as ProjectDrawingSheet[],
      floorPlansByKey: {},
    };
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const sheets = Array.isArray(rec.sheets)
      ? (rec.sheets as ProjectDrawingSheet[])
      : [];
    const floorPlansByKey: Record<string, DrawingFloorPlanVector> = {};
    if (
      rec.floorPlansByKey &&
      typeof rec.floorPlansByKey === 'object' &&
      !Array.isArray(rec.floorPlansByKey)
    ) {
      for (const [key, value] of Object.entries(
        rec.floorPlansByKey as Record<string, unknown>,
      )) {
        if (
          !VALID_FLOOR_PLAN_KEYS.has(key) ||
          !value ||
          typeof value !== 'object' ||
          Array.isArray(value)
        ) {
          continue;
        }
        const plan = value as DrawingFloorPlanVector;
        if (typeof plan.svgContent === 'string' && plan.svgContent.trim()) {
          floorPlansByKey[key] = cloneFloorPlanVector({
            ...plan,
            floorKey: key as DrawingFloorPlanKey,
          });
        }
      }
    }
    return { sheets, floorPlansByKey };
  }
  return { sheets: [], floorPlansByKey: {} };
}

/**
 * Packs sheets and floor-plan SVGs for `project_app_state['project_drawings']`.
 * Strips redundant per-sheet `vectorSvgPreview` and `roomOverlays` whenever the
 * sheet's `floorPlanKey` already lives in `floorPlansByKey`, keeping payload size
 * small even when many sheets share one floor.
 */
export function packProjectDrawingsState(
  sheets: ProjectDrawingSheet[],
  floorPlansByKey: Record<string, DrawingFloorPlanVector>,
): ProjectDrawingSheet[] | ProjectDrawingsStatePayload {
  const cleanFloorPlans: Record<string, DrawingFloorPlanVector> = {};
  for (const [key, plan] of Object.entries(floorPlansByKey ?? {})) {
    if (plan && typeof plan.svgContent === 'string' && plan.svgContent.trim()) {
      cleanFloorPlans[key] = cloneFloorPlanVector(plan);
    }
  }
  const hasFloorPlans = Object.keys(cleanFloorPlans).length > 0;
  if (!hasFloorPlans) {
    return sheets;
  }
  const dedupedSheets = sheets.map((sheet) => {
    const key = sheet.floorPlanKey?.trim();
    if (!key || !cleanFloorPlans[key]) {
      return sheet;
    }
    if (
      sheet.vectorSvgPreview === undefined &&
      sheet.roomOverlays === undefined
    ) {
      return sheet;
    }
    const copy: ProjectDrawingSheet = { ...sheet };
    delete copy.vectorSvgPreview;
    delete copy.roomOverlays;
    return copy;
  });
  return {
    schemaVersion: 2,
    sheets: dedupedSheets,
    floorPlansByKey: cleanFloorPlans,
  };
}

/**
 * Zero-deletion union of floor-plan SVG dictionaries by floorKey.
 * Entries in `primary` win over `secondary` for matching keys.
 */
export function mergeFloorPlansByKey(
  primary: Record<string, DrawingFloorPlanVector>,
  secondary: Record<string, DrawingFloorPlanVector>,
): Record<string, DrawingFloorPlanVector> {
  const merged: Record<string, DrawingFloorPlanVector> = {};
  for (const [key, plan] of Object.entries(secondary ?? {})) {
    if (plan && typeof plan.svgContent === 'string' && plan.svgContent.trim()) {
      merged[key] = cloneFloorPlanVector(plan);
    }
  }
  for (const [key, plan] of Object.entries(primary ?? {})) {
    if (plan && typeof plan.svgContent === 'string' && plan.svgContent.trim()) {
      merged[key] = cloneFloorPlanVector(plan);
    }
  }
  return merged;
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

export function isDemoDrawingSheet(
  sheet: Pick<ProjectDrawingSheet, 'id' | 'storagePath'>,
): boolean {
  const id = String(sheet?.id ?? '').trim();
  const storagePath = String(sheet?.storagePath ?? '').trim();
  return id.startsWith('demo-sheet-') || isLocalPublicDrawingPath(storagePath);
}

export function stripDemoDrawingSheets(
  sheets: readonly ProjectDrawingSheet[],
): ProjectDrawingSheet[] {
  return sheets.filter((sheet) => Boolean(sheet) && !isDemoDrawingSheet(sheet));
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

  const detectedScaleDenominator =
    extractScaleDenominatorFromText(titleblockText) ??
    extractScaleDenominatorFromText(fullText);

  return {
    extractedHotspots,
    detectedSheetCode,
    detectedTitle,
    detectedRevision,
    detectedFloor,
    detectedDiscipline,
    detectedScaleDenominator,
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

export async function loadSelfHostedPdfJs(): Promise<PdfJsModule> {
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
      const pdfWidthMm =
        baseViewport.width > 0
          ? Math.round(((baseViewport.width * 25.4) / 72) * 100) / 100
          : undefined;
      const pdfHeightMm =
        baseViewport.height > 0
          ? Math.round(((baseViewport.height * 25.4) / 72) * 100) / 100
          : undefined;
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
      let detectedScaleDenominator: number | undefined;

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
          detectedScaleDenominator = extracted.detectedScaleDenominator;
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
        pdfWidthMm,
        pdfHeightMm,
        detectedScaleDenominator,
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

export const DRAWING_CATALOG_SCHEMA_VERSION = 1;

export type DrawingCatalogManifest = {
  schemaVersion: number;
  projectCode?: string;
  exportedAt: string;
  sourceTag?: string;
  sheets: ProjectDrawingSheet[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function readFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function makeDeterministicDrawingSheetId(code: string): string {
  const slug = normalizeDrawingCode(code)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `sheet-${slug || 'pafta'}`;
}

function cloneDrawingSheetForManifest(
  sheet: ProjectDrawingSheet,
): ProjectDrawingSheet {
  const cloned: ProjectDrawingSheet = {
    id: sheet.id.trim(),
    code: sheet.code.trim(),
    title: sheet.title.trim(),
    floor: sheet.floor,
    discipline: sheet.discipline,
    revision: sheet.revision.trim(),
    updatedAt: sheet.updatedAt,
    storagePath: sheet.storagePath.trim(),
    width: sheet.width,
    height: sheet.height,
    fileSizeKb: sheet.fileSizeKb,
    sourcePdfName: sheet.sourcePdfName,
    sourcePageNumber: sheet.sourcePageNumber,
    roomHotspots: (sheet.roomHotspots ?? []).map(cloneHotspot),
    pins: (sheet.pins ?? []).map(clonePin),
    revisions: (sheet.revisions ?? []).map((rev) => ({ ...rev })),
  };

  if (sheet.thumbStoragePath?.trim()) {
    cloned.thumbStoragePath = sheet.thumbStoragePath.trim();
  }
  if (sheet.pdfStoragePath?.trim()) {
    cloned.pdfStoragePath = sheet.pdfStoragePath.trim();
  }
  if (
    typeof sheet.pdfWidthMm === 'number' &&
    Number.isFinite(sheet.pdfWidthMm) &&
    sheet.pdfWidthMm > 0
  ) {
    cloned.pdfWidthMm = sheet.pdfWidthMm;
  }
  if (
    typeof sheet.pdfHeightMm === 'number' &&
    Number.isFinite(sheet.pdfHeightMm) &&
    sheet.pdfHeightMm > 0
  ) {
    cloned.pdfHeightMm = sheet.pdfHeightMm;
  }
  if (
    typeof sheet.scaleDenominator === 'number' &&
    Number.isFinite(sheet.scaleDenominator) &&
    sheet.scaleDenominator > 0
  ) {
    cloned.scaleDenominator = sheet.scaleDenominator;
  }
  if (
    typeof sheet.calibratedMetersPerPercentX === 'number' &&
    Number.isFinite(sheet.calibratedMetersPerPercentX) &&
    sheet.calibratedMetersPerPercentX > 0
  ) {
    cloned.calibratedMetersPerPercentX = sheet.calibratedMetersPerPercentX;
  }
  if (
    typeof sheet.calibratedMetersPerPercentY === 'number' &&
    Number.isFinite(sheet.calibratedMetersPerPercentY) &&
    sheet.calibratedMetersPerPercentY > 0
  ) {
    cloned.calibratedMetersPerPercentY = sheet.calibratedMetersPerPercentY;
  }
  if (sheet.driveUrl?.trim()) {
    cloned.driveUrl = sheet.driveUrl.trim();
  }
  if (typeof sheet.isArchived === 'boolean') {
    cloned.isArchived = sheet.isArchived;
  }
  if (sheet.sourceTag?.trim()) {
    cloned.sourceTag = sheet.sourceTag.trim();
  }
  if (sheet.mainCategory?.trim()) {
    cloned.mainCategory = sheet.mainCategory.trim();
  }
  if (sheet.subCategory?.trim()) {
    cloned.subCategory = sheet.subCategory.trim();
  }
  if (sheet.floorPlanKey?.trim()) {
    cloned.floorPlanKey = sheet.floorPlanKey.trim() as DrawingFloorPlanKey;
  }
  if (sheet.revitUniqueId?.trim()) {
    cloned.revitUniqueId = sheet.revitUniqueId.trim();
  }
  if (sheet.vectorSvgPreview?.trim()) {
    cloned.vectorSvgPreview = sheet.vectorSvgPreview.trim();
  }
  if (sheet.roomOverlays && sheet.roomOverlays.length > 0) {
    cloned.roomOverlays = sheet.roomOverlays.map((ov) => ({
      ...ov,
      polygonPercent: ov.polygonPercent.map(
        (pt) => [pt[0], pt[1]] as [number, number],
      ),
    }));
  }

  return cloned;
}

export function serializeDrawingCatalogManifest(
  sheets: readonly ProjectDrawingSheet[],
  projectCode?: string,
): string {
  const normalizedSheets = sheets.map(cloneDrawingSheetForManifest);
  const cleanProjectCode = readNonEmptyString(projectCode);

  const uniqueSourceTags = new Set(
    normalizedSheets
      .map((sheet) => sheet.sourceTag?.trim())
      .filter((tag): tag is string => Boolean(tag)),
  );
  const sharedSourceTag =
    uniqueSourceTags.size === 1 &&
    normalizedSheets.every((sheet) => Boolean(sheet.sourceTag?.trim()))
      ? Array.from(uniqueSourceTags)[0]
      : undefined;

  const manifest: DrawingCatalogManifest = {
    schemaVersion: DRAWING_CATALOG_SCHEMA_VERSION,
    ...(cleanProjectCode ? { projectCode: cleanProjectCode } : {}),
    exportedAt: new Date().toISOString(),
    ...(sharedSourceTag ? { sourceTag: sharedSourceTag } : {}),
    sheets: normalizedSheets,
  };

  return JSON.stringify(manifest, null, 2);
}

function parseManifestPhoto(
  raw: unknown,
  fallbackAuthor: string,
  fallbackAddedAt: string,
): FieldPhotoAttachment | null {
  if (!isRecord(raw)) return null;
  const id = readNonEmptyString(raw.id);
  if (!id) return null;

  const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl.trim() : '';
  const driveUrl = readNonEmptyString(raw.driveUrl);
  if (!dataUrl && !driveUrl) return null;

  const photo: FieldPhotoAttachment = {
    id,
    dataUrl,
    caption: typeof raw.caption === 'string' ? raw.caption.trim() : '',
    addedBy: readNonEmptyString(raw.addedBy) ?? fallbackAuthor,
    addedAt: readNonEmptyString(raw.addedAt) ?? fallbackAddedAt,
  };

  const driveFileId = readNonEmptyString(raw.driveFileId);
  if (driveFileId) photo.driveFileId = driveFileId;
  if (driveUrl) photo.driveUrl = driveUrl;
  const driveFolderUrl = readNonEmptyString(raw.driveFolderUrl);
  if (driveFolderUrl) photo.driveFolderUrl = driveFolderUrl;
  if (
    raw.driveStatus === 'synced' ||
    raw.driveStatus === 'local' ||
    raw.driveStatus === 'failed'
  ) {
    photo.driveStatus = raw.driveStatus;
  }
  const driveError = readNonEmptyString(raw.driveError);
  if (driveError) photo.driveError = driveError;

  return photo;
}

function parseManifestHotspots(
  raw: unknown,
  sheetCode: string,
  warnings: string[],
): DrawingRoomHotspot[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    warnings.push(
      `${sheetCode}: roomHotspots alanı dizi olmadığı için yok sayıldı.`,
    );
    return [];
  }

  const byRoom = new Map<string, DrawingRoomHotspot>();
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!isRecord(entry)) {
      warnings.push(
        `${sheetCode}: Geçersiz mahal etiketi (#${i + 1}) atlandı.`,
      );
      continue;
    }
    const rawRoomCode = readNonEmptyString(entry.roomCode);
    if (!rawRoomCode) {
      warnings.push(
        `${sheetCode}: roomCode eksik mahal etiketi (#${i + 1}) atlandı.`,
      );
      continue;
    }

    const roomCode = rawRoomCode.toUpperCase();
    const xRaw = readFiniteNumber(entry.xPercent);
    const yRaw = readFiniteNumber(entry.yPercent);
    const hotspot: DrawingRoomHotspot = {
      roomCode,
      xPercent: clampHotspotPercent(xRaw ?? Number.NaN),
      yPercent: clampHotspotPercent(yRaw ?? Number.NaN),
    };

    const label = readNonEmptyString(entry.label);
    if (label) hotspot.label = label;
    const roomName = readNonEmptyString(entry.roomName);
    if (roomName) hotspot.roomName = roomName;

    byRoom.set(roomCode, hotspot);
  }

  return Array.from(byRoom.values());
}

function parseManifestPins(
  raw: unknown,
  sheetCode: string,
  fallbackDate: string,
  warnings: string[],
): DrawingFieldPin[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    warnings.push(`${sheetCode}: pins alanı dizi olmadığı için yok sayıldı.`);
    return [];
  }

  const byId = new Map<string, DrawingFieldPin>();
  const codeSlug = normalizeDrawingCode(sheetCode)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');

  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!isRecord(entry)) {
      warnings.push(`${sheetCode}: Geçersiz saha iğnesi (#${i + 1}) atlandı.`);
      continue;
    }

    const title = readNonEmptyString(entry.title);
    if (!title) {
      warnings.push(
        `${sheetCode}: Başlığı eksik saha iğnesi (#${i + 1}) atlandı.`,
      );
      continue;
    }

    const id = readNonEmptyString(entry.id) ?? `pin-${codeSlug}-${i + 1}`;
    const xRaw = readFiniteNumber(entry.xPercent);
    const yRaw = readFiniteNumber(entry.yPercent);
    const author = readNonEmptyString(entry.author) ?? 'İçe Aktarım';
    const createdAt = readNonEmptyString(entry.createdAt) ?? fallbackDate;

    const pin: DrawingFieldPin = {
      id,
      xPercent: clampHotspotPercent(xRaw ?? Number.NaN),
      yPercent: clampHotspotPercent(yRaw ?? Number.NaN),
      title,
      author,
      createdAt,
      resolved: Boolean(entry.resolved),
    };

    const note = readNonEmptyString(entry.note);
    if (note) pin.note = note;
    const category = readNonEmptyString(entry.category);
    if (category) pin.category = category;
    const roomCode = readNonEmptyString(entry.roomCode);
    if (roomCode) pin.roomCode = roomCode.toUpperCase();
    const updatedAt = readNonEmptyString(entry.updatedAt);
    if (updatedAt) pin.updatedAt = updatedAt;
    const resolvedBy = readNonEmptyString(entry.resolvedBy);
    if (resolvedBy) pin.resolvedBy = resolvedBy;
    if (entry.resolvedAt === null) {
      pin.resolvedAt = null;
    } else {
      const resolvedAt = readNonEmptyString(entry.resolvedAt);
      if (resolvedAt) pin.resolvedAt = resolvedAt;
    }
    const linkedKanbanCode = readNonEmptyString(entry.linkedKanbanCode);
    if (linkedKanbanCode) pin.linkedKanbanCode = linkedKanbanCode;
    const linkedPunchId = readNonEmptyString(entry.linkedPunchId);
    if (linkedPunchId) pin.linkedPunchId = linkedPunchId;

    if (Array.isArray(entry.photos)) {
      const photos = entry.photos
        .map((photo) => parseManifestPhoto(photo, author, createdAt))
        .filter((photo): photo is FieldPhotoAttachment => Boolean(photo));
      if (photos.length > 0) {
        pin.photos = photos;
      }
    }

    byId.set(id, pin);
  }

  return Array.from(byId.values());
}

function parseManifestRevisions(
  raw: unknown,
  sheetContext: {
    code: string;
    revision: string;
    storagePath: string;
    thumbStoragePath?: string;
    pdfStoragePath?: string;
    pdfWidthMm?: number;
    pdfHeightMm?: number;
    scaleDenominator?: number;
    width: number;
    height: number;
    fileSizeKb: number;
    sourcePdfName: string;
    sourcePageNumber: number;
    driveUrl?: string;
    updatedAt: string;
    sourceTag?: string;
  },
  rejectDemoPaths: boolean,
  warnings: string[],
): DrawingRevisionEntry[] {
  const byPath = new Map<string, DrawingRevisionEntry>();

  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      const entry = raw[i];
      if (!isRecord(entry)) {
        warnings.push(
          `${sheetContext.code}: Geçersiz revizyon kaydı (#${i + 1}) atlandı.`,
        );
        continue;
      }

      const revStoragePath = readNonEmptyString(entry.storagePath);
      if (!revStoragePath) {
        warnings.push(
          `${sheetContext.code}: storagePath eksik revizyon (#${i + 1}) atlandı.`,
        );
        continue;
      }

      if (rejectDemoPaths && isLocalPublicDrawingPath(revStoragePath)) {
        warnings.push(
          `${sheetContext.code}: Demo/yerel revizyon yolu (${revStoragePath}) canlı projede atlandı.`,
        );
        continue;
      }

      const revEntry: DrawingRevisionEntry = {
        revision: readNonEmptyString(entry.revision) ?? sheetContext.revision,
        storagePath: revStoragePath,
        uploadedBy:
          readNonEmptyString(entry.uploadedBy) ??
          sheetContext.sourceTag ??
          'Katalog İçe Aktarım',
        uploadedAt:
          readNonEmptyString(entry.uploadedAt) ?? sheetContext.updatedAt,
      };

      const revThumb = readNonEmptyString(entry.thumbStoragePath);
      if (revThumb) {
        if (rejectDemoPaths && isLocalPublicDrawingPath(revThumb)) {
          warnings.push(
            `${sheetContext.code}: Demo/yerel küçük önizleme yolu (${revThumb}) kaldırıldı.`,
          );
        } else {
          revEntry.thumbStoragePath = revThumb;
        }
      }

      const revPdfPath = readNonEmptyString(entry.pdfStoragePath);
      if (revPdfPath && !(rejectDemoPaths && isLocalPublicDrawingPath(revPdfPath))) {
        revEntry.pdfStoragePath = revPdfPath;
      }
      const revPdfWidthMm = readFiniteNumber(entry.pdfWidthMm);
      if (revPdfWidthMm !== undefined && revPdfWidthMm > 0) {
        revEntry.pdfWidthMm = revPdfWidthMm;
      }
      const revPdfHeightMm = readFiniteNumber(entry.pdfHeightMm);
      if (revPdfHeightMm !== undefined && revPdfHeightMm > 0) {
        revEntry.pdfHeightMm = revPdfHeightMm;
      }
      const revScaleDenom = readFiniteNumber(entry.scaleDenominator);
      if (revScaleDenom !== undefined && revScaleDenom > 0) {
        revEntry.scaleDenominator = Math.round(revScaleDenom);
      }

      const width = readFiniteNumber(entry.width);
      if (width !== undefined && width > 0) revEntry.width = Math.round(width);
      const height = readFiniteNumber(entry.height);
      if (height !== undefined && height > 0) {
        revEntry.height = Math.round(height);
      }
      const fileSizeKb = readFiniteNumber(entry.fileSizeKb);
      if (fileSizeKb !== undefined && fileSizeKb >= 0) {
        revEntry.fileSizeKb = Math.round(fileSizeKb);
      }
      const sourcePdfName = readNonEmptyString(entry.sourcePdfName);
      if (sourcePdfName) revEntry.sourcePdfName = sourcePdfName;
      const sourcePageNumber = readFiniteNumber(entry.sourcePageNumber);
      if (sourcePageNumber !== undefined && sourcePageNumber >= 1) {
        revEntry.sourcePageNumber = Math.round(sourcePageNumber);
      }
      const driveUrl = readNonEmptyString(entry.driveUrl);
      if (driveUrl) revEntry.driveUrl = driveUrl;
      const note = readNonEmptyString(entry.note);
      if (note) revEntry.note = note;

      byPath.set(revStoragePath, revEntry);
    }
  } else if (raw !== undefined && raw !== null) {
    warnings.push(
      `${sheetContext.code}: revisions alanı dizi olmadığı için mevcut pafta yolundan oluşturuldu.`,
    );
  }

  if (byPath.size === 0 && sheetContext.storagePath) {
    const baseline: DrawingRevisionEntry = {
      revision: sheetContext.revision,
      storagePath: sheetContext.storagePath,
      width: sheetContext.width,
      height: sheetContext.height,
      fileSizeKb: sheetContext.fileSizeKb,
      sourcePdfName: sheetContext.sourcePdfName,
      sourcePageNumber: sheetContext.sourcePageNumber,
      uploadedBy: sheetContext.sourceTag ?? 'Katalog İçe Aktarım',
      uploadedAt: sheetContext.updatedAt,
    };
    if (sheetContext.thumbStoragePath) {
      baseline.thumbStoragePath = sheetContext.thumbStoragePath;
    }
    if (sheetContext.pdfStoragePath) {
      baseline.pdfStoragePath = sheetContext.pdfStoragePath;
    }
    if (sheetContext.pdfWidthMm) {
      baseline.pdfWidthMm = sheetContext.pdfWidthMm;
    }
    if (sheetContext.pdfHeightMm) {
      baseline.pdfHeightMm = sheetContext.pdfHeightMm;
    }
    if (sheetContext.scaleDenominator) {
      baseline.scaleDenominator = sheetContext.scaleDenominator;
    }
    if (sheetContext.driveUrl) {
      baseline.driveUrl = sheetContext.driveUrl;
    }
    byPath.set(sheetContext.storagePath, baseline);
  }

  return Array.from(byPath.values());
}

export function parseDrawingCatalogManifest(
  rawJson: string,
  options?: { rejectDemoPaths?: boolean },
): {
  sheets: ProjectDrawingSheet[];
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rejectDemoPaths = Boolean(options?.rejectDemoPaths);

  const cleaned = String(rawJson ?? '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!cleaned) {
    return {
      sheets: [],
      errors: ['JSON içeriği boş.'],
      warnings,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned) as unknown;
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Sözdizimi hatası';
    return {
      sheets: [],
      errors: [`Geçersiz JSON dosyası: ${detail}`],
      warnings,
    };
  }

  let rawSheets: unknown[];
  let manifestSourceTag: string | undefined;

  if (Array.isArray(parsed)) {
    rawSheets = parsed;
  } else if (isRecord(parsed) && Array.isArray(parsed.sheets)) {
    rawSheets = parsed.sheets;
    manifestSourceTag = readNonEmptyString(parsed.sourceTag);
    const schemaVersion = readFiniteNumber(parsed.schemaVersion);
    if (
      schemaVersion !== undefined &&
      schemaVersion > DRAWING_CATALOG_SCHEMA_VERSION
    ) {
      warnings.push(
        `Manifest şema sürümü (v${schemaVersion}) güncel sürümden (v${DRAWING_CATALOG_SCHEMA_VERSION}) yeni; uyumlu alanlar aktarılacak.`,
      );
    }
  } else {
    return {
      sheets: [],
      errors: [
        'JSON dosyası bir pafta dizisi veya { sheets: [...] } manifest nesnesi olmalıdır.',
      ],
      warnings,
    };
  }

  if (rawSheets.length === 0) {
    return {
      sheets: [],
      errors: ['Manifest içinde pafta kaydı bulunamadı.'],
      warnings,
    };
  }

  const nowIso = new Date().toISOString();
  const orderedKeys: string[] = [];
  const byCode = new Map<string, ProjectDrawingSheet>();

  for (let idx = 0; idx < rawSheets.length; idx += 1) {
    const item = rawSheets[idx];
    if (!isRecord(item)) {
      errors.push(`Kayıt #${idx + 1}: Geçersiz pafta nesnesi.`);
      continue;
    }

    const code = readNonEmptyString(item.code);
    const title = readNonEmptyString(item.title);
    const rawStoragePath = readNonEmptyString(item.storagePath);
    const rawFloorPlanKeyCheck = readNonEmptyString(item.floorPlanKey);
    const rawVectorSvgCheck = readNonEmptyString(item.vectorSvgPreview);
    const hasVectorFallback = Boolean(
      (rawFloorPlanKeyCheck &&
        VALID_FLOOR_PLAN_KEYS.has(rawFloorPlanKeyCheck)) ||
        rawVectorSvgCheck,
    );

    const missingFields: string[] = [];
    if (!code) missingFields.push('code');
    if (!title) missingFields.push('title');
    if (!rawStoragePath && !hasVectorFallback) missingFields.push('storagePath');

    if (
      missingFields.length > 0 ||
      !code ||
      !title ||
      (!rawStoragePath && !hasVectorFallback)
    ) {
      errors.push(
        `Kayıt #${idx + 1}${code ? ` (${code})` : ''}: Zorunlu alanlar eksik (${missingFields.join(', ')}).`,
      );
      continue;
    }

    const storagePath = rawStoragePath ?? '';

    const id =
      readNonEmptyString(item.id) ?? makeDeterministicDrawingSheetId(code);

    if (
      rejectDemoPaths &&
      storagePath &&
      isDemoDrawingSheet({ id, storagePath })
    ) {
      warnings.push(
        `${code}: Demo/yerel pafta yolu (${storagePath}) canlı projede reddedildiği için atlandı.`,
      );
      continue;
    }
    if (rejectDemoPaths && !storagePath && id.startsWith('demo-sheet-')) {
      warnings.push(
        `${code}: Demo pafta kimliği (${id}) canlı projede reddedildiği için atlandı.`,
      );
      continue;
    }

    const rawFloor = readNonEmptyString(item.floor);
    let floor: DrawingFloor;
    if (rawFloor && DRAWING_FLOORS.includes(rawFloor as DrawingFloor)) {
      floor = rawFloor as DrawingFloor;
    } else {
      floor = inferDrawingFloorFromText(
        [rawFloor, code, title].filter(Boolean).join(' '),
      );
      if (rawFloor) {
        warnings.push(
          `${code}: Bilinmeyen kat "${rawFloor}", "${floor}" olarak eşleştirildi.`,
        );
      }
    }

    const rawDiscipline = readNonEmptyString(item.discipline);
    let discipline: DrawingDiscipline;
    if (
      rawDiscipline &&
      DRAWING_DISCIPLINES.includes(rawDiscipline as DrawingDiscipline)
    ) {
      discipline = rawDiscipline as DrawingDiscipline;
    } else {
      discipline = inferDrawingDisciplineFromText(
        [rawDiscipline, code, title].filter(Boolean).join(' '),
      );
      if (rawDiscipline) {
        warnings.push(
          `${code}: Bilinmeyen disiplin "${rawDiscipline}", "${discipline}" olarak eşleştirildi.`,
        );
      }
    }

    const revision = readNonEmptyString(item.revision) ?? 'Rev.01';
    const updatedAt = readNonEmptyString(item.updatedAt) ?? nowIso;

    const rawWidth = readFiniteNumber(item.width);
    const width =
      rawWidth !== undefined && rawWidth > 0 ? Math.round(rawWidth) : 2400;
    const rawHeight = readFiniteNumber(item.height);
    const height =
      rawHeight !== undefined && rawHeight > 0 ? Math.round(rawHeight) : 1600;
    const rawFileSizeKb = readFiniteNumber(item.fileSizeKb);
    const fileSizeKb =
      rawFileSizeKb !== undefined && rawFileSizeKb >= 0
        ? Math.round(rawFileSizeKb)
        : 0;

    const sourcePdfName =
      readNonEmptyString(item.sourcePdfName) ?? `${code}.pdf`;
    const rawPageNumber = readFiniteNumber(item.sourcePageNumber);
    const sourcePageNumber =
      rawPageNumber !== undefined && rawPageNumber >= 1
        ? Math.round(rawPageNumber)
        : 1;

    let thumbStoragePath = readNonEmptyString(item.thumbStoragePath);
    if (
      thumbStoragePath &&
      rejectDemoPaths &&
      isLocalPublicDrawingPath(thumbStoragePath)
    ) {
      warnings.push(
        `${code}: Demo/yerel küçük önizleme yolu (${thumbStoragePath}) kaldırıldı.`,
      );
      thumbStoragePath = undefined;
    }

    let pdfStoragePath = readNonEmptyString(item.pdfStoragePath);
    if (
      pdfStoragePath &&
      rejectDemoPaths &&
      isLocalPublicDrawingPath(pdfStoragePath)
    ) {
      pdfStoragePath = undefined;
    }
    const rawPdfWidthMm = readFiniteNumber(item.pdfWidthMm);
    const pdfWidthMm =
      rawPdfWidthMm !== undefined && rawPdfWidthMm > 0
        ? rawPdfWidthMm
        : undefined;
    const rawPdfHeightMm = readFiniteNumber(item.pdfHeightMm);
    const pdfHeightMm =
      rawPdfHeightMm !== undefined && rawPdfHeightMm > 0
        ? rawPdfHeightMm
        : undefined;
    const rawScaleDenom = readFiniteNumber(item.scaleDenominator);
    const scaleDenominator =
      rawScaleDenom !== undefined && rawScaleDenom > 0
        ? Math.round(rawScaleDenom)
        : undefined;
    const rawCalX = readFiniteNumber(item.calibratedMetersPerPercentX);
    const calibratedMetersPerPercentX =
      rawCalX !== undefined && rawCalX > 0 ? rawCalX : undefined;
    const rawCalY = readFiniteNumber(item.calibratedMetersPerPercentY);
    const calibratedMetersPerPercentY =
      rawCalY !== undefined && rawCalY > 0 ? rawCalY : undefined;

    const driveUrl = readNonEmptyString(item.driveUrl);
    const sourceTag = readNonEmptyString(item.sourceTag) ?? manifestSourceTag;
    const mainCategory = readNonEmptyString(item.mainCategory);
    const subCategory = readNonEmptyString(item.subCategory);
    const floorPlanKey =
      rawFloorPlanKeyCheck && VALID_FLOOR_PLAN_KEYS.has(rawFloorPlanKeyCheck)
        ? (rawFloorPlanKeyCheck as DrawingFloorPlanKey)
        : undefined;
    const revitUniqueId = readNonEmptyString(item.revitUniqueId);
    const vectorSvgPreview = rawVectorSvgCheck;
    const roomOverlays = Array.isArray(item.roomOverlays)
      ? item.roomOverlays
          .filter((entry): entry is Record<string, unknown> => isRecord(entry))
          .map((entry): DrawingRoomOverlay | null => {
            const roomCode = readNonEmptyString(entry.roomCode);
            if (!roomCode || !Array.isArray(entry.polygonPercent)) return null;
            const polygonPercent: Array<[number, number]> = [];
            for (const pt of entry.polygonPercent) {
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
            if (polygonPercent.length < 3) return null;
            return {
              roomCode: roomCode.toUpperCase(),
              roomName: readNonEmptyString(entry.roomName) ?? roomCode,
              regime: readNonEmptyString(entry.regime) ?? '',
              profile: readNonEmptyString(entry.profile) ?? '',
              areaSqm: readFiniteNumber(entry.areaSqm) ?? 0,
              labelXPercent: clampHotspotPercent(
                readFiniteNumber(entry.labelXPercent) ?? 50,
              ),
              labelYPercent: clampHotspotPercent(
                readFiniteNumber(entry.labelYPercent) ?? 50,
              ),
              polygonPercent,
            };
          })
          .filter((ov): ov is DrawingRoomOverlay => Boolean(ov))
      : undefined;
    const isArchived =
      typeof item.isArchived === 'boolean' ? item.isArchived : undefined;

    const roomHotspots = parseManifestHotspots(
      item.roomHotspots,
      code,
      warnings,
    );
    const pins = parseManifestPins(item.pins, code, updatedAt, warnings);
    const revisions = parseManifestRevisions(
      item.revisions,
      {
        code,
        revision,
        storagePath,
        thumbStoragePath,
        pdfStoragePath,
        pdfWidthMm,
        pdfHeightMm,
        scaleDenominator,
        width,
        height,
        fileSizeKb,
        sourcePdfName,
        sourcePageNumber,
        driveUrl,
        updatedAt,
        sourceTag,
      },
      rejectDemoPaths,
      warnings,
    );

    const normalizedSheet: ProjectDrawingSheet = {
      id,
      code,
      title,
      floor,
      discipline,
      revision,
      updatedAt,
      storagePath,
      width,
      height,
      fileSizeKb,
      sourcePdfName,
      sourcePageNumber,
      roomHotspots,
      pins,
      revisions,
    };

    if (thumbStoragePath) normalizedSheet.thumbStoragePath = thumbStoragePath;
    if (pdfStoragePath) normalizedSheet.pdfStoragePath = pdfStoragePath;
    if (pdfWidthMm) normalizedSheet.pdfWidthMm = pdfWidthMm;
    if (pdfHeightMm) normalizedSheet.pdfHeightMm = pdfHeightMm;
    if (scaleDenominator) normalizedSheet.scaleDenominator = scaleDenominator;
    if (calibratedMetersPerPercentX && calibratedMetersPerPercentY) {
      normalizedSheet.calibratedMetersPerPercentX = calibratedMetersPerPercentX;
      normalizedSheet.calibratedMetersPerPercentY = calibratedMetersPerPercentY;
    }
    if (driveUrl) normalizedSheet.driveUrl = driveUrl;
    if (typeof isArchived === 'boolean') {
      normalizedSheet.isArchived = isArchived;
    }
    if (sourceTag) normalizedSheet.sourceTag = sourceTag;
    if (mainCategory) normalizedSheet.mainCategory = mainCategory;
    if (subCategory) normalizedSheet.subCategory = subCategory;
    if (floorPlanKey) normalizedSheet.floorPlanKey = floorPlanKey;
    if (revitUniqueId) normalizedSheet.revitUniqueId = revitUniqueId;
    if (vectorSvgPreview) normalizedSheet.vectorSvgPreview = vectorSvgPreview;
    if (roomOverlays && roomOverlays.length > 0) {
      normalizedSheet.roomOverlays = roomOverlays;
    }

    const key = normalizeDrawingCode(code);
    const existing = byCode.get(key);
    if (!existing) {
      orderedKeys.push(key);
      byCode.set(key, normalizedSheet);
    } else {
      warnings.push(
        `${code}: Manifest içinde yinelenen pafta kodu birleştirildi.`,
      );
      byCode.set(key, mergeSingleDrawingSheet(existing, normalizedSheet));
    }
  }

  const sheets = orderedKeys
    .map((key) => byCode.get(key))
    .filter((sheet): sheet is ProjectDrawingSheet => Boolean(sheet));

  return {
    sheets,
    errors,
    warnings,
  };
}
