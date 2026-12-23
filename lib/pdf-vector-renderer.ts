/**
 * Browser-side PDF.js vector viewport tile renderer & CAD vertex extractor.
 * Renders only the visible viewport crop at live device pixel density (DPR)
 * for razor-sharp CAD zoom up to 1200%, while extracting deduplicated wall/grid
 * vertices from PDF path operators for precision snapping.
 */

import {
  extractScaleDenominatorFromText,
  type VectorSnapVertex,
} from './drawing-measure.ts';
import {
  loadSelfHostedPdfJs,
  type PdfJsDocument,
  type PdfJsPage,
} from './project-drawings.ts';

export type NormalizedTileBounds = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
};

export type PdfVectorHandle = {
  pdfUrl: string;
  pageNumber: number;
  page: PdfJsPage;
  pdfWidthMm: number;
  pdfHeightMm: number;
  detectedScaleDenominator?: number;
  vertices: VectorSnapVertex[];
};

type CachedDocEntry = {
  pdfUrl: string;
  doc: PdfJsDocument;
  handles: Map<number, PdfVectorHandle>;
};

const MAX_CACHED_DOCS = 3;
const docCache = new Map<string, CachedDocEntry>();
const pendingDocLoads = new Map<string, Promise<CachedDocEntry>>();

// Standard PDF.js OPS numeric fallbacks (verified against bundled public/vendor/pdfjs/pdf.min.mjs)
const DEFAULT_OPS = {
  save: 10,
  restore: 11,
  transform: 12,
  moveTo: 13,
  lineTo: 14,
  curveTo: 15,
  curveTo2: 16,
  curveTo3: 17,
  rectangle: 19,
  constructPath: 91,
} as const;

type Matrix2D = [number, number, number, number, number, number];

function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(m: Matrix2D, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/**
 * Projects the visible stage viewport back onto normalized [0..1] sheet coordinates
 * with a pan buffer, matching the exact CSS transform of ProjectDrawingsView.
 */
export function computeVisibleSheetBounds(params: {
  stageWidth: number;
  stageHeight: number;
  rawWidth: number;
  rawHeight: number;
  scale: number;
  panX: number;
  panY: number;
  rotation: 0 | 90 | 180 | 270;
  padRatio?: number;
}): NormalizedTileBounds {
  const {
    stageWidth,
    stageHeight,
    rawWidth,
    rawHeight,
    scale,
    panX,
    panY,
    rotation,
  } = params;
  if (
    stageWidth <= 0 ||
    stageHeight <= 0 ||
    rawWidth <= 0 ||
    rawHeight <= 0 ||
    scale <= 0
  ) {
    return { u0: 0, v0: 0, u1: 1, v1: 1 };
  }

  const corners: ReadonlyArray<[number, number]> = [
    [0, 0],
    [stageWidth, 0],
    [stageWidth, stageHeight],
    [0, stageHeight],
  ];

  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;

  for (const [px, py] of corners) {
    const dx = px - stageWidth / 2;
    const dy = py - stageHeight / 2;
    const rx = (dx - panX) / scale;
    const ry = (dy - panY) / scale;

    let lx = rx;
    let ly = ry;
    if (rotation === 90) {
      lx = ry;
      ly = -rx;
    } else if (rotation === 180) {
      lx = -rx;
      ly = -ry;
    } else if (rotation === 270) {
      lx = -ry;
      ly = rx;
    }

    const u = (lx + rawWidth / 2) / rawWidth;
    const v = (ly + rawHeight / 2) / rawHeight;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const padRatio = params.padRatio ?? 0.14;
  const spanU = Math.max(0.01, maxU - minU);
  const spanV = Math.max(0.01, maxV - minV);
  const u0 = Math.max(0, Math.min(0.99, minU - spanU * padRatio));
  const v0 = Math.max(0, Math.min(0.99, minV - spanV * padRatio));
  const u1 = Math.max(u0 + 0.01, Math.min(1, maxU + spanU * padRatio));
  const v1 = Math.max(v0 + 0.01, Math.min(1, maxV + spanV * padRatio));

  return { u0, v0, u1, v1 };
}

/**
 * Extracts deduplicated architectural vector endpoints (wall corners, grid intersections,
 * door jambs) from a PDF.js page operator list in sheet percentage coordinates (0..100).
 */
async function extractPdfVectorVertices(
  page: PdfJsPage,
  opsMap: Record<string, number> | undefined,
  maxVertices = 14000,
): Promise<VectorSnapVertex[]> {
  if (typeof page.getOperatorList !== 'function') return [];
  try {
    const opList = await page.getOperatorList();
    if (!opList?.fnArray?.length) return [];

    const vp = page.getViewport({ scale: 1 });
    if (vp.width <= 0 || vp.height <= 0) return [];
    const vpTransform: Matrix2D =
      Array.isArray(vp.transform) && vp.transform.length === 6
        ? [
            vp.transform[0] ?? 1,
            vp.transform[1] ?? 0,
            vp.transform[2] ?? 0,
            vp.transform[3] ?? -1,
            vp.transform[4] ?? 0,
            vp.transform[5] ?? vp.height,
          ]
        : [1, 0, 0, -1, 0, vp.height];

    const OP_SAVE = opsMap?.save ?? DEFAULT_OPS.save;
    const OP_RESTORE = opsMap?.restore ?? DEFAULT_OPS.restore;
    const OP_TRANSFORM = opsMap?.transform ?? DEFAULT_OPS.transform;
    const OP_MOVETO = opsMap?.moveTo ?? DEFAULT_OPS.moveTo;
    const OP_LINETO = opsMap?.lineTo ?? DEFAULT_OPS.lineTo;
    const OP_CURVETO = opsMap?.curveTo ?? DEFAULT_OPS.curveTo;
    const OP_CURVETO2 = opsMap?.curveTo2 ?? DEFAULT_OPS.curveTo2;
    const OP_CURVETO3 = opsMap?.curveTo3 ?? DEFAULT_OPS.curveTo3;
    const OP_RECTANGLE = opsMap?.rectangle ?? DEFAULT_OPS.rectangle;
    const OP_CONSTRUCT_PATH =
      opsMap?.constructPath ?? DEFAULT_OPS.constructPath;

    let ctm: Matrix2D = [1, 0, 0, 1, 0, 0];
    const stack: Matrix2D[] = [];
    const seen = new Set<number>();
    const vertices: VectorSnapVertex[] = [];

    const pushVertex = (pdfX: number, pdfY: number) => {
      if (vertices.length >= maxVertices) return;
      if (!Number.isFinite(pdfX) || !Number.isFinite(pdfY)) return;
      const [ux, uy] = applyMatrix(ctm, pdfX, pdfY);
      const [vx, vy] = applyMatrix(vpTransform, ux, uy);
      const xPercent = (vx / vp.width) * 100;
      const yPercent = (vy / vp.height) * 100;
      if (
        xPercent < 0.1 ||
        xPercent > 99.9 ||
        yPercent < 0.1 ||
        yPercent > 99.9
      ) {
        return;
      }
      // Quantize to 0.02% grid (~0.17 mm on A1) to deduplicate overlapping stroke edges
      const qx = Math.round(xPercent * 50);
      const qy = Math.round(yPercent * 50);
      const key = qx * 10_000 + qy;
      if (seen.has(key)) return;
      seen.add(key);
      vertices.push({ xPercent, yPercent });
    };

    const { fnArray, argsArray } = opList;
    for (
      let i = 0;
      i < fnArray.length && vertices.length < maxVertices;
      i += 1
    ) {
      const fn = fnArray[i];
      const args = argsArray[i];

      if (fn === OP_SAVE) {
        stack.push([...ctm] as Matrix2D);
        continue;
      }
      if (fn === OP_RESTORE) {
        const popped = stack.pop();
        if (popped) ctm = popped;
        continue;
      }
      if (fn === OP_TRANSFORM && Array.isArray(args) && args.length >= 6) {
        const next: Matrix2D = [
          Number(args[0]) || 0,
          Number(args[1]) || 0,
          Number(args[2]) || 0,
          Number(args[3]) || 0,
          Number(args[4]) || 0,
          Number(args[5]) || 0,
        ];
        ctm = multiplyMatrix(ctm, next);
        continue;
      }

      if (fn === OP_MOVETO || fn === OP_LINETO) {
        if (Array.isArray(args) && args.length >= 2) {
          pushVertex(Number(args[0]), Number(args[1]));
        }
        continue;
      }

      if (fn === OP_RECTANGLE && Array.isArray(args) && args.length >= 4) {
        const rx = Number(args[0]);
        const ry = Number(args[1]);
        const rw = Number(args[2]);
        const rh = Number(args[3]);
        pushVertex(rx, ry);
        pushVertex(rx + rw, ry);
        pushVertex(rx + rw, ry + rh);
        pushVertex(rx, ry + rh);
        continue;
      }

      if (fn === OP_CONSTRUCT_PATH && Array.isArray(args) && args.length >= 2) {
        const subOps = args[0];
        const coords = args[1];
        if (!Array.isArray(subOps) || !coords) continue;
        // PDF.js v4 passes coords as either number[] or Float32Array wrapped in [Float32Array]
        const flat: ArrayLike<number> =
          Array.isArray(coords) &&
          coords.length === 1 &&
          typeof coords[0] === 'object' &&
          coords[0] !== null &&
          'length' in coords[0]
            ? (coords[0] as ArrayLike<number>)
            : (coords as ArrayLike<number>);

        let ci = 0;
        for (
          let oi = 0;
          oi < subOps.length && vertices.length < maxVertices;
          oi += 1
        ) {
          const sub = Number(subOps[oi]);
          if (sub === OP_MOVETO || sub === OP_LINETO) {
            if (ci + 1 < flat.length) {
              pushVertex(Number(flat[ci]), Number(flat[ci + 1]));
            }
            ci += 2;
          } else if (sub === OP_CURVETO) {
            if (ci + 5 < flat.length) {
              pushVertex(Number(flat[ci + 4]), Number(flat[ci + 5]));
            }
            ci += 6;
          } else if (sub === OP_CURVETO2 || sub === OP_CURVETO3) {
            if (ci + 3 < flat.length) {
              pushVertex(Number(flat[ci + 2]), Number(flat[ci + 3]));
            }
            ci += 4;
          } else if (sub === OP_RECTANGLE) {
            if (ci + 3 < flat.length) {
              const rx = Number(flat[ci]);
              const ry = Number(flat[ci + 1]);
              const rw = Number(flat[ci + 2]);
              const rh = Number(flat[ci + 3]);
              pushVertex(rx, ry);
              pushVertex(rx + rw, ry);
              pushVertex(rx + rw, ry + rh);
              pushVertex(rx, ry + rh);
            }
            ci += 4;
          }
        }
      }
    }

    return vertices;
  } catch {
    return [];
  }
}

async function getOrLoadDocument(pdfUrl: string): Promise<CachedDocEntry> {
  const existing = docCache.get(pdfUrl);
  if (existing) {
    // Refresh LRU order
    docCache.delete(pdfUrl);
    docCache.set(pdfUrl, existing);
    return existing;
  }

  const inflight = pendingDocLoads.get(pdfUrl);
  if (inflight) return inflight;

  const task = (async () => {
    const pdfjs = await loadSelfHostedPdfJs();
    const response = await fetch(pdfUrl);
    if (!response.ok) {
      throw new Error(`Vektör PDF indirilemedi (HTTP ${response.status}).`);
    }
    const buffer = await response.arrayBuffer();
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useWorkerFetch: false,
    }).promise;

    const entry: CachedDocEntry = {
      pdfUrl,
      doc,
      handles: new Map(),
    };

    // Evict oldest document if cache exceeds cap
    while (docCache.size >= MAX_CACHED_DOCS) {
      const oldestKey = docCache.keys().next().value;
      if (!oldestKey) break;
      const oldest = docCache.get(oldestKey);
      docCache.delete(oldestKey);
      if (oldest) {
        void oldest.doc.destroy?.().catch(() => undefined);
      }
    }

    docCache.set(pdfUrl, entry);
    return entry;
  })();

  pendingDocLoads.set(pdfUrl, task);
  try {
    return await task;
  } finally {
    pendingDocLoads.delete(pdfUrl);
  }
}

export async function loadPdfVectorHandle(
  pdfUrl: string,
  pageNumber = 1,
): Promise<PdfVectorHandle> {
  const entry = await getOrLoadDocument(pdfUrl);
  const safePageNum = Math.min(
    Math.max(1, Math.round(pageNumber || 1)),
    Math.max(1, entry.doc.numPages),
  );
  const cachedHandle = entry.handles.get(safePageNum);
  if (cachedHandle) return cachedHandle;

  const pdfjs = await loadSelfHostedPdfJs();
  const page = await entry.doc.getPage(safePageNum);
  const baseVp = page.getViewport({ scale: 1 });
  const pdfWidthMm = Math.round(((baseVp.width * 25.4) / 72) * 100) / 100;
  const pdfHeightMm = Math.round(((baseVp.height * 25.4) / 72) * 100) / 100;

  let detectedScaleDenominator: number | undefined;
  if (typeof page.getTextContent === 'function') {
    try {
      const tc = await page.getTextContent();
      const text = (tc?.items ?? []).map((item) => item?.str ?? '').join(' ');
      detectedScaleDenominator = extractScaleDenominatorFromText(text);
    } catch {
      // Non-fatal
    }
  }

  const vertices = await extractPdfVectorVertices(page, pdfjs.OPS);

  const handle: PdfVectorHandle = {
    pdfUrl,
    pageNumber: safePageNum,
    page,
    pdfWidthMm,
    pdfHeightMm,
    detectedScaleDenominator,
    vertices,
  };
  entry.handles.set(safePageNum, handle);
  return handle;
}

const pageActiveCancel = new WeakMap<PdfJsPage, () => void>();
const pageRenderTail = new WeakMap<PdfJsPage, Promise<void>>();

/**
 * Checks whether the currently visible sheet rectangle is already covered
 * by an existing rendered vector tile at matching rotation and close zoom scale.
 */
export function isVisibleBoundsCoveredByTile(params: {
  visible: NormalizedTileBounds;
  tile: NormalizedTileBounds;
  currentScale: number;
  tileScale: number;
  currentRotation: 0 | 90 | 180 | 270;
  tileRotation: 0 | 90 | 180 | 270;
  scaleTolerance?: number;
}): boolean {
  if (params.currentRotation !== params.tileRotation) return false;
  const tol = params.scaleTolerance ?? 0.08;
  const scaleDelta =
    Math.abs(params.currentScale - params.tileScale) /
    Math.max(0.01, params.tileScale);
  if (scaleDelta > tol) return false;
  const eps = 1e-4;
  return (
    params.visible.u0 >= params.tile.u0 - eps &&
    params.visible.v0 >= params.tile.v0 - eps &&
    params.visible.u1 <= params.tile.u1 + eps &&
    params.visible.v1 <= params.tile.v1 + eps
  );
}

/**
 * Renders only the normalized sub-rectangle `[u0..u1, v0..v1]` of a vector PDF page
 * onto a detached offscreen scratch canvas at sharp device pixel density, then
 * atomically blits the completed bitmap (and optionally style bounds) onto `canvas`.
 * Serializes renders per PDF.js page so rapid pan/cancel gestures never leave a
 * white rectangle over the base drawing or race PDF.js internal task tracking.
 */
export function renderPdfViewportTile(params: {
  page: PdfJsPage;
  canvas: HTMLCanvasElement;
  bounds: NormalizedTileBounds;
  rawWidth: number;
  rawHeight: number;
  effectiveScale: number;
  dpr?: number;
  maxCanvasDim?: number;
  applyStyleBounds?: boolean;
}): {
  promise: Promise<{ width: number; height: number }>;
  cancel: () => void;
} {
  const { page, canvas, bounds, rawWidth, rawHeight, effectiveScale } = params;
  const dpr = Math.min(2, Math.max(1, params.dpr ?? 1));
  const maxDim = params.maxCanvasDim ?? 2048;

  let cancelled = false;
  let activeTaskCancel: (() => void) | null = null;

  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    activeTaskCancel?.();
  };

  // Cancel any prior in-flight render on the same page before queueing behind its tail
  pageActiveCancel.get(page)?.();
  pageActiveCancel.set(page, cancel);

  const prevTail = pageRenderTail.get(page) ?? Promise.resolve();

  const promise = (async () => {
    await prevTail.catch(() => undefined);
    if (cancelled) {
      throw new Error('RenderCancelled');
    }

    const baseVp = page.getViewport({ scale: 1 });
    const spanU = Math.max(0.01, bounds.u1 - bounds.u0);
    const spanV = Math.max(0.01, bounds.v1 - bounds.v0);

    // Target canvas size matching actual on-screen device pixels for the visible crop
    const targetPxPerSheetPx = effectiveScale * dpr;
    let tileW = Math.max(64, Math.round(spanU * rawWidth * targetPxPerSheetPx));
    let tileH = Math.max(
      64,
      Math.round(spanV * rawHeight * targetPxPerSheetPx),
    );

    const maxSide = Math.max(tileW, tileH);
    if (maxSide > maxDim) {
      const shrink = maxDim / maxSide;
      tileW = Math.max(64, Math.round(tileW * shrink));
      tileH = Math.max(64, Math.round(tileH * shrink));
    }

    const renderScaleX = tileW / (spanU * Math.max(1, baseVp.width));
    const renderScaleY = tileH / (spanV * Math.max(1, baseVp.height));
    const renderScale = Math.min(renderScaleX, renderScaleY);
    const fullVp = page.getViewport({ scale: renderScale });

    const finalW = Math.max(32, Math.round(spanU * fullVp.width));
    const finalH = Math.max(32, Math.round(spanV * fullVp.height));
    const offsetX = bounds.u0 * fullVp.width;
    const offsetY = bounds.v0 * fullVp.height;

    const ownerDoc =
      canvas.ownerDocument ??
      (typeof document !== 'undefined' ? document : null);
    const scratch = ownerDoc?.createElement('canvas') ?? null;
    if (!scratch) {
      throw new Error('Offscreen vektör canvas oluşturulamadı.');
    }

    scratch.width = finalW;
    scratch.height = finalH;
    const scratchCtx = scratch.getContext('2d');
    if (!scratchCtx) {
      scratch.width = 0;
      scratch.height = 0;
      throw new Error('Vektör canvas bağlamı açılamadı.');
    }

    try {
      scratchCtx.fillStyle = '#ffffff';
      scratchCtx.fillRect(0, 0, finalW, finalH);

      const renderTask = page.render({
        canvasContext: scratchCtx,
        viewport: fullVp,
        transform: [1, 0, 0, 1, -offsetX, -offsetY],
        background: 'rgb(255, 255, 255)',
      });
      activeTaskCancel = () => {
        try {
          renderTask.cancel?.();
        } catch {
          // Ignore cancellation errors
        }
      };

      await renderTask.promise;
      if (cancelled) {
        throw new Error('RenderCancelled');
      }

      // Atomic swap onto the visible canvas only after the offscreen tile succeeds
      canvas.width = finalW;
      canvas.height = finalH;
      const targetCtx = canvas.getContext('2d');
      if (!targetCtx) {
        throw new Error('Hedef vektör canvas bağlamı açılamadı.');
      }
      targetCtx.clearRect(0, 0, finalW, finalH);
      targetCtx.drawImage(scratch, 0, 0);
      if (params.applyStyleBounds !== false && canvas.style) {
        canvas.style.left = `${bounds.u0 * 100}%`;
        canvas.style.top = `${bounds.v0 * 100}%`;
        canvas.style.width = `${(bounds.u1 - bounds.u0) * 100}%`;
        canvas.style.height = `${(bounds.v1 - bounds.v0) * 100}%`;
      }

      return { width: finalW, height: finalH };
    } finally {
      activeTaskCancel = null;
      scratch.width = 0;
      scratch.height = 0;
    }
  })().finally(() => {
    if (pageActiveCancel.get(page) === cancel) {
      pageActiveCancel.delete(page);
    }
  });

  const nextTail = promise.then(
    () => undefined,
    () => undefined,
  );
  pageRenderTail.set(page, nextTail);

  return { promise, cancel };
}
