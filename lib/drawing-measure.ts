/**
 * Pure architectural drawing scale, measurement, 2-point calibration,
 * orthogonal lock, and vector-vertex snapping helpers.
 * Zero DOM/React dependencies — safe to import in Node tests and client views.
 */

export const STANDARD_ARCHITECTURAL_SCALES = [
  10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000,
] as const;

export type SheetPoint = {
  xPercent: number;
  yPercent: number;
};

export type MeasureToolMode =
  | 'off'
  | 'distance'
  | 'polyline'
  | 'area'
  | 'calibrate';

export type ResolvedDrawingScale = {
  metersPerPercentX: number;
  metersPerPercentY: number;
  widthMm: number;
  heightMm: number;
  scaleDenominator: number | null;
  paperLabel: string;
  source: 'two-point' | 'pdf-auto' | 'manual-scale' | 'paper-default';
  label: string;
};

export type MeasureResult = {
  id: string;
  mode: 'distance' | 'polyline' | 'area';
  points: SheetPoint[];
  totalLengthMeters: number;
  segmentMeters: number[];
  areaSqm?: number;
  perimeterMeters?: number;
  scaleLabel: string;
};

export type VectorSnapVertex = {
  xPercent: number;
  yPercent: number;
};

export type SnapResolution = {
  point: SheetPoint;
  kind: 'vertex' | 'ortho' | 'none';
};

export type DrawingScaleInput = {
  width: number;
  height: number;
  pdfWidthMm?: number;
  pdfHeightMm?: number;
  scaleDenominator?: number;
  calibratedMetersPerPercentX?: number;
  calibratedMetersPerPercentY?: number;
};

const VALID_STANDALONE_SCALES = new Set<number>([
  5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500,
  750, 1000, 1250, 1500, 2000,
]);

/**
 * Extracts a Revit/CAD architectural scale denominator (e.g. `1 : 100` -> `100`)
 * from titleblock or drawing text while ignoring dates, room codes, and sheet counts (`1/2`).
 */
export function extractScaleDenominatorFromText(
  text: string,
): number | undefined {
  const clean = String(text ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return undefined;

  // Priority 1: explicitly preceded by Scale / Ölçek label
  const labeledRegex =
    /(?:ölçek|olcek|scale)\s*[:=-]?\s*1\s*[:/]\s*(\d{1,4})(?!\d)/gi;
  for (const match of clean.matchAll(labeledRegex)) {
    const denom = Number.parseInt(match[1] ?? '', 10);
    if (Number.isFinite(denom) && denom >= 5 && denom <= 2000) {
      return denom;
    }
  }

  // Priority 2: standalone colon ratio (e.g. `1 : 100`, `1:50`) matching standard CAD scales
  const standaloneColonRegex = /(?<![\d/:])1\s*:\s*(\d{1,4})(?!\d)/g;
  for (const match of clean.matchAll(standaloneColonRegex)) {
    const denom = Number.parseInt(match[1] ?? '', 10);
    if (VALID_STANDALONE_SCALES.has(denom)) {
      return denom;
    }
  }

  return undefined;
}

const ISO_PAPER_SIZES: ReadonlyArray<{
  label: string;
  longMm: number;
  shortMm: number;
}> = [
  { label: 'A0', longMm: 1189, shortMm: 841 },
  { label: 'A1', longMm: 841, shortMm: 594 },
  { label: 'A2', longMm: 594, shortMm: 420 },
  { label: 'A3', longMm: 420, shortMm: 297 },
  { label: 'A4', longMm: 297, shortMm: 210 },
];

export function detectIsoPaperLabel(widthMm: number, heightMm: number): string {
  const longSide = Math.max(widthMm, heightMm);
  const shortSide = Math.min(widthMm, heightMm);
  for (const paper of ISO_PAPER_SIZES) {
    if (
      Math.abs(longSide - paper.longMm) <= 14 &&
      Math.abs(shortSide - paper.shortMm) <= 14
    ) {
      return paper.label;
    }
  }
  return `${Math.round(widthMm)}×${Math.round(heightMm)} mm`;
}

export function inferPaperSizeMmFromAspect(
  widthPx: number,
  heightPx: number,
): { widthMm: number; heightMm: number; paperLabel: string } {
  const safeW = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : 3200;
  const safeH = Number.isFinite(heightPx) && heightPx > 0 ? heightPx : 2261;
  if (safeW >= safeH) {
    return { widthMm: 841, heightMm: 594, paperLabel: 'A1' };
  }
  return { widthMm: 594, heightMm: 841, paperLabel: 'A1' };
}

/**
 * Resolves exact real-world meters per 1% sheet span in X and Y.
 * On ISO A1 (841 x 594 mm) at 1:100:
 * - width = 84.10 m -> metersPerPercentX = 0.841
 * - height = 59.40 m -> metersPerPercentY = 0.594
 */
export function resolveDrawingScale(
  sheet: DrawingScaleInput,
  overrideScaleDenom?: number | null,
): ResolvedDrawingScale {
  const hasRealPaper =
    typeof sheet.pdfWidthMm === 'number' &&
    Number.isFinite(sheet.pdfWidthMm) &&
    sheet.pdfWidthMm > 10 &&
    typeof sheet.pdfHeightMm === 'number' &&
    Number.isFinite(sheet.pdfHeightMm) &&
    sheet.pdfHeightMm > 10;

  const fallbackPaper = inferPaperSizeMmFromAspect(sheet.width, sheet.height);
  const widthMm = hasRealPaper ? (sheet.pdfWidthMm as number) : fallbackPaper.widthMm;
  const heightMm = hasRealPaper
    ? (sheet.pdfHeightMm as number)
    : fallbackPaper.heightMm;
  const paperLabel = hasRealPaper
    ? detectIsoPaperLabel(widthMm, heightMm)
    : `${fallbackPaper.paperLabel} (tahmini)`;

  // 1. Explicit manual scale override in UI
  if (
    typeof overrideScaleDenom === 'number' &&
    Number.isFinite(overrideScaleDenom) &&
    overrideScaleDenom > 0
  ) {
    return {
      metersPerPercentX: (widthMm * overrideScaleDenom) / 100_000,
      metersPerPercentY: (heightMm * overrideScaleDenom) / 100_000,
      widthMm,
      heightMm,
      scaleDenominator: overrideScaleDenom,
      paperLabel,
      source: 'manual-scale',
      label: `1:${overrideScaleDenom} · ${paperLabel}`,
    };
  }

  // 2. Saved 2-point calibration on the sheet
  if (
    typeof sheet.calibratedMetersPerPercentX === 'number' &&
    Number.isFinite(sheet.calibratedMetersPerPercentX) &&
    sheet.calibratedMetersPerPercentX > 0 &&
    typeof sheet.calibratedMetersPerPercentY === 'number' &&
    Number.isFinite(sheet.calibratedMetersPerPercentY) &&
    sheet.calibratedMetersPerPercentY > 0
  ) {
    const impliedDenom =
      widthMm > 0
        ? Math.round((sheet.calibratedMetersPerPercentX * 100_000) / widthMm)
        : null;
    return {
      metersPerPercentX: sheet.calibratedMetersPerPercentX,
      metersPerPercentY: sheet.calibratedMetersPerPercentY,
      widthMm,
      heightMm,
      scaleDenominator: impliedDenom,
      paperLabel,
      source: 'two-point',
      label: impliedDenom
        ? `Kalibre (~1:${impliedDenom})`
        : 'Kalibre (2 Nokta)',
    };
  }

  // 3. PDF paper size + detected or default 1:100 architectural scale
  const hasDetectedScale =
    typeof sheet.scaleDenominator === 'number' &&
    Number.isFinite(sheet.scaleDenominator) &&
    sheet.scaleDenominator > 0;
  const denom = hasDetectedScale ? (sheet.scaleDenominator as number) : 100;
  const source = hasRealPaper && hasDetectedScale ? 'pdf-auto' : 'paper-default';

  return {
    metersPerPercentX: (widthMm * denom) / 100_000,
    metersPerPercentY: (heightMm * denom) / 100_000,
    widthMm,
    heightMm,
    scaleDenominator: denom,
    paperLabel,
    source,
    label:
      source === 'pdf-auto'
        ? `1:${denom} · ${paperLabel} (PDF)`
        : `1:${denom} · ${paperLabel}`,
  };
}

/**
 * Computes isotropic calibration factors (`metersPerPercentX`, `metersPerPercentY`)
 * from two sheet points and a known real-world distance in meters.
 */
export function computeCalibrationFromTwoPoints(
  p1: SheetPoint,
  p2: SheetPoint,
  knownMeters: number,
  sheetAspectRatio: number,
  paperWidthMm?: number,
): {
  metersPerPercentX: number;
  metersPerPercentY: number;
  impliedScaleDenominator: number | null;
} | null {
  if (!Number.isFinite(knownMeters) || knownMeters <= 0) return null;
  const aspect =
    Number.isFinite(sheetAspectRatio) && sheetAspectRatio > 0.05
      ? sheetAspectRatio
      : 841 / 594;
  const dxNorm = (p2.xPercent - p1.xPercent) / 100;
  const dyNorm = (p2.yPercent - p1.yPercent) / 100 / aspect;
  const distNorm = Math.hypot(dxNorm, dyNorm);
  if (distNorm < 1e-6) return null;

  const sheetWidthMeters = knownMeters / distNorm;
  const metersPerPercentX = sheetWidthMeters / 100;
  const metersPerPercentY = sheetWidthMeters / aspect / 100;
  const impliedScaleDenominator =
    typeof paperWidthMm === 'number' &&
    Number.isFinite(paperWidthMm) &&
    paperWidthMm > 10
      ? Math.round((metersPerPercentX * 100_000) / paperWidthMm)
      : null;

  return {
    metersPerPercentX,
    metersPerPercentY,
    impliedScaleDenominator,
  };
}

export function computeSegmentLengthMeters(
  a: SheetPoint,
  b: SheetPoint,
  metersPerPercentX: number,
  metersPerPercentY: number,
): number {
  const dx = (b.xPercent - a.xPercent) * metersPerPercentX;
  const dy = (b.yPercent - a.yPercent) * metersPerPercentY;
  return Math.hypot(dx, dy);
}

export function computePolylineMetrics(
  points: readonly SheetPoint[],
  metersPerPercentX: number,
  metersPerPercentY: number,
): { totalLengthMeters: number; segmentMeters: number[] } {
  const segmentMeters: number[] = [];
  let totalLengthMeters = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (!prev || !curr) continue;
    const len = computeSegmentLengthMeters(
      prev,
      curr,
      metersPerPercentX,
      metersPerPercentY,
    );
    segmentMeters.push(len);
    totalLengthMeters += len;
  }
  return { totalLengthMeters, segmentMeters };
}

export function computePolygonMetrics(
  points: readonly SheetPoint[],
  metersPerPercentX: number,
  metersPerPercentY: number,
): { areaSqm: number; perimeterMeters: number; segmentMeters: number[] } {
  if (points.length < 2) {
    return { areaSqm: 0, perimeterMeters: 0, segmentMeters: [] };
  }
  const segmentMeters: number[] = [];
  let perimeterMeters = 0;
  const count = points.length;
  const edgeCount = count >= 3 ? count : count - 1;
  for (let i = 0; i < edgeCount; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    if (!a || !b) continue;
    const len = computeSegmentLengthMeters(
      a,
      b,
      metersPerPercentX,
      metersPerPercentY,
    );
    segmentMeters.push(len);
    perimeterMeters += len;
  }

  if (count < 3) {
    return { areaSqm: 0, perimeterMeters, segmentMeters };
  }

  // Shoelace formula in real-world meters
  let twiceArea = 0;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    if (!a || !b) continue;
    const ax = a.xPercent * metersPerPercentX;
    const ay = a.yPercent * metersPerPercentY;
    const bx = b.xPercent * metersPerPercentX;
    const by = b.yPercent * metersPerPercentY;
    twiceArea += ax * by - bx * ay;
  }

  return {
    areaSqm: Math.abs(twiceArea) / 2,
    perimeterMeters,
    segmentMeters,
  };
}

export function computePolygonCentroid(
  points: readonly SheetPoint[],
): SheetPoint {
  if (points.length === 0) return { xPercent: 50, yPercent: 50 };
  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    sumX += pt.xPercent;
    sumY += pt.yPercent;
  }
  return {
    xPercent: sumX / points.length,
    yPercent: sumY / points.length,
  };
}

function clampExactPercent(n: number): number {
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, n));
}

/**
 * Snaps `target` relative to `anchor` to the nearest `stepDeg` angle (default 45°:
 * 0°, 45°, 90°, ...) in real physical meters so angles remain true on non-square sheets.
 */
export function applyOrthoSnap(
  anchor: SheetPoint,
  target: SheetPoint,
  metersPerPercentX: number,
  metersPerPercentY: number,
  stepDeg = 45,
): SheetPoint {
  if (metersPerPercentX <= 0 || metersPerPercentY <= 0) return target;
  const dxM = (target.xPercent - anchor.xPercent) * metersPerPercentX;
  const dyM = (target.yPercent - anchor.yPercent) * metersPerPercentY;
  const distM = Math.hypot(dxM, dyM);
  if (distM < 1e-6) return target;

  const stepRad = (stepDeg * Math.PI) / 180;
  const angle = Math.atan2(dyM, dxM);
  const snappedAngle = Math.round(angle / stepRad) * stepRad;
  const snappedDxPct = (Math.cos(snappedAngle) * distM) / metersPerPercentX;
  const snappedDyPct = (Math.sin(snappedAngle) * distM) / metersPerPercentY;

  return {
    xPercent: clampExactPercent(anchor.xPercent + snappedDxPct),
    yPercent: clampExactPercent(anchor.yPercent + snappedDyPct),
  };
}

/**
 * Finds the nearest extracted PDF vector vertex within an elliptical screen-space threshold.
 */
export function findNearestVectorVertex(
  target: SheetPoint,
  vertices: readonly VectorSnapVertex[],
  maxDistPercentX: number,
  maxDistPercentY: number,
): VectorSnapVertex | null {
  if (
    vertices.length === 0 ||
    maxDistPercentX <= 0 ||
    maxDistPercentY <= 0
  ) {
    return null;
  }
  const invRx = 1 / maxDistPercentX;
  const invRy = 1 / maxDistPercentY;
  let best: VectorSnapVertex | null = null;
  let bestDistSq = 1; // normalized unit circle radius^2

  for (const v of vertices) {
    const dx = v.xPercent - target.xPercent;
    if (Math.abs(dx) > maxDistPercentX) continue;
    const dy = v.yPercent - target.yPercent;
    if (Math.abs(dy) > maxDistPercentY) continue;
    const nx = dx * invRx;
    const ny = dy * invRy;
    const dSq = nx * nx + ny * ny;
    if (dSq <= bestDistSq) {
      bestDistSq = dSq;
      best = v;
    }
  }
  return best;
}

export function formatMeasureLength(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 cm';
  if (meters < 1) {
    return `${(meters * 100).toFixed(1).replace('.', ',')} cm`;
  }
  return `${meters.toFixed(2).replace('.', ',')} m`;
}

export function formatMeasureArea(sqm: number): string {
  if (!Number.isFinite(sqm) || sqm < 0) return '0,00 m²';
  return `${sqm.toFixed(2).replace('.', ',')} m²`;
}

export function buildMeasurementSummaryText(
  result: MeasureResult,
  sheetCode: string,
): string {
  if (result.mode === 'area') {
    const areaText = formatMeasureArea(result.areaSqm ?? 0);
    const perimText = formatMeasureLength(result.perimeterMeters ?? 0);
    return `[${sheetCode}] Alan Ölçümü: ${areaText} (Çevre: ${perimText} · ${result.points.length} köşe · ${result.scaleLabel})`;
  }
  if (result.mode === 'polyline') {
    const totalText = formatMeasureLength(result.totalLengthMeters);
    const segs = result.segmentMeters.map(formatMeasureLength).join(' + ');
    return `[${sheetCode}] Toplam Mesafe: ${totalText} (${segs} · ${result.scaleLabel})`;
  }
  return `[${sheetCode}] Mesafe Ölçümü: ${formatMeasureLength(result.totalLengthMeters)} (${result.scaleLabel})`;
}
