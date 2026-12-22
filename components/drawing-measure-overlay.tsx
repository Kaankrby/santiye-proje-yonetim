'use client';

import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  Check,
  Compass,
  Copy,
  Crosshair,
  Magnet,
  MapPin,
  Pentagon,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Waypoints,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  STANDARD_ARCHITECTURAL_SCALES,
  computePolygonCentroid,
  computePolygonMetrics,
  computePolylineMetrics,
  computeSegmentLengthMeters,
  formatMeasureArea,
  formatMeasureLength,
  type MeasureResult,
  type MeasureToolMode,
  type ResolvedDrawingScale,
  type SheetPoint,
  type SnapResolution,
} from '@/lib/drawing-measure';
import type { NormalizedTileBounds } from '@/lib/pdf-vector-renderer';
import { cn } from '@/lib/utils';

export type DrawingLoupeState = {
  stageX: number;
  stageY: number;
  snap: SnapResolution;
  label: string;
};

/**
 * SVG + counter-scaled labels & draggable vertex handles rendered inside
 * the transformed drawing sheet plane.
 */
export function DrawingMeasurePlaneOverlay({
  mode,
  savedMeasurements,
  activePoints,
  calibratePoints,
  hoverSnap,
  scale,
  effectiveScale,
  rotation,
  onStartVertexDrag,
  onDeleteMeasurement,
}: {
  mode: MeasureToolMode;
  savedMeasurements: MeasureResult[];
  activePoints: SheetPoint[];
  calibratePoints: SheetPoint[];
  hoverSnap: SnapResolution | null;
  scale: ResolvedDrawingScale;
  effectiveScale: number;
  rotation: 0 | 90 | 180 | 270;
  onStartVertexDrag: (index: number, event: ReactPointerEvent<HTMLButtonElement>) => void;
  onDeleteMeasurement: (id: string) => void;
}) {
  const hasAnything =
    savedMeasurements.length > 0 ||
    activePoints.length > 0 ||
    calibratePoints.length > 0 ||
    (mode !== 'off' && hoverSnap !== null);

  if (!hasAnything) return null;

  const invScale = 1 / Math.max(0.05, effectiveScale);
  const counterTransform = `rotate(${-rotation}deg) scale(${invScale})`;
  const svgStroke = Math.max(0.8, Math.min(8, 2.2 * invScale));
  const svgHalo = svgStroke * 2.1;

  const toSvgCoord = (pt: SheetPoint) => `${pt.xPercent * 10},${pt.yPercent * 10}`;

  const activePreviewPoints: SheetPoint[] =
    mode === 'calibrate'
      ? calibratePoints.length === 1 && hoverSnap
        ? [calibratePoints[0], hoverSnap.point]
        : calibratePoints
      : activePoints.length > 0 && hoverSnap && mode !== 'off'
        ? [...activePoints, hoverSnap.point]
        : activePoints;

  const activePoly =
    mode === 'area'
      ? computePolygonMetrics(
          activePreviewPoints,
          scale.metersPerPercentX,
          scale.metersPerPercentY,
        )
      : null;

  const activeLine =
    mode !== 'area'
      ? computePolylineMetrics(
          activePreviewPoints,
          scale.metersPerPercentX,
          scale.metersPerPercentY,
        )
      : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Crisp vector lines and area polygons in sheet percentage space */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {/* Completed measurements */}
        {savedMeasurements.map((m) => {
          const ptsAttr = m.points.map(toSvgCoord).join(' ');
          const strokeColor =
            m.mode === 'area' ? '#0f766e' : '#1d4ed8';
          if (m.mode === 'area' && m.points.length >= 3) {
            return (
              <g key={m.id}>
                <polygon
                  points={ptsAttr}
                  fill="rgba(15, 118, 110, 0.16)"
                  stroke="#ffffff"
                  strokeWidth={svgHalo}
                  strokeLinejoin="round"
                />
                <polygon
                  points={ptsAttr}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={svgStroke}
                  strokeLinejoin="round"
                />
              </g>
            );
          }
          return (
            <g key={m.id}>
              <polyline
                points={ptsAttr}
                fill="none"
                stroke="#ffffff"
                strokeWidth={svgHalo}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={ptsAttr}
                fill="none"
                stroke={strokeColor}
                strokeWidth={svgStroke}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* Active in-progress measurement or calibration */}
        {activePreviewPoints.length >= 2 ? (
          mode === 'area' && activePreviewPoints.length >= 3 ? (
            <g>
              <polygon
                points={activePreviewPoints.map(toSvgCoord).join(' ')}
                fill="rgba(217, 119, 6, 0.16)"
                stroke="#ffffff"
                strokeWidth={svgHalo}
                strokeLinejoin="round"
              />
              <polygon
                points={activePreviewPoints.map(toSvgCoord).join(' ')}
                fill="none"
                stroke="#d97706"
                strokeWidth={svgStroke}
                strokeDasharray={`${svgStroke * 3} ${svgStroke * 2}`}
                strokeLinejoin="round"
              />
            </g>
          ) : (
            <g>
              <polyline
                points={activePreviewPoints.map(toSvgCoord).join(' ')}
                fill="none"
                stroke="#ffffff"
                strokeWidth={svgHalo}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={activePreviewPoints.map(toSvgCoord).join(' ')}
                fill="none"
                stroke={mode === 'calibrate' ? '#dc2626' : '#d97706'}
                strokeWidth={svgStroke}
                strokeDasharray={
                  mode === 'calibrate'
                    ? `${svgStroke * 4} ${svgStroke * 2}`
                    : undefined
                }
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )
        ) : null}
      </svg>

      {/* Saved measurement segment & centroid labels */}
      {savedMeasurements.map((m) => {
        const edgeCount =
          m.mode === 'area' && m.points.length >= 3
            ? m.points.length
            : m.points.length - 1;
        const centroid = computePolygonCentroid(m.points);
        return (
          <div key={`labels-${m.id}`} className="contents">
            {Array.from({ length: Math.max(0, edgeCount) }).map((_, idx) => {
              const a = m.points[idx];
              const b = m.points[(idx + 1) % m.points.length];
              if (!a || !b) return null;
              const segLen =
                m.segmentMeters[idx] ??
                computeSegmentLengthMeters(
                  a,
                  b,
                  scale.metersPerPercentX,
                  scale.metersPerPercentY,
                );
              const midX = (a.xPercent + b.xPercent) / 2;
              const midY = (a.yPercent + b.yPercent) / 2;
              return (
                <div
                  key={`seg-${m.id}-${idx}`}
                  className="absolute h-0 w-0"
                  style={{
                    left: `${midX}%`,
                    top: `${midY}%`,
                    transform: counterTransform,
                    transformOrigin: '0 0',
                  }}
                >
                  <span className="inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-md border border-white/80 bg-[#18352e]/92 px-1.5 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap text-white shadow-md">
                    {formatMeasureLength(segLen)}
                    {m.mode === 'distance' && idx === 0 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteMeasurement(m.id);
                        }}
                        aria-label="Ölçümü sil"
                        className="pointer-events-auto ml-0.5 rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ) : null}
                  </span>
                </div>
              );
            })}

            {m.mode === 'area' && m.points.length >= 3 ? (
              <div
                className="absolute h-0 w-0"
                style={{
                  left: `${centroid.xPercent}%`,
                  top: `${centroid.yPercent}%`,
                  transform: counterTransform,
                  transformOrigin: '0 0',
                }}
              >
                <span className="inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-lg border border-[#a8dec5] bg-[#0f766e]/95 px-2 py-1 font-mono text-[11px] font-extrabold whitespace-nowrap text-white shadow-lg">
                  <span>
                    {formatMeasureArea(m.areaSqm ?? 0)} · Çevre{' '}
                    {formatMeasureLength(m.perimeterMeters ?? 0)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMeasurement(m.id);
                    }}
                    aria-label="Alan ölçümünü sil"
                    className="pointer-events-auto rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              </div>
            ) : null}

            {m.mode === 'polyline' && m.points.length >= 2 ? (
              <div
                className="absolute h-0 w-0"
                style={{
                  left: `${m.points[m.points.length - 1]?.xPercent ?? 50}%`,
                  top: `${m.points[m.points.length - 1]?.yPercent ?? 50}%`,
                  transform: counterTransform,
                  transformOrigin: '0 0',
                }}
              >
                <span className="inline-flex -translate-x-1/2 -translate-y-[145%] items-center gap-1 rounded-lg border border-blue-200 bg-[#1d4ed8]/95 px-2 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap text-white shadow-lg">
                  <span>Σ {formatMeasureLength(m.totalLengthMeters)}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMeasurement(m.id);
                    }}
                    aria-label="Ölçümü sil"
                    className="pointer-events-auto rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              </div>
            ) : null}

            {m.points.map((pt, ptIdx) => (
              <div
                key={`saved-pt-${m.id}-${ptIdx}`}
                className="absolute h-0 w-0"
                style={{
                  left: `${pt.xPercent}%`,
                  top: `${pt.yPercent}%`,
                  transform: counterTransform,
                  transformOrigin: '0 0',
                }}
              >
                <span className="block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0f766e] shadow-sm" />
              </div>
            ))}
          </div>
        );
      })}

      {/* Active in-progress live segment labels */}
      {activePreviewPoints.length >= 2
        ? Array.from({
            length:
              mode === 'area' && activePreviewPoints.length >= 3
                ? activePreviewPoints.length
                : activePreviewPoints.length - 1,
          }).map((_, idx) => {
            const a = activePreviewPoints[idx];
            const b = activePreviewPoints[(idx + 1) % activePreviewPoints.length];
            if (!a || !b) return null;
            const len = computeSegmentLengthMeters(
              a,
              b,
              scale.metersPerPercentX,
              scale.metersPerPercentY,
            );
            return (
              <div
                key={`active-seg-${idx}`}
                className="absolute h-0 w-0"
                style={{
                  left: `${(a.xPercent + b.xPercent) / 2}%`,
                  top: `${(a.yPercent + b.yPercent) / 2}%`,
                  transform: counterTransform,
                  transformOrigin: '0 0',
                }}
              >
                <span
                  className={cn(
                    'inline-flex -translate-x-1/2 -translate-y-1/2 items-center rounded-md border border-white/85 px-1.5 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap text-white shadow-md',
                    mode === 'calibrate' ? 'bg-[#dc2626]' : 'bg-[#d97706]',
                  )}
                >
                  {mode === 'calibrate'
                    ? `Kalibrasyon (${formatMeasureLength(len)})`
                    : formatMeasureLength(len)}
                </span>
              </div>
            );
          })
        : null}

      {/* Active live polygon area preview */}
      {mode === 'area' && activePoly && activePreviewPoints.length >= 3 ? (
        <div
          className="absolute h-0 w-0"
          style={{
            left: `${computePolygonCentroid(activePreviewPoints).xPercent}%`,
            top: `${computePolygonCentroid(activePreviewPoints).yPercent}%`,
            transform: counterTransform,
            transformOrigin: '0 0',
          }}
        >
          <span className="inline-flex -translate-x-1/2 -translate-y-1/2 items-center rounded-lg border border-amber-200 bg-[#b45309]/95 px-2 py-0.5 font-mono text-[11px] font-extrabold whitespace-nowrap text-white shadow-lg">
            {formatMeasureArea(activePoly.areaSqm)} ·{' '}
            {formatMeasureLength(activePoly.perimeterMeters)}
          </span>
        </div>
      ) : null}

      {/* Active polyline total preview */}
      {mode === 'polyline' && activeLine && activePreviewPoints.length >= 3 ? (
        <div
          className="absolute h-0 w-0"
          style={{
            left: `${activePreviewPoints[activePreviewPoints.length - 1]?.xPercent ?? 50}%`,
            top: `${activePreviewPoints[activePreviewPoints.length - 1]?.yPercent ?? 50}%`,
            transform: counterTransform,
            transformOrigin: '0 0',
          }}
        >
          <span className="inline-flex -translate-x-1/2 -translate-y-[150%] items-center rounded-md border border-amber-200 bg-[#b45309]/95 px-1.5 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap text-white shadow-md">
            Toplam: {formatMeasureLength(activeLine.totalLengthMeters)}
          </span>
        </div>
      ) : null}

      {/* Draggable active vertex handles (touch-friendly hit target) */}
      {(mode === 'calibrate' ? calibratePoints : activePoints).map((pt, idx) => (
        <div
          key={`handle-${idx}`}
          className="absolute h-0 w-0"
          style={{
            left: `${pt.xPercent}%`,
            top: `${pt.yPercent}%`,
            transform: counterTransform,
            transformOrigin: '0 0',
          }}
        >
          <button
            type="button"
            onPointerDown={(event) => onStartVertexDrag(idx, event)}
            aria-label={`Ölçüm noktası ${idx + 1} (ince ayar için sürükleyin)`}
            title="İnce ayar için sürükleyin"
            className="pointer-events-auto flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-move items-center justify-center rounded-full touch-none"
          >
            <span
              className={cn(
                'flex h-4 w-4 items-center justify-center rounded-full border-2 border-white text-[9px] font-extrabold text-white shadow-md',
                mode === 'calibrate' ? 'bg-[#dc2626]' : 'bg-[#d97706]',
              )}
            >
              {idx + 1}
            </span>
          </button>
        </div>
      ))}

      {/* Live snap cursor indicator */}
      {mode !== 'off' && hoverSnap ? (
        <div
          className="absolute h-0 w-0"
          style={{
            left: `${hoverSnap.point.xPercent}%`,
            top: `${hoverSnap.point.yPercent}%`,
            transform: counterTransform,
            transformOrigin: '0 0',
          }}
        >
          {hoverSnap.kind === 'vertex' ? (
            <span className="block h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-[#059669] bg-[#34d399]/35 shadow-sm" />
          ) : hoverSnap.kind === 'ortho' ? (
            <span className="block h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#d97706] bg-[#fbbf24]/25" />
          ) : (
            <span className="block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#18352e] bg-white/80" />
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Finger-offset 2.5x magnifier loupe rendered over the stage during touch-hold aiming
 * or vertex dragging so fingers never obscure the exact CAD wall corner.
 */
export function DrawingMagnifierLoupe({
  loupe,
  stageWidth,
  imageElRef,
  vectorCanvasRef,
  vectorTileBounds,
}: {
  loupe: DrawingLoupeState | null;
  stageWidth: number;
  imageElRef: RefObject<HTMLImageElement | null>;
  vectorCanvasRef: RefObject<HTMLCanvasElement | null>;
  vectorTileBounds: NormalizedTileBounds | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!loupe) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const u = loupe.snap.point.xPercent / 100;
    const v = loupe.snap.point.yPercent / 100;

    let drewSource = false;
    const vecCanvas = vectorCanvasRef.current;
    if (
      vecCanvas &&
      vecCanvas.width > 0 &&
      vecCanvas.height > 0 &&
      vectorTileBounds &&
      u >= vectorTileBounds.u0 &&
      u <= vectorTileBounds.u1 &&
      v >= vectorTileBounds.v0 &&
      v <= vectorTileBounds.v1
    ) {
      const spanU = Math.max(0.001, vectorTileBounds.u1 - vectorTileBounds.u0);
      const spanV = Math.max(0.001, vectorTileBounds.v1 - vectorTileBounds.v0);
      const cx = ((u - vectorTileBounds.u0) / spanU) * vecCanvas.width;
      const cy = ((v - vectorTileBounds.v0) / spanV) * vecCanvas.height;
      const cropRadius = Math.max(24, Math.min(vecCanvas.width, vecCanvas.height) * 0.08);
      ctx.drawImage(
        vecCanvas,
        cx - cropRadius,
        cy - cropRadius,
        cropRadius * 2,
        cropRadius * 2,
        0,
        0,
        size,
        size,
      );
      drewSource = true;
    }

    if (!drewSource) {
      const img = imageElRef.current;
      if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const cx = u * img.naturalWidth;
        const cy = v * img.naturalHeight;
        const cropRadius = Math.max(36, Math.min(img.naturalWidth, img.naturalHeight) * 0.035);
        ctx.drawImage(
          img,
          cx - cropRadius,
          cy - cropRadius,
          cropRadius * 2,
          cropRadius * 2,
          0,
          0,
          size,
          size,
        );
      }
    }

    // Precision crosshair inside loupe
    const half = size / 2;
    ctx.save();
    ctx.strokeStyle =
      loupe.snap.kind === 'vertex'
        ? '#059669'
        : loupe.snap.kind === 'ortho'
          ? '#d97706'
          : '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(half - 24, half);
    ctx.lineTo(half - 6, half);
    ctx.moveTo(half + 6, half);
    ctx.lineTo(half + 24, half);
    ctx.moveTo(half, half - 24);
    ctx.lineTo(half, half - 6);
    ctx.moveTo(half, half + 6);
    ctx.lineTo(half, half + 24);
    ctx.stroke();

    if (loupe.snap.kind === 'vertex') {
      ctx.beginPath();
      ctx.moveTo(half, half - 9);
      ctx.lineTo(half + 9, half);
      ctx.lineTo(half, half + 9);
      ctx.lineTo(half - 9, half);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(half, half, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }, [loupe, imageElRef, vectorCanvasRef, vectorTileBounds]);

  if (!loupe) return null;

  const loupeSize = 116;
  const flipBelow = loupe.stageY < 146;
  const clampedX = Math.max(
    loupeSize / 2 + 8,
    Math.min(Math.max(loupeSize, stageWidth - loupeSize / 2 - 8), loupe.stageX),
  );
  const topPx = flipBelow ? loupe.stageY + 34 : loupe.stageY - loupeSize - 34;

  return (
    <div
      className="pointer-events-none absolute z-30 flex flex-col items-center"
      style={{
        left: `${clampedX}px`,
        top: `${Math.max(8, topPx)}px`,
        transform: 'translateX(-50%)',
      }}
    >
      <div
        className={cn(
          'overflow-hidden rounded-full border-3 bg-white shadow-2xl',
          loupe.snap.kind === 'vertex'
            ? 'border-[#059669]'
            : loupe.snap.kind === 'ortho'
              ? 'border-[#d97706]'
              : 'border-[#18352e]',
        )}
        style={{ width: `${loupeSize}px`, height: `${loupeSize}px` }}
      >
        <canvas
          ref={canvasRef}
          width={232}
          height={232}
          className="h-full w-full"
        />
      </div>
      <output className="mt-1 rounded-full bg-[#18352e]/95 px-2.5 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-white shadow-lg">
        {loupe.label}
      </output>
    </div>
  );
}

/**
 * Compact measurement & scale control strip rendered below the drawing viewer toolbar.
 */
export function DrawingMeasureToolbar({
  mode,
  onSelectMode,
  resolvedScale,
  scaleOverrideDenom,
  onChangeScaleOverride,
  onPersistScale,
  canPersist,
  orthoEnabled,
  onToggleOrtho,
  vectorSnapEnabled,
  onToggleVectorSnap,
  vectorVertexCount,
  hasVectorPdf,
  activePointCount,
  savedMeasurements,
  calibratePointsCount,
  calibrateInput,
  onChangeCalibrateInput,
  onApplyCalibration,
  onClearCalibration,
  hasSavedCalibration,
  onUndoPoint,
  onFinishActive,
  onClearAll,
  onCopySummary,
  copiedSummary,
  onCreatePinFromMeasurement,
}: {
  mode: MeasureToolMode;
  onSelectMode: (next: MeasureToolMode) => void;
  resolvedScale: ResolvedDrawingScale;
  scaleOverrideDenom: number | null;
  onChangeScaleOverride: (denom: number | null) => void;
  onPersistScale: () => void;
  canPersist: boolean;
  orthoEnabled: boolean;
  onToggleOrtho: () => void;
  vectorSnapEnabled: boolean;
  onToggleVectorSnap: () => void;
  vectorVertexCount: number;
  hasVectorPdf: boolean;
  activePointCount: number;
  savedMeasurements: MeasureResult[];
  calibratePointsCount: number;
  calibrateInput: string;
  onChangeCalibrateInput: (val: string) => void;
  onApplyCalibration: () => void;
  onClearCalibration: () => void;
  hasSavedCalibration: boolean;
  onUndoPoint: () => void;
  onFinishActive: () => void;
  onClearAll: () => void;
  onCopySummary: () => void;
  copiedSummary: boolean;
  onCreatePinFromMeasurement?: () => void;
}) {
  const latestMeasurement = savedMeasurements[savedMeasurements.length - 1] ?? null;

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-[#cfe0d7] bg-[#f4faf6] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant={mode === 'distance' ? 'default' : 'outline'}
            onClick={() => onSelectMode('distance')}
            className={cn(
              'h-7 text-[11px] font-bold',
              mode === 'distance' && 'bg-[#1f5c4a] text-white hover:bg-[#184b3c]',
            )}
          >
            <Ruler className="h-3 w-3" />
            Mesafe (2N)
          </Button>
          <Button
            type="button"
            size="xs"
            variant={mode === 'polyline' ? 'default' : 'outline'}
            onClick={() => onSelectMode('polyline')}
            className={cn(
              'h-7 text-[11px] font-bold',
              mode === 'polyline' && 'bg-[#1f5c4a] text-white hover:bg-[#184b3c]',
            )}
          >
            <Waypoints className="h-3 w-3" />
            Kırık Çizgi
          </Button>
          <Button
            type="button"
            size="xs"
            variant={mode === 'area' ? 'default' : 'outline'}
            onClick={() => onSelectMode('area')}
            className={cn(
              'h-7 text-[11px] font-bold',
              mode === 'area' && 'bg-[#1f5c4a] text-white hover:bg-[#184b3c]',
            )}
          >
            <Pentagon className="h-3 w-3" />
            Alan (m²)
          </Button>
          <Button
            type="button"
            size="xs"
            variant={mode === 'calibrate' ? 'default' : 'outline'}
            onClick={() => onSelectMode('calibrate')}
            className={cn(
              'h-7 text-[11px] font-bold',
              mode === 'calibrate' && 'bg-[#b91c1c] text-white hover:bg-[#991b1b]',
            )}
          >
            <SlidersHorizontal className="h-3 w-3" />
            2N Kalibre
          </Button>
        </div>

        {/* Scale selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            htmlFor="drawing-measure-scale-select"
            className="text-[10px] font-bold text-[#3f5b53]"
          >
            Ölçek:
          </label>
          <select
            id="drawing-measure-scale-select"
            value={scaleOverrideDenom ? String(scaleOverrideDenom) : 'auto'}
            onChange={(e) => {
              const raw = e.target.value;
              onChangeScaleOverride(raw === 'auto' ? null : Number(raw));
            }}
            className="h-7 rounded-lg border border-[#c6d8cf] bg-white px-2 font-mono text-[11px] font-bold text-[#18352e]"
          >
            <option value="auto">Otomatik ({resolvedScale.label})</option>
            {STANDARD_ARCHITECTURAL_SCALES.map((denom) => (
              <option key={denom} value={String(denom)}>
                1:{denom} ({resolvedScale.paperLabel})
              </option>
            ))}
          </select>

          {canPersist && scaleOverrideDenom ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onPersistScale}
              className="h-7 border-[#b9d9ca] bg-white text-[10px] font-bold text-[#1f5c4a]"
            >
              Paftaya Kaydet
            </Button>
          ) : null}

          {canPersist && hasSavedCalibration && !scaleOverrideDenom ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onClearCalibration}
              className="h-7 border-[#e8c4bc] bg-white text-[10px] font-semibold text-[#9a3522]"
            >
              Kalibrasyonu Sıfırla
            </Button>
          ) : null}
        </div>
      </div>

      {/* Snap toggles & actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ddebe4] pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={orthoEnabled ? 'secondary' : 'outline'}
            onClick={onToggleOrtho}
            aria-pressed={orthoEnabled}
            className={cn(
              'h-6 text-[10px] font-bold',
              orthoEnabled && 'border border-[#e6c989] bg-[#fff5df] text-[#8a5a12]',
            )}
          >
            <Compass className="h-3 w-3" />
            Dik Kilit (0°/45°/90°)
          </Button>
          <Button
            type="button"
            size="xs"
            variant={vectorSnapEnabled && vectorVertexCount > 0 ? 'secondary' : 'outline'}
            disabled={!hasVectorPdf && vectorVertexCount === 0}
            onClick={onToggleVectorSnap}
            aria-pressed={vectorSnapEnabled}
            title={
              vectorVertexCount > 0
                ? `${vectorVertexCount} PDF vektör köşesi yakalama için hazır`
                : 'Vektör PDF yüklendiğinde çizgi/köşe yakalama aktif olur'
            }
            className={cn(
              'h-6 text-[10px] font-bold',
              vectorSnapEnabled &&
                vectorVertexCount > 0 &&
                'border border-[#9fd4bc] bg-[#e6f7ef] text-[#145c43]',
            )}
          >
            <Magnet className="h-3 w-3" />
            Köşe Yakala
            {vectorVertexCount > 0 ? ` (${vectorVertexCount})` : ''}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {activePointCount > 0 ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onUndoPoint}
              className="h-6 text-[10px] font-semibold"
            >
              <Undo2 className="h-3 w-3" />
              Geri Al
            </Button>
          ) : null}
          {(mode === 'polyline' && activePointCount >= 2) ||
          (mode === 'area' && activePointCount >= 3) ? (
            <Button
              type="button"
              size="xs"
              onClick={onFinishActive}
              className="h-6 bg-[#1f5c4a] text-[10px] font-bold text-white hover:bg-[#184b3c]"
            >
              <Check className="h-3 w-3" />
              Ölçümü Bitir
            </Button>
          ) : null}
          {latestMeasurement ? (
            <>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={onCopySummary}
                className="h-6 text-[10px] font-semibold"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3 w-3 text-[#1f5c4a]" />
                    Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Kopyala
                  </>
                )}
              </Button>
              {onCreatePinFromMeasurement ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={onCreatePinFromMeasurement}
                  className="h-6 border-[#dfcaa0] bg-[#fff8e8] text-[10px] font-bold text-[#875814]"
                >
                  <MapPin className="h-3 w-3" />
                  İğneye Aktar
                </Button>
              ) : null}
            </>
          ) : null}
          {activePointCount > 0 || savedMeasurements.length > 0 || calibratePointsCount > 0 ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onClearAll}
              className="h-6 text-[10px] font-semibold text-[#9a3522]"
            >
              <Trash2 className="h-3 w-3" />
              Temizle
            </Button>
          ) : null}
        </div>
      </div>

      {/* Inline 2-point calibration bar */}
      {mode === 'calibrate' ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#f1c4b8] bg-[#fff5f2] px-2.5 py-2 text-[11px] text-[#7f281a]">
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#b91c1c]" />
          {calibratePointsCount < 2 ? (
            <span className="font-semibold">
              Kalibrasyon ({calibratePointsCount}/2): Bilinen bir mesafenin (örn. kapı veya aks arası) iki ucunu paftada seçin.
            </span>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onApplyCalibration();
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <label
                htmlFor="drawing-calibrate-meters"
                className="font-bold text-[#7f281a]"
              >
                Gerçek Mesafe (metre):
              </label>
              <input
                id="drawing-calibrate-meters"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={calibrateInput}
                onChange={(e) => onChangeCalibrateInput(e.target.value)}
                placeholder="Örn: 8.00"
                className="h-7 w-24 rounded-md border border-[#e3b0a3] bg-white px-2 font-mono text-xs font-bold text-[#1d302e]"
              />
              <Button
                type="submit"
                size="xs"
                className="h-7 bg-[#b91c1c] text-[11px] font-bold text-white hover:bg-[#991b1b]"
              >
                <Check className="h-3 w-3" />
                Ölçeği Uygula
              </Button>
            </form>
          )}
        </div>
      ) : (
        <output className="block text-[10px] font-medium text-[#4a665d]">
          Mobilde noktaya <strong>dokunun</strong> veya hassas seçim için{' '}
          <strong>basılı tutup büyüteçle kaydırın</strong>; yerleştirilen
          numaralı noktaları sürükleyip ince ayar yapabilirsiniz.
          {latestMeasurement ? (
            <span className="ml-1.5 font-mono font-bold text-[#18352e]">
              · Son ölçüm:{' '}
              {latestMeasurement.mode === 'area'
                ? `${formatMeasureArea(latestMeasurement.areaSqm ?? 0)} (Çevre ${formatMeasureLength(latestMeasurement.perimeterMeters ?? 0)})`
                : formatMeasureLength(latestMeasurement.totalLengthMeters)}
            </span>
          ) : null}
        </output>
      )}
    </div>
  );
}
