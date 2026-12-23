'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  BookOpen,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  Layers,
  List,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  Ruler,
  Search,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

import {
  DrawingMagnifierLoupe,
  DrawingMeasurePlaneOverlay,
  DrawingMeasureToolbar,
  type DrawingLoupeState,
} from '@/components/drawing-measure-overlay';
import { RoomQrModal } from '@/components/room-qr-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { APP_SHORT_NAME, DEFAULT_PROJECT_CODE } from '@/lib/app-config';
import { bimSvgToSafeDataUrl } from '@/lib/bim-package-import';
import {
  applyOrthoSnap,
  buildMeasurementSummaryText,
  computeCalibrationFromTwoPoints,
  computePolygonCentroid,
  computePolygonMetrics,
  computePolylineMetrics,
  computeSegmentLengthMeters,
  findNearestVectorVertex,
  formatMeasureArea,
  formatMeasureLength,
  resolveDrawingScale,
  type MeasureResult,
  type MeasureToolMode,
  type SheetPoint,
  type SnapResolution,
} from '@/lib/drawing-measure';
import {
  DRIVE_DOCUMENTS_ROOT_FOLDER_URL,
  buildRoomDriveFloorFolder,
  buildRoomDriveFolderName,
  formatArchiveDateStamp,
  sanitizeDriveSegment,
} from '@/lib/drive-folders';
import { prepareFieldPhotoAttachment } from '@/lib/drive-upload';
import { formatAuditDate } from '@/lib/format';
import {
  computeVisibleSheetBounds,
  isVisibleBoundsCoveredByTile,
  loadPdfVectorHandle,
  renderPdfViewportTile,
  type NormalizedTileBounds,
  type PdfVectorHandle,
} from '@/lib/pdf-vector-renderer';
import {
  DRAWING_DISCIPLINES,
  DRAWING_FLOORS,
  DRAWING_FLOOR_LABELS,
  DRAWING_PIN_CATEGORIES,
  REVIT_MAIN_CATEGORIES,
  clampHotspotPercent,
  compareDrawingSheetCodes,
  convertFileToDrawingWebpPages,
  findNearestRoomHotspot,
  inferDrawingCodeFromFilename,
  inferDrawingDisciplineFromText,
  inferDrawingFloorFromText,
  inferRevitSheetGrouping,
  isLegacyDriveSeedSheet,
  isLocalPublicDrawingPath,
  mergeProjectDrawings,
  normalizeDrawingCode,
  parseDrawingCatalogManifest,
  resolveDrawingAssetUrl,
  serializeDrawingCatalogManifest,
  type DrawingDiscipline,
  type DrawingFieldPin,
  type DrawingFloor,
  type DrawingFloorPlanVector,
  type DrawingRevisionEntry,
  type DrawingRoomHotspot,
  type DrawingRoomOverlay,
  type ProjectDrawingSheet,
} from '@/lib/project-drawings';
import {
  computeRoomProgress,
  resolveRoomByCode,
  sortRoomsByFloorAndCode,
  type FieldPhotoAttachment,
  type RoomHandover,
} from '@/lib/room-handover';
import { cn } from '@/lib/utils';

type PendingManifestImport = {
  fileName: string;
  sheets: ProjectDrawingSheet[];
  errors: string[];
  warnings: string[];
};

type ViewportState = {
  scale: number | null;
  panX: number;
  panY: number;
  rotation: 0 | 90 | 180 | 270;
};

type PointerPoint = {
  x: number;
  y: number;
};

type SingleDragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startPanX: number;
  startPanY: number;
  moved: boolean;
};

type PinchState = {
  dist: number;
  midX: number;
  midY: number;
  startScale: number;
  startPanX: number;
  startPanY: number;
};

type StageMetrics = {
  stageWidth: number;
  stageHeight: number;
  rawWidth: number;
  rawHeight: number;
  rotation: 0 | 90 | 180 | 270;
};

const MAX_ZOOM_SCALE = 12;
const MAX_PIN_PHOTOS = 4;
const REVIT_PRESS_SOURCE_TAG = 'Revit Press Güncel Set';

const REVIT_MCP_GUIDE_PROMPT = `Yerel Revit MCP bağlantısını kullanarak açık proje modelindeki tüm aktif ViewSheet paftalarını (MIM-*, MUT-*, RCP-*, HVAC-*, DAV-*, SAFT-*, ELK-*) kontrol et:
1. Seçili paftaları Revit Press / Print (Vector Processing, 300 DPI) ile Sheet Number + Revision adıyla ayrı vektörel PDF dosyaları olarak tek klasöre dışa aktar.
2. Vektörel PDF içinde mahal etiketlerinin (ör. PRJ/101/001 veya M-101) ve antet kodlarının metin katmanında korunduğunu doğrula (web yükleyicisi bunları otomatik hotspot olarak okur).
3. Çıkan PDF dosyalarını Proje Yönetimi > Projeler & Paftalar > "Yeni Proje / PDF Yükle" penceresine topluca sürükleyip bırakmaya hazırla.`;

function isSupportedDrawingFile(file: File): boolean {
  return (
    file.type === 'application/pdf' ||
    /\.pdf$/i.test(file.name) ||
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)
  );
}

function isGenericDrawingCode(code: string): boolean {
  const norm = normalizeDrawingCode(code);
  if (!norm) return true;
  if (
    /^(PAFTA|PLAN|SHEET|DRAWING|EXPORT|REVIT|PDF|PRINT|SCAN|IMG|IMAGE|PAGE|TEST|UNTITLED)([_-]?\d+)?$/.test(
      norm,
    )
  ) {
    return true;
  }
  return !/^(?:(?:MIM|MUT|RCP|HVAC|DAV|ELK|SAFT|MEK|YNG|ARC|KES|DET|PLN|[AMESP])-\d|\d{3}-\d)/.test(
    norm,
  );
}

function getSheetRevitGrouping(sheet: {
  code: string;
  title?: string;
  mainCategory?: string;
  subCategory?: string;
}): { mainCategory: string; subCategory: string } {
  const inferred = inferRevitSheetGrouping(sheet.code, sheet.title ?? '');
  return {
    mainCategory: sheet.mainCategory?.trim() || inferred.mainCategory,
    subCategory: sheet.subCategory?.trim() || inferred.subCategory,
  };
}

function getMainCategoryOrder(mainCategory: string): number {
  const idx = REVIT_MAIN_CATEGORIES.findIndex((cat) => cat.id === mainCategory);
  return idx >= 0 ? idx : REVIT_MAIN_CATEGORIES.length;
}

function getMainCategoryLabel(mainCategory: string): string {
  const found = REVIT_MAIN_CATEGORIES.find((cat) => cat.id === mainCategory);
  return found?.label ?? mainCategory;
}

function buildStemTitle(
  fileName: string,
  pageNumber = 1,
  totalPages = 1,
): string {
  const stem = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  const base = stem || 'Proje Paftası';
  if (totalPages <= 1) return base;
  return `${base} (Sayfa ${pageNumber})`;
}

function isPinIssueCategory(category: string): boolean {
  return category === 'Eksik / Punch' || category === 'Çakışma';
}

function computeFitScale(metrics: StageMetrics): number {
  const isQuarterTurn = metrics.rotation % 180 === 90;
  const rotW = isQuarterTurn ? metrics.rawHeight : metrics.rawWidth;
  const rotH = isQuarterTurn ? metrics.rawWidth : metrics.rawHeight;
  if (
    metrics.stageWidth <= 0 ||
    metrics.stageHeight <= 0 ||
    rotW <= 0 ||
    rotH <= 0
  ) {
    return 0.25;
  }
  const pad = metrics.stageWidth < 500 ? 16 : 28;
  const availW = Math.max(120, metrics.stageWidth - pad);
  const availH = Math.max(120, metrics.stageHeight - pad);
  return Math.min(2, Math.max(0.05, Math.min(availW / rotW, availH / rotH)));
}

function clampScaleForMetrics(scale: number, metrics: StageMetrics): number {
  const fit = computeFitScale(metrics);
  const minScale = Math.min(0.08, fit * 0.6);
  return Math.min(MAX_ZOOM_SCALE, Math.max(minScale, scale));
}

function getHotspotToneClasses(
  status: 'Teslim Edildi' | 'Eksikli' | 'Devam Ediyor' | 'Planlandı' | null,
  selected: boolean,
): string {
  const ring = selected ? 'ring-3 ring-[#18352e] scale-110' : '';
  switch (status) {
    case 'Teslim Edildi':
      return cn(
        'border-[#a8dec5] bg-[#1f6f52] text-white shadow-md hover:bg-[#195a42]',
        ring,
      );
    case 'Eksikli':
      return cn(
        'border-[#f6c4b8] bg-[#c04930] text-white shadow-md hover:bg-[#a63b25]',
        ring,
      );
    case 'Devam Ediyor':
      return cn(
        'border-[#f2d08c] bg-[#b57316] text-white shadow-md hover:bg-[#995f10]',
        ring,
      );
    case 'Planlandı':
    default:
      return cn(
        'border-[#cbd8d3] bg-[#36564d] text-white shadow-md hover:bg-[#27413a]',
        ring,
      );
  }
}

function suggestNextRevision(
  sheets: ProjectDrawingSheet[],
  candidateCode: string,
): string {
  const normalized = normalizeDrawingCode(candidateCode);
  const existing = sheets.find(
    (item) => normalizeDrawingCode(item.code) === normalized,
  );
  if (!existing) return 'Rev.01';
  const revMatch = /(\d+)\s*$/.exec(existing.revision.trim());
  if (revMatch?.[1]) {
    const nextNum = Number.parseInt(revMatch[1], 10) + 1;
    const prefix = existing.revision
      .trim()
      .slice(0, existing.revision.trim().length - revMatch[1].length);
    return `${prefix}${String(nextNum).padStart(revMatch[1].length, '0')}`;
  }
  return `${existing.revision.trim()}.1`;
}

function makePinId(): string {
  return `pin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function DrawingPhotoLightbox({
  photo,
  onClose,
}: {
  photo: FieldPhotoAttachment | null;
  onClose: () => void;
}) {
  if (!photo) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Fotoğraf önizlemesini kapat"
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />
      <dialog
        open
        aria-label={photo.caption || 'Saha iğnesi fotoğraf önizlemesi'}
        className="relative z-10 m-0 max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#e5ede9] px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#203230]">
              {photo.caption || 'Saha fotoğrafı'}
            </p>
            <p className="text-[10px] text-[#5c726b]">
              {photo.addedBy} · {formatAuditDate(photo.addedAt)}
              {photo.driveStatus === 'synced'
                ? ' · Google Drive’da arşivlendi'
                : photo.driveStatus === 'failed'
                  ? ` · Drive hatası: ${photo.driveError || 'Yerel kopya korundu'}`
                  : photo.driveStatus === 'local'
                    ? ' · Yerel kopya'
                    : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {photo.driveUrl ? (
              <a
                href={photo.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-2.5 text-[11px] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Drive’da Aç
              </a>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Fotoğrafı kapat"
              className="h-8 w-8 shrink-0 rounded-lg text-[#355249]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex max-h-[75vh] items-center justify-center bg-[#0f1c19] p-3">
          {/* oxlint-disable-next-line next/no-img-element */}
          <img
            src={photo.dataUrl}
            alt={photo.caption || 'Saha iğnesi fotoğrafı'}
            className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
          />
        </div>
      </dialog>
    </div>
  );
}

function ArchitecturalBlueprintFallback({
  sheet,
  width,
  height,
  revision,
  loadingUrl,
  urlFailed,
}: {
  sheet: ProjectDrawingSheet;
  width: number;
  height: number;
  revision: string;
  loadingUrl: boolean;
  urlFailed: boolean;
}) {
  const safeW = Math.max(800, width || 1600);
  const safeH = Math.max(560, height || 1131);
  const framePad = Math.round(Math.min(safeW, safeH) * 0.03);
  const innerW = safeW - framePad * 2;
  const innerH = safeH - framePad * 2;
  const titleBlockW = Math.min(Math.round(safeW * 0.34), 920);
  const titleBlockH = Math.min(Math.round(safeH * 0.16), 300);
  const titleX = safeW - framePad - titleBlockW;
  const titleY = safeH - framePad - titleBlockH;
  const gridStep = Math.max(120, Math.round(Math.min(safeW, safeH) / 10));

  const verticalTicks: number[] = [];
  for (let x = framePad + gridStep; x < safeW - framePad; x += gridStep) {
    verticalTicks.push(x);
  }
  const horizontalTicks: number[] = [];
  for (let y = framePad + gridStep; y < safeH - framePad; y += gridStep) {
    horizontalTicks.push(y);
  }

  return (
    <svg
      viewBox={`0 0 ${safeW} ${safeH}`}
      className="h-full w-full select-none bg-[#f4f9f7]"
      aria-label={`${sheet.code} ${sheet.title} vektör pafta önizlemesi`}
    >
      <defs>
        <pattern
          id={`bp-grid-${sheet.id}`}
          width={gridStep}
          height={gridStep}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
            fill="none"
            stroke="#d4e4dc"
            strokeWidth={Math.max(1, safeW * 0.0006)}
          />
        </pattern>
      </defs>

      <rect width={safeW} height={safeH} fill="#f4f9f7" />
      <rect
        x={framePad}
        y={framePad}
        width={innerW}
        height={innerH}
        fill={`url(#bp-grid-${sheet.id})`}
        stroke="#1d4d3f"
        strokeWidth={Math.max(2, safeW * 0.0016)}
      />

      <rect
        x={framePad + 12}
        y={framePad + 12}
        width={innerW - 24}
        height={innerH - 24}
        fill="none"
        stroke="#7da695"
        strokeWidth={Math.max(1, safeW * 0.0007)}
      />

      {verticalTicks.map((x, idx) => (
        <g key={`vx-${x}`}>
          <line
            x1={x}
            y1={framePad}
            x2={x}
            y2={framePad + 16}
            stroke="#366b5b"
            strokeWidth={Math.max(1, safeW * 0.0008)}
          />
          <text
            x={x}
            y={framePad - Math.max(8, safeH * 0.008)}
            textAnchor="middle"
            fill="#477366"
            fontSize={Math.max(16, Math.round(safeW * 0.011))}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight="700"
          >
            {String.fromCharCode(65 + (idx % 26))}
          </text>
        </g>
      ))}

      {horizontalTicks.map((y, idx) => (
        <g key={`hy-${y}`}>
          <line
            x1={framePad}
            y1={y}
            x2={framePad + 16}
            y2={y}
            stroke="#366b5b"
            strokeWidth={Math.max(1, safeW * 0.0008)}
          />
          <text
            x={framePad - Math.max(8, safeW * 0.006)}
            y={y + Math.max(5, safeH * 0.004)}
            textAnchor="end"
            fill="#477366"
            fontSize={Math.max(16, Math.round(safeW * 0.011))}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight="700"
          >
            {idx + 1}
          </text>
        </g>
      ))}

      {/* Subtle architectural schematic crosshairs */}
      <g
        stroke="#b8d1c6"
        strokeWidth={Math.max(1, safeW * 0.0008)}
        strokeDasharray="12 10"
        fill="none"
      >
        <rect
          x={framePad + innerW * 0.14}
          y={framePad + innerH * 0.16}
          width={innerW * 0.72}
          height={innerH * 0.56}
        />
        <line
          x1={framePad + innerW * 0.14}
          y1={framePad + innerH * 0.44}
          x2={framePad + innerW * 0.86}
          y2={framePad + innerH * 0.44}
        />
        <line
          x1={framePad + innerW * 0.5}
          y1={framePad + innerH * 0.16}
          x2={framePad + innerW * 0.5}
          y2={framePad + innerH * 0.72}
        />
      </g>

      {/* Center water-mark badge */}
      <g transform={`translate(${safeW / 2}, ${safeH * 0.43})`}>
        <rect
          x={-Math.round(safeW * 0.24)}
          y={-Math.round(safeH * 0.08)}
          width={Math.round(safeW * 0.48)}
          height={Math.round(safeH * 0.16)}
          rx={18}
          fill="#ffffff"
          fillOpacity="0.92"
          stroke="#9ec2b2"
          strokeWidth={Math.max(2, safeW * 0.0012)}
        />
        <text
          x={0}
          y={-Math.round(safeH * 0.02)}
          textAnchor="middle"
          fill="#18352e"
          fontSize={Math.max(26, Math.round(safeW * 0.022))}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="800"
        >
          {sheet.code} · {revision}
        </text>
        <text
          x={0}
          y={Math.round(safeH * 0.018)}
          textAnchor="middle"
          fill="#2d5b4c"
          fontSize={Math.max(18, Math.round(safeW * 0.013))}
          fontWeight="700"
        >
          {sheet.title}
        </text>
        <text
          x={0}
          y={Math.round(safeH * 0.048)}
          textAnchor="middle"
          fill="#627b72"
          fontSize={Math.max(14, Math.round(safeW * 0.01))}
          fontWeight="600"
        >
          {loadingUrl
            ? 'İmzalı WebP pafta yükleniyor…'
            : urlFailed
              ? 'Pafta görseli yüklenemedi — vektör modunda çalışılıyor'
              : 'Çevrimdışı / Vektör Önizleme Modu (Hotspot ve iğneler aktif)'}
        </text>
      </g>

      {/* Architectural Title Block */}
      <g>
        <rect
          x={titleX}
          y={titleY}
          width={titleBlockW}
          height={titleBlockH}
          fill="#ffffff"
          fillOpacity="0.96"
          stroke="#1d4d3f"
          strokeWidth={Math.max(2, safeW * 0.0014)}
        />
        <line
          x1={titleX}
          y1={titleY + titleBlockH * 0.34}
          x2={titleX + titleBlockW}
          y2={titleY + titleBlockH * 0.34}
          stroke="#7da695"
          strokeWidth={Math.max(1, safeW * 0.0008)}
        />
        <line
          x1={titleX}
          y1={titleY + titleBlockH * 0.68}
          x2={titleX + titleBlockW}
          y2={titleY + titleBlockH * 0.68}
          stroke="#7da695"
          strokeWidth={Math.max(1, safeW * 0.0008)}
        />
        <text
          x={titleX + 20}
          y={titleY + titleBlockH * 0.22}
          fill="#9a6b2b"
          fontSize={Math.max(15, Math.round(safeW * 0.011))}
          fontWeight="800"
        >
          {APP_SHORT_NAME.toLocaleUpperCase('tr-TR')} ·{' '}
          {sheet.discipline.toLocaleUpperCase('tr-TR')}
        </text>
        <text
          x={titleX + 20}
          y={titleY + titleBlockH * 0.56}
          fill="#18352e"
          fontSize={Math.max(18, Math.round(safeW * 0.014))}
          fontWeight="800"
        >
          {sheet.code} — {sheet.title}
        </text>
        <text
          x={titleX + 20}
          y={titleY + titleBlockH * 0.87}
          fill="#4a665d"
          fontSize={Math.max(14, Math.round(safeW * 0.01))}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="600"
        >
          {DRAWING_FLOOR_LABELS[sheet.floor]} · {revision} · {safeW}×{safeH} px
        </text>
      </g>
    </svg>
  );
}

export function ProjectDrawingsView({
  sheets,
  rooms,
  floorPlansByKey,
  signedUrls,
  loadingUrls = false,
  actorLabel,
  canEdit,
  isLive,
  initialFloor = 'all',
  onRequestSignedUrls,
  onUpdateSheets,
  onOpenBimImport,
  onUploadSheetAsset,
  onUploadSourcePdfToDrive,
  onOpenRoom,
  onCreatePinKanbanIssue,
  onCreatePinRoomPunch,
  onOpenKanbanIssue,
}: {
  sheets: ProjectDrawingSheet[];
  rooms: RoomHandover[];
  floorPlansByKey?: Record<string, DrawingFloorPlanVector>;
  signedUrls: Record<string, string>;
  loadingUrls?: boolean;
  actorLabel: string;
  canEdit: boolean;
  isLive: boolean;
  initialFloor?: string;
  onRequestSignedUrls?: (paths: string[]) => Promise<Record<string, string>>;
  onUpdateSheets: (nextSheets: ProjectDrawingSheet[]) => Promise<void> | void;
  onOpenBimImport?: () => void;
  onUploadSheetAsset?: (
    path: string,
    blob: Blob,
    contentType: string,
  ) => Promise<void>;
  onUploadSourcePdfToDrive?: (
    file: File,
    sheetCode: string,
    revision: string,
  ) => Promise<string | undefined>;
  onOpenRoom?: (roomCode: string) => void;
  onCreatePinKanbanIssue?: (input: {
    sheet: ProjectDrawingSheet;
    pinTitle: string;
    pinNote: string;
    category: string;
    roomCode?: string;
    linkedPunchId?: string;
    xPercent: number;
    yPercent: number;
    photos: FieldPhotoAttachment[];
  }) => Promise<string | undefined>;
  onCreatePinRoomPunch?: (input: {
    sheet: ProjectDrawingSheet;
    roomCode: string;
    description: string;
    photos: FieldPhotoAttachment[];
    punchId?: string;
    linkedKanbanCode?: string;
  }) => Promise<string | undefined>;
  onOpenKanbanIssue?: (issueCode: string) => void;
}) {
  const normalizedInitialFloor: DrawingFloor | 'all' = DRAWING_FLOORS.includes(
    initialFloor as DrawingFloor,
  )
    ? (initialFloor as DrawingFloor)
    : 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [floorFilter, setFloorFilter] = useState<DrawingFloor | 'all'>(
    normalizedInitialFloor,
  );
  const [disciplineFilter, setDisciplineFilter] = useState<
    DrawingDiscipline | 'all'
  >('all');
  const [mainCategoryFilter, setMainCategoryFilter] = useState<string>('all');
  const [browserTreeMode, setBrowserTreeMode] = useState<'tree' | 'flat'>(
    'tree',
  );
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const [showArchived, setShowArchived] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string>(() => {
    const preferred = sheets.find(
      (s) => !s.isArchived && normalizeDrawingCode(s.code) === '101-01',
    );
    return (
      preferred?.code ??
      sheets.find((s) => !s.isArchived)?.code ??
      sheets[0]?.code ??
      ''
    );
  });
  const [selectedRevisionPath, setSelectedRevisionPath] = useState<string>('');

  const [viewport, setViewport] = useState<ViewportState>({
    scale: null,
    panX: 0,
    panY: 0,
    rotation: 0,
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOverlays, setShowOverlays] = useState(true);
  const [pinMode, setPinMode] = useState(false);

  const [selectedHotspotCode, setSelectedHotspotCode] = useState<string | null>(
    null,
  );
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [draftPinCoords, setDraftPinCoords] = useState<{
    xPercent: number;
    yPercent: number;
  } | null>(null);
  const [draftPinTitle, setDraftPinTitle] = useState('');
  const [draftPinCategory, setDraftPinCategory] = useState<string>(
    DRAWING_PIN_CATEGORIES[0],
  );
  const [draftPinRoomCode, setDraftPinRoomCode] = useState('');
  const [draftPinNote, setDraftPinNote] = useState('');
  const [draftPinPhotos, setDraftPinPhotos] = useState<FieldPhotoAttachment[]>(
    [],
  );
  const [draftPinPhotoBusy, setDraftPinPhotoBusy] = useState(false);
  const [draftPinPhotoError, setDraftPinPhotoError] = useState('');
  const [draftPinSaveBusy, setDraftPinSaveBusy] = useState(false);
  const [createPinKanban, setCreatePinKanban] = useState(false);
  const [createPinPunch, setCreatePinPunch] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<FieldPhotoAttachment | null>(
    null,
  );
  const [qrModalRooms, setQrModalRooms] = useState<RoomHandover[]>([]);
  const [qrModalTitle, setQrModalTitle] = useState('');

  // Vector PDF HD Zoom & CAD Vertex Snap state
  const [vectorHdMode, setVectorHdMode] = useState<'auto' | 'on' | 'off'>(
    'auto',
  );
  const [vectorHandle, setVectorHandle] = useState<PdfVectorHandle | null>(
    null,
  );
  const [vectorErrorUrl, setVectorErrorUrl] = useState<string | null>(null);
  const [vectorTileState, setVectorTileState] = useState<{
    pdfUrl: string;
    pageNumber: number;
    bounds: NormalizedTileBounds;
    scale: number;
    rotation: 0 | 90 | 180 | 270;
    ready: boolean;
  } | null>(null);
  const vectorTileStateRef = useRef(vectorTileState);
  const [isStageInteracting, setIsStageInteracting] = useState(false);
  const imageElRef = useRef<HTMLImageElement | null>(null);
  const vectorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vectorRenderCancelRef = useRef<(() => void) | null>(null);

  // Interactive scale, measurement & touch-loupe state
  const [measureMode, setMeasureMode] = useState<MeasureToolMode>('off');
  const [savedMeasurements, setSavedMeasurements] = useState<MeasureResult[]>(
    [],
  );
  const [activeMeasurePoints, setActiveMeasurePoints] = useState<SheetPoint[]>(
    [],
  );
  const [calibratePoints, setCalibratePoints] = useState<SheetPoint[]>([]);
  const [calibrateInput, setCalibrateInput] = useState('1.00');
  const [hoverSnap, setHoverSnap] = useState<SnapResolution | null>(null);
  const [orthoSnapEnabled, setOrthoSnapEnabled] = useState(true);
  const [vectorSnapEnabled, setVectorSnapEnabled] = useState(true);
  const [scaleOverrideDenom, setScaleOverrideDenom] = useState<number | null>(
    null,
  );
  const [localCalibration, setLocalCalibration] = useState<
    Record<string, { mx: number; my: number }>
  >({});
  const [loupeState, setLoupeState] = useState<DrawingLoupeState | null>(null);
  const [copiedMeasureSummary, setCopiedMeasureSummary] = useState(false);
  const draggingVertexRef = useRef<{
    pointerId: number;
    index: number;
    isCalibrate: boolean;
  } | null>(null);
  const touchAimRef = useRef<{
    pointerId: number;
    timerId: number | null;
    active: boolean;
  } | null>(null);
  const measureIdCounterRef = useRef(0);

  const [extraSignedUrls, setExtraSignedUrls] = useState<
    Record<string, string>
  >({});
  const [failedImageUrls, setFailedImageUrls] = useState<
    Record<string, boolean>
  >({});
  const [naturalImageDims, setNaturalImageDims] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(
    { width: 800, height: 560 },
  );

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadCode, setUploadCode] = useState('');
  const [uploadCodeManuallyEdited, setUploadCodeManuallyEdited] =
    useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFloor, setUploadFloor] = useState<DrawingFloor>('00 FFL');
  const [uploadDiscipline, setUploadDiscipline] =
    useState<DrawingDiscipline>('Mimari');
  const [uploadRevision, setUploadRevision] = useState('Rev.01');
  const [uploadRevisionManuallyEdited, setUploadRevisionManuallyEdited] =
    useState(false);
  const [uploadNote, setUploadNote] = useState('');
  const [backupToDrive, setBackupToDrive] = useState(true);
  const [hideLegacyAfterUpload, setHideLegacyAfterUpload] = useState(false);
  const [isDragOverUpload, setIsDragOverUpload] = useState(false);
  const [showRevitGuide, setShowRevitGuide] = useState(false);
  const [guideCopied, setGuideCopied] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [uploadProgressPercent, setUploadProgressPercent] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [pendingManifestImport, setPendingManifestImport] =
    useState<PendingManifestImport | null>(null);
  const [manifestImportBusy, setManifestImportBusy] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const manifestFileInputRef = useRef<HTMLInputElement | null>(null);
  const requestedPathsRef = useRef<Set<string>>(new Set());
  const localObjectUrlsRef = useRef<string[]>([]);
  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const singleDragRef = useRef<SingleDragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const wasPinchRef = useRef(false);

  const readOnly = isLive && !canEdit;

  const pendingManifestPreview = useMemo(() => {
    if (!pendingManifestImport) return null;
    const existingCodes = new Set(
      sheets.map((sheet) => normalizeDrawingCode(sheet.code)),
    );
    let newCount = 0;
    let updatedCount = 0;
    for (const incoming of pendingManifestImport.sheets) {
      if (existingCodes.has(normalizeDrawingCode(incoming.code))) {
        updatedCount += 1;
      } else {
        newCount += 1;
      }
    }
    return {
      ...pendingManifestImport,
      newCount,
      updatedCount,
    };
  }, [pendingManifestImport, sheets]);

  const roomByCode = useMemo(() => {
    const map = new Map<string, RoomHandover>();
    for (const room of rooms) {
      map.set(room.code.trim().toUpperCase(), room);
    }
    return map;
  }, [rooms]);

  const roomProgressMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeRoomProgress>>();
    for (const room of rooms) {
      map.set(room.code.trim().toUpperCase(), computeRoomProgress(room));
    }
    return map;
  }, [rooms]);

  const resolveHotspotRoom = useMemo(
    () =>
      (rawCode: string): RoomHandover | null => {
        const clean = rawCode.trim().toUpperCase();
        if (!clean) return null;
        return roomByCode.get(clean) ?? resolveRoomByCode(rooms, rawCode);
      },
    [roomByCode, rooms],
  );

  const mergedUrls = useMemo(
    () => ({ ...extraSignedUrls, ...signedUrls }),
    [extraSignedUrls, signedUrls],
  );

  const archivedCount = useMemo(
    () => sheets.filter((s) => s.isArchived === true).length,
    [sheets],
  );

  const activeSheets = useMemo(
    () => sheets.filter((s) => !s.isArchived),
    [sheets],
  );

  const activeDeliverySummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sheet of activeSheets) {
      const tag = sheet.sourceTag?.trim();
      if (!tag || tag === 'Drive Arşiv Seti') continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    let bestTag = '';
    let bestCount = 0;
    for (const [tag, count] of counts.entries()) {
      if (count > bestCount || (count === bestCount && tag > bestTag)) {
        bestTag = tag;
        bestCount = count;
      }
    }
    return bestCount > 0 ? { tag: bestTag, count: bestCount } : null;
  }, [activeSheets]);

  const legacyActiveCount = useMemo(
    () =>
      sheets.filter((s) => !s.isArchived && isLegacyDriveSeedSheet(s)).length,
    [sheets],
  );

  const visiblePool = useMemo(
    () => (showArchived ? sheets : activeSheets),
    [showArchived, sheets, activeSheets],
  );

  const floorCounts = useMemo(() => {
    const counts = new Map<DrawingFloor, number>();
    for (const sheet of visiblePool) {
      counts.set(sheet.floor, (counts.get(sheet.floor) ?? 0) + 1);
    }
    return counts;
  }, [visiblePool]);

  const disciplineCounts = useMemo(() => {
    const counts = new Map<DrawingDiscipline, number>();
    for (const sheet of visiblePool) {
      counts.set(sheet.discipline, (counts.get(sheet.discipline) ?? 0) + 1);
    }
    return counts;
  }, [visiblePool]);

  const mainCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sheet of visiblePool) {
      const { mainCategory } = getSheetRevitGrouping(sheet);
      counts.set(mainCategory, (counts.get(mainCategory) ?? 0) + 1);
    }
    return counts;
  }, [visiblePool]);

  const extraMainCategories = useMemo(() => {
    const known = new Set<string>(REVIT_MAIN_CATEGORIES.map((cat) => cat.id));
    return Array.from(mainCategoryCounts.keys())
      .filter((id) => !known.has(id))
      .sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
      );
  }, [mainCategoryCounts]);

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');

  const filteredSheets = useMemo(() => {
    return visiblePool
      .filter((sheet) => {
        const grouping = getSheetRevitGrouping(sheet);
        if (
          mainCategoryFilter !== 'all' &&
          grouping.mainCategory !== mainCategoryFilter
        ) {
          return false;
        }
        if (floorFilter !== 'all' && sheet.floor !== floorFilter) return false;
        if (
          disciplineFilter !== 'all' &&
          sheet.discipline !== disciplineFilter
        ) {
          return false;
        }
        if (!normalizedQuery) return true;
        const hotspotHaystack = sheet.roomHotspots
          .map((h) => {
            const matchedRoom = resolveHotspotRoom(h.roomCode);
            return [h.roomCode, h.label, h.roomName, matchedRoom?.name]
              .filter(Boolean)
              .join(' ');
          })
          .join(' ');
        const haystack = [
          sheet.code,
          sheet.title,
          sheet.discipline,
          sheet.floor,
          DRAWING_FLOOR_LABELS[sheet.floor],
          sheet.revision,
          sheet.sourcePdfName,
          sheet.sourceTag,
          grouping.mainCategory,
          grouping.subCategory,
          hotspotHaystack,
        ]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('tr-TR');
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => {
        const archivedDiff =
          Number(Boolean(a.isArchived)) - Number(Boolean(b.isArchived));
        if (archivedDiff !== 0) return archivedDiff;
        return compareDrawingSheetCodes(a.code, b.code);
      });
  }, [
    visiblePool,
    mainCategoryFilter,
    floorFilter,
    disciplineFilter,
    normalizedQuery,
    resolveHotspotRoom,
  ]);

  const preferredActiveFallback =
    filteredSheets.find((s) => normalizeDrawingCode(s.code) === '101-01') ??
    filteredSheets[0] ??
    visiblePool.find((s) => normalizeDrawingCode(s.code) === '101-01') ??
    visiblePool[0] ??
    null;

  const activeSheet =
    filteredSheets.find(
      (s) =>
        normalizeDrawingCode(s.code) === normalizeDrawingCode(selectedCode),
    ) ??
    visiblePool.find(
      (s) =>
        normalizeDrawingCode(s.code) === normalizeDrawingCode(selectedCode),
    ) ??
    preferredActiveFallback;

  const activeSheetGrouping = activeSheet
    ? getSheetRevitGrouping(activeSheet)
    : null;
  const activeSubKey = activeSheetGrouping
    ? `sub:${activeSheetGrouping.mainCategory}::${activeSheetGrouping.subCategory}`
    : '';
  const hasAutoExpandFilters =
    Boolean(normalizedQuery) ||
    floorFilter !== 'all' ||
    disciplineFilter !== 'all';

  const browserTree = useMemo(() => {
    const byMain = new Map<string, Map<string, ProjectDrawingSheet[]>>();

    for (const sheet of filteredSheets) {
      const { mainCategory, subCategory } = getSheetRevitGrouping(sheet);
      let subMap = byMain.get(mainCategory);
      if (!subMap) {
        subMap = new Map<string, ProjectDrawingSheet[]>();
        byMain.set(mainCategory, subMap);
      }
      const list = subMap.get(subCategory);
      if (list) {
        list.push(sheet);
      } else {
        subMap.set(subCategory, [sheet]);
      }
    }

    const mainEntries = Array.from(byMain.entries()).sort(([a], [b]) => {
      const orderDiff = getMainCategoryOrder(a) - getMainCategoryOrder(b);
      if (orderDiff !== 0) return orderDiff;
      return a.localeCompare(b, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });

    return mainEntries.map(([mainCategory, subMap]) => {
      const subCategories = Array.from(subMap.entries())
        .sort(([a], [b]) =>
          a.localeCompare(b, undefined, {
            numeric: true,
            sensitivity: 'base',
          }),
        )
        .map(([subCategory, subSheets]) => ({
          subCategory,
          key: `sub:${mainCategory}::${subCategory}`,
          sheets: [...subSheets].sort((a, b) =>
            compareDrawingSheetCodes(a.code, b.code),
          ),
        }));

      const totalCount = subCategories.reduce(
        (sum, sub) => sum + sub.sheets.length,
        0,
      );

      return {
        mainCategory,
        key: `main:${mainCategory}`,
        label: getMainCategoryLabel(mainCategory),
        totalCount,
        subCategories,
      };
    });
  }, [filteredSheets]);

  const allTreeGroupKeys = useMemo(() => {
    const keys: string[] = [];
    for (const main of browserTree) {
      keys.push(main.key);
      for (const sub of main.subCategories) {
        keys.push(sub.key);
      }
    }
    return keys;
  }, [browserTree]);

  function isMainGroupCollapsed(
    mainKey: string,
    mainCategory: string,
  ): boolean {
    if (hasAutoExpandFilters) return false;
    if (mainCategoryFilter !== 'all' && mainCategory === mainCategoryFilter) {
      return false;
    }
    const explicit = collapsedGroups[mainKey];
    if (explicit !== undefined) return explicit;
    return false;
  }

  function isSubGroupCollapsed(subKey: string): boolean {
    if (hasAutoExpandFilters) return false;
    const explicit = collapsedGroups[subKey];
    if (explicit !== undefined) return explicit;
    if (filteredSheets.length <= 12) return false;
    return subKey !== activeSubKey;
  }

  const allSubGroupsExpanded =
    browserTree.length > 0 &&
    browserTree.every(
      (main) =>
        !isMainGroupCollapsed(main.key, main.mainCategory) &&
        main.subCategories.every((sub) => !isSubGroupCollapsed(sub.key)),
    );

  function toggleGroupCollapsed(groupKey: string, currentlyCollapsed: boolean) {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupKey]: !currentlyCollapsed,
    }));
  }

  function handleToggleAllGroups() {
    const nextCollapsed = allSubGroupsExpanded;
    setCollapsedGroups((prev) => {
      const next = { ...prev };
      for (const key of allTreeGroupKeys) {
        next[key] = nextCollapsed;
      }
      return next;
    });
  }

  const activeRevisions: DrawingRevisionEntry[] = useMemo(() => {
    if (!activeSheet) return [];
    if (activeSheet.revisions && activeSheet.revisions.length > 0) {
      return activeSheet.revisions;
    }
    return [
      {
        revision: activeSheet.revision,
        storagePath: activeSheet.storagePath,
        thumbStoragePath: activeSheet.thumbStoragePath,
        width: activeSheet.width,
        height: activeSheet.height,
        fileSizeKb: activeSheet.fileSizeKb,
        sourcePdfName: activeSheet.sourcePdfName,
        sourcePageNumber: activeSheet.sourcePageNumber,
        driveUrl: activeSheet.driveUrl,
        uploadedBy: actorLabel,
        uploadedAt: activeSheet.updatedAt,
      },
    ];
  }, [activeSheet, actorLabel]);

  const activeRevisionEntry = useMemo(() => {
    if (!activeSheet) return null;
    if (selectedRevisionPath) {
      const matched = activeRevisions.find(
        (rev) => rev.storagePath === selectedRevisionPath,
      );
      if (matched) return matched;
    }
    return (
      activeRevisions.find(
        (rev) => rev.storagePath === activeSheet.storagePath,
      ) ??
      activeRevisions[0] ??
      null
    );
  }, [activeSheet, activeRevisions, selectedRevisionPath]);

  const displayStoragePath =
    activeRevisionEntry?.storagePath ?? activeSheet?.storagePath ?? '';
  const displayPdfStoragePath =
    activeRevisionEntry?.pdfStoragePath ?? activeSheet?.pdfStoragePath ?? '';
  const displayPdfPageNumber =
    activeRevisionEntry?.sourcePageNumber ?? activeSheet?.sourcePageNumber ?? 1;
  const displayRevision =
    activeRevisionEntry?.revision ?? activeSheet?.revision ?? '';
  const displayDriveUrl =
    activeRevisionEntry?.driveUrl ?? activeSheet?.driveUrl ?? '';
  const isViewingOlderRevision =
    Boolean(activeSheet) &&
    Boolean(activeRevisionEntry) &&
    activeRevisionEntry?.storagePath !== activeSheet?.storagePath;

  const activeImageUrl = resolveDrawingAssetUrl(displayStoragePath, mergedUrls);
  const activePdfUrl = resolveDrawingAssetUrl(
    displayPdfStoragePath,
    mergedUrls,
  );
  const isImageBroken = Boolean(
    activeImageUrl && failedImageUrls[activeImageUrl],
  );
  const canRenderImage = Boolean(activeImageUrl && !isImageBroken);

  const floorPlanThumbUrlByKey = useMemo(() => {
    const map: Record<string, string> = {};
    if (!floorPlansByKey) return map;
    for (const [key, fp] of Object.entries(floorPlansByKey)) {
      if (fp?.svgContent?.trim()) {
        const safeUrl = bimSvgToSafeDataUrl(fp.svgContent);
        if (safeUrl) map[key] = safeUrl;
      }
    }
    return map;
  }, [floorPlansByKey]);

  const activeFloorPlan: DrawingFloorPlanVector | null =
    activeSheet?.floorPlanKey && floorPlansByKey
      ? (floorPlansByKey[activeSheet.floorPlanKey] ?? null)
      : null;

  const activeSheetInlineSvgUrl = useMemo(() => {
    const inlineSvg = activeSheet?.vectorSvgPreview?.trim();
    if (!inlineSvg) return '';
    return bimSvgToSafeDataUrl(inlineSvg);
  }, [activeSheet?.vectorSvgPreview]);

  const activeVectorSvgDataUrl =
    (activeSheet?.floorPlanKey
      ? floorPlanThumbUrlByKey[activeSheet.floorPlanKey]
      : '') || activeSheetInlineSvgUrl;

  const isUsingVectorFloorPlanPreview =
    !canRenderImage && Boolean(activeVectorSvgDataUrl);

  const activeRoomOverlays: DrawingRoomOverlay[] = useMemo(() => {
    if (activeSheet?.roomOverlays && activeSheet.roomOverlays.length > 0) {
      return activeSheet.roomOverlays;
    }
    return activeFloorPlan?.roomOverlays ?? [];
  }, [activeFloorPlan?.roomOverlays, activeSheet?.roomOverlays]);

  const effectiveActiveHotspots: DrawingRoomHotspot[] = useMemo(() => {
    if (!activeSheet) return [];
    if (
      isUsingVectorFloorPlanPreview &&
      activeFloorPlan?.roomHotspots?.length
    ) {
      return activeFloorPlan.roomHotspots;
    }
    return activeSheet.roomHotspots;
  }, [activeFloorPlan, activeSheet, isUsingVectorFloorPlanPreview]);

  const naturalDims = activeImageUrl
    ? naturalImageDims[activeImageUrl]
    : undefined;
  const rawWidth = Math.max(
    100,
    naturalDims?.width ??
      (isUsingVectorFloorPlanPreview && activeFloorPlan?.width
        ? activeFloorPlan.width
        : undefined) ??
      activeRevisionEntry?.width ??
      activeSheet?.width ??
      1600,
  );
  const rawHeight = Math.max(
    100,
    naturalDims?.height ??
      (isUsingVectorFloorPlanPreview && activeFloorPlan?.height
        ? activeFloorPlan.height
        : undefined) ??
      activeRevisionEntry?.height ??
      activeSheet?.height ??
      1131,
  );

  const currentMetrics: StageMetrics = {
    stageWidth: stageSize.width,
    stageHeight: stageSize.height,
    rawWidth,
    rawHeight,
    rotation: viewport.rotation,
  };

  const fitScale = computeFitScale(currentMetrics);
  const effectiveScale = viewport.scale ?? fitScale;
  const zoomPercent = Math.round(effectiveScale * 100);

  const activeVectorHandle =
    vectorHandle &&
    activePdfUrl &&
    vectorHandle.pdfUrl === activePdfUrl &&
    vectorHandle.pageNumber === displayPdfPageNumber
      ? vectorHandle
      : null;

  const shouldUseVectorHd =
    Boolean(activePdfUrl) &&
    vectorHdMode !== 'off' &&
    (vectorHdMode === 'on' || effectiveScale >= 0.7 || measureMode !== 'off');

  const isVectorLoading = Boolean(
    shouldUseVectorHd &&
    activePdfUrl &&
    !activeVectorHandle &&
    vectorErrorUrl !== activePdfUrl,
  );

  const activeVectorTile =
    shouldUseVectorHd &&
    activeVectorHandle &&
    vectorTileState &&
    vectorTileState.pdfUrl === activePdfUrl &&
    vectorTileState.pageNumber === displayPdfPageNumber &&
    vectorTileState.ready
      ? vectorTileState.bounds
      : null;

  const activeSheetCodeKey = activeSheet
    ? normalizeDrawingCode(activeSheet.code)
    : '';
  const activeLocalCal = activeSheetCodeKey
    ? localCalibration[activeSheetCodeKey]
    : undefined;
  const useFloorPlanVectorCalibration =
    isUsingVectorFloorPlanPreview &&
    Boolean(
      activeFloorPlan &&
      activeFloorPlan.calibratedMetersPerPercentX > 0 &&
      activeFloorPlan.calibratedMetersPerPercentY > 0,
    );
  const resolvedScale = resolveDrawingScale(
    {
      width: rawWidth,
      height: rawHeight,
      pdfWidthMm: useFloorPlanVectorCalibration
        ? undefined
        : (activeVectorHandle?.pdfWidthMm ??
          activeRevisionEntry?.pdfWidthMm ??
          activeSheet?.pdfWidthMm),
      pdfHeightMm: useFloorPlanVectorCalibration
        ? undefined
        : (activeVectorHandle?.pdfHeightMm ??
          activeRevisionEntry?.pdfHeightMm ??
          activeSheet?.pdfHeightMm),
      scaleDenominator: useFloorPlanVectorCalibration
        ? undefined
        : (activeRevisionEntry?.scaleDenominator ??
          activeSheet?.scaleDenominator ??
          activeVectorHandle?.detectedScaleDenominator),
      calibratedMetersPerPercentX: useFloorPlanVectorCalibration
        ? (activeLocalCal?.mx ?? activeFloorPlan?.calibratedMetersPerPercentX)
        : (activeLocalCal?.mx ?? activeSheet?.calibratedMetersPerPercentX),
      calibratedMetersPerPercentY: useFloorPlanVectorCalibration
        ? (activeLocalCal?.my ?? activeFloorPlan?.calibratedMetersPerPercentY)
        : (activeLocalCal?.my ?? activeSheet?.calibratedMetersPerPercentY),
    },
    useFloorPlanVectorCalibration ? null : scaleOverrideDenom,
  );

  const metricsRef = useRef<StageMetrics>(currentMetrics);
  useEffect(() => {
    metricsRef.current = currentMetrics;
  });

  // Load vector PDF document + CAD snap vertices on demand when HD or Measure activates
  useEffect(() => {
    if (!shouldUseVectorHd || !activePdfUrl || activeVectorHandle) return;
    if (vectorErrorUrl === activePdfUrl) return;
    let cancelled = false;
    void loadPdfVectorHandle(activePdfUrl, displayPdfPageNumber)
      .then((handle) => {
        if (cancelled) return;
        setVectorHandle(handle);
        setVectorErrorUrl((prev) => (prev === activePdfUrl ? null : prev));
      })
      .catch(() => {
        if (cancelled) return;
        setVectorErrorUrl(activePdfUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [
    shouldUseVectorHd,
    activePdfUrl,
    displayPdfPageNumber,
    activeVectorHandle,
    vectorErrorUrl,
  ]);

  // Debounced crisp viewport-tile render from vector PDF at live device pixel density
  useEffect(() => {
    if (
      !shouldUseVectorHd ||
      !activeVectorHandle ||
      !activePdfUrl ||
      isStageInteracting
    ) {
      return;
    }
    const canvas = vectorCanvasRef.current;
    if (!canvas) return;

    const tightVisible = computeVisibleSheetBounds({
      stageWidth: stageSize.width,
      stageHeight: stageSize.height,
      rawWidth,
      rawHeight,
      scale: effectiveScale,
      panX: viewport.panX,
      panY: viewport.panY,
      rotation: viewport.rotation,
      padRatio: 0,
    });
    const currentTile = vectorTileStateRef.current;
    if (
      currentTile &&
      currentTile.ready &&
      currentTile.pdfUrl === activePdfUrl &&
      currentTile.pageNumber === displayPdfPageNumber &&
      isVisibleBoundsCoveredByTile({
        visible: tightVisible,
        tile: currentTile.bounds,
        currentScale: effectiveScale,
        tileScale: currentTile.scale,
        currentRotation: viewport.rotation,
        tileRotation: currentTile.rotation,
        scaleTolerance: 0.08,
      })
    ) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const bounds = computeVisibleSheetBounds({
        stageWidth: stageSize.width,
        stageHeight: stageSize.height,
        rawWidth,
        rawHeight,
        scale: effectiveScale,
        panX: viewport.panX,
        panY: viewport.panY,
        rotation: viewport.rotation,
        padRatio: 0.24,
      });

      vectorRenderCancelRef.current?.();
      const task = renderPdfViewportTile({
        page: activeVectorHandle.page,
        canvas,
        bounds,
        rawWidth,
        rawHeight,
        effectiveScale,
        dpr:
          typeof window !== 'undefined'
            ? Math.min(2, Math.max(1, window.devicePixelRatio || 1))
            : 1,
        maxCanvasDim: stageSize.width < 640 ? 1600 : 2048,
        applyStyleBounds: true,
      });
      vectorRenderCancelRef.current = task.cancel;

      void task.promise
        .then(() => {
          if (cancelled) return;
          const nextState = {
            pdfUrl: activePdfUrl,
            pageNumber: displayPdfPageNumber,
            bounds,
            scale: effectiveScale,
            rotation: viewport.rotation,
            ready: true,
          };
          vectorTileStateRef.current = nextState;
          setVectorTileState(nextState);
        })
        .catch(() => {
          // Ignore RenderCancelledException when user pans/zooms again
        });
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      vectorRenderCancelRef.current?.();
      vectorRenderCancelRef.current = null;
    };
  }, [
    shouldUseVectorHd,
    activeVectorHandle,
    activePdfUrl,
    displayPdfPageNumber,
    isStageInteracting,
    stageSize.width,
    stageSize.height,
    rawWidth,
    rawHeight,
    effectiveScale,
    viewport.panX,
    viewport.panY,
    viewport.rotation,
  ]);

  // Clean up any locally created object URLs on unmount
  useEffect(() => {
    const urlsRef = localObjectUrlsRef;
    return () => {
      for (const objectUrl of urlsRef.current) {
        URL.revokeObjectURL(objectUrl);
      }
      urlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!guideCopied) return;
    const timer = window.setTimeout(() => setGuideCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [guideCopied]);

  const hasActiveSheet = Boolean(activeSheet);

  // Measure stage dimensions with ResizeObserver
  useEffect(() => {
    if (!hasActiveSheet) return;
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setStageSize({ width, height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasActiveSheet]);

  // Non-passive wheel listener for cursor-centered zoom without scrolling page
  useEffect(() => {
    if (!hasActiveSheet) return;
    const el = stageRef.current;
    if (!el) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const dx = px - rect.width / 2;
      const dy = py - rect.height / 2;
      const factor = Math.exp(-event.deltaY * 0.0018);

      setViewport((prev) => {
        const m = metricsRef.current;
        const currentScale = prev.scale ?? computeFitScale(m);
        const nextScale = clampScaleForMetrics(currentScale * factor, m);
        const ratio = nextScale / currentScale;
        return {
          ...prev,
          scale: nextScale,
          panX: dx - ratio * (dx - prev.panX),
          panY: dy - ratio * (dy - prev.panY),
        };
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [hasActiveSheet]);

  const hasDrawingOverlay = Boolean(
    previewPhoto ||
    qrModalRooms.length > 0 ||
    uploadModalOpen ||
    draftPinCoords ||
    selectedPinId ||
    selectedHotspotCode ||
    measureMode !== 'off' ||
    pinMode ||
    isFullscreen,
  );

  const drawingOverlayStateRef = useRef({
    previewPhoto: false,
    qrModalOpen: false,
    uploadModalOpen: false,
    uploadBusy: false,
    draftPinOpen: false,
    selectedPinOpen: false,
    selectedHotspotOpen: false,
    measureActive: false,
    pinMode: false,
    isFullscreen: false,
  });

  useEffect(() => {
    drawingOverlayStateRef.current = {
      previewPhoto: Boolean(previewPhoto),
      qrModalOpen: qrModalRooms.length > 0,
      uploadModalOpen,
      uploadBusy,
      draftPinOpen: Boolean(draftPinCoords),
      selectedPinOpen: Boolean(selectedPinId),
      selectedHotspotOpen: Boolean(selectedHotspotCode),
      measureActive: measureMode !== 'off',
      pinMode,
      isFullscreen,
    };
  }, [
    previewPhoto,
    qrModalRooms.length,
    uploadModalOpen,
    uploadBusy,
    draftPinCoords,
    selectedPinId,
    selectedHotspotCode,
    measureMode,
    pinMode,
    isFullscreen,
  ]);

  // Seed one history guard entry while any drawing overlay/mode is open so mobile Back closes overlays instead of reloading
  useEffect(() => {
    if (!hasDrawingOverlay || typeof window === 'undefined') return;
    const current = (window.history.state ?? {}) as Record<string, unknown>;
    if (current.santiyeOverlay === 'drawings') return;
    window.history.pushState(
      {
        ...current,
        santiyeEntry: true,
        santiyeView:
          typeof current.santiyeView === 'string'
            ? current.santiyeView
            : 'drawings',
        santiyeOverlay: 'drawings',
      },
      '',
    );
  }, [hasDrawingOverlay]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const overlay = drawingOverlayStateRef.current;
      const anyOpen =
        overlay.previewPhoto ||
        overlay.qrModalOpen ||
        overlay.uploadModalOpen ||
        overlay.draftPinOpen ||
        overlay.selectedPinOpen ||
        overlay.selectedHotspotOpen ||
        overlay.measureActive ||
        overlay.pinMode ||
        overlay.isFullscreen;
      if (!anyOpen) return;

      let remaining = false;
      if (overlay.previewPhoto) {
        setPreviewPhoto(null);
        remaining =
          overlay.qrModalOpen ||
          overlay.uploadModalOpen ||
          overlay.draftPinOpen ||
          overlay.selectedPinOpen ||
          overlay.selectedHotspotOpen ||
          overlay.measureActive ||
          overlay.pinMode ||
          overlay.isFullscreen;
      } else if (overlay.qrModalOpen) {
        setQrModalRooms([]);
        setQrModalTitle('');
        remaining =
          overlay.uploadModalOpen ||
          overlay.draftPinOpen ||
          overlay.selectedPinOpen ||
          overlay.selectedHotspotOpen ||
          overlay.measureActive ||
          overlay.pinMode ||
          overlay.isFullscreen;
      } else if (overlay.uploadModalOpen) {
        if (!overlay.uploadBusy) {
          setUploadModalOpen(false);
          remaining =
            overlay.draftPinOpen ||
            overlay.selectedPinOpen ||
            overlay.selectedHotspotOpen ||
            overlay.measureActive ||
            overlay.pinMode ||
            overlay.isFullscreen;
        } else {
          remaining = true;
        }
      } else if (overlay.draftPinOpen) {
        setDraftPinCoords(null);
        setDraftPinPhotoError('');
        remaining =
          overlay.selectedPinOpen ||
          overlay.selectedHotspotOpen ||
          overlay.measureActive ||
          overlay.pinMode ||
          overlay.isFullscreen;
      } else if (overlay.selectedPinOpen) {
        setSelectedPinId(null);
        remaining =
          overlay.selectedHotspotOpen ||
          overlay.measureActive ||
          overlay.pinMode ||
          overlay.isFullscreen;
      } else if (overlay.selectedHotspotOpen) {
        setSelectedHotspotCode(null);
        remaining =
          overlay.measureActive || overlay.pinMode || overlay.isFullscreen;
      } else if (overlay.measureActive) {
        setMeasureMode('off');
        setActiveMeasurePoints([]);
        setCalibratePoints([]);
        setHoverSnap(null);
        setLoupeState(null);
        remaining = overlay.pinMode || overlay.isFullscreen;
      } else if (overlay.pinMode) {
        setPinMode(false);
        remaining = overlay.isFullscreen;
      } else if (overlay.isFullscreen) {
        setIsFullscreen(false);
        remaining = false;
      }

      if (remaining) {
        const current = (window.history.state ?? {}) as Record<string, unknown>;
        if (current.santiyeOverlay !== 'drawings') {
          window.history.pushState(
            {
              ...current,
              santiyeEntry: true,
              santiyeView:
                typeof current.santiyeView === 'string'
                  ? current.santiyeView
                  : 'drawings',
              santiyeOverlay: 'drawings',
            },
            '',
          );
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Close topmost overlay (lightbox, QR modal, upload modal, pin/hotspot/measure, or fullscreen) on Escape
  useEffect(() => {
    if (!hasDrawingOverlay) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (previewPhoto) {
        setPreviewPhoto(null);
      } else if (qrModalRooms.length > 0) {
        setQrModalRooms([]);
        setQrModalTitle('');
      } else if (uploadModalOpen && !uploadBusy) {
        setUploadModalOpen(false);
      } else if (draftPinCoords) {
        setDraftPinCoords(null);
        setDraftPinPhotoError('');
      } else if (selectedPinId) {
        setSelectedPinId(null);
      } else if (selectedHotspotCode) {
        setSelectedHotspotCode(null);
      } else if (measureMode !== 'off') {
        setMeasureMode('off');
        setActiveMeasurePoints([]);
        setCalibratePoints([]);
        setHoverSnap(null);
        setLoupeState(null);
      } else if (pinMode) {
        setPinMode(false);
      } else if (isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hasDrawingOverlay,
    previewPhoto,
    qrModalRooms.length,
    uploadModalOpen,
    uploadBusy,
    draftPinCoords,
    selectedPinId,
    selectedHotspotCode,
    measureMode,
    pinMode,
    isFullscreen,
  ]);

  const visibleThumbPaths = useMemo(() => {
    const paths: string[] = [];
    if (browserTreeMode === 'tree') {
      for (const main of browserTree) {
        const mainCollapsed = hasAutoExpandFilters
          ? false
          : mainCategoryFilter !== 'all' &&
              main.mainCategory === mainCategoryFilter
            ? false
            : (collapsedGroups[main.key] ?? false);
        if (mainCollapsed) continue;
        for (const sub of main.subCategories) {
          const subCollapsed = hasAutoExpandFilters
            ? false
            : (collapsedGroups[sub.key] ??
              (filteredSheets.length <= 12 ? false : sub.key !== activeSubKey));
          if (subCollapsed) continue;
          for (const sheet of sub.sheets) {
            if (sheet.thumbStoragePath) paths.push(sheet.thumbStoragePath);
          }
        }
      }
    }
    for (const sheet of filteredSheets.slice(0, 24)) {
      if (sheet.thumbStoragePath) paths.push(sheet.thumbStoragePath);
    }
    return paths;
  }, [
    browserTreeMode,
    browserTree,
    hasAutoExpandFilters,
    mainCategoryFilter,
    collapsedGroups,
    filteredSheets,
    activeSubKey,
  ]);

  // Request missing signed URLs for active sheet (WebP + vector PDF) and visible thumbnails
  useEffect(() => {
    if (!onRequestSignedUrls) return;
    const candidates: string[] = [];
    if (displayStoragePath) candidates.push(displayStoragePath);
    if (displayPdfStoragePath) candidates.push(displayPdfStoragePath);
    candidates.push(...visibleThumbPaths);

    const missing = Array.from(new Set(candidates)).filter(
      (path) =>
        !isLocalPublicDrawingPath(path) &&
        !mergedUrls[path] &&
        !requestedPathsRef.current.has(path),
    );
    if (missing.length === 0) return;

    for (const path of missing) {
      requestedPathsRef.current.add(path);
    }

    let cancelled = false;
    void onRequestSignedUrls(missing)
      .then((resolved) => {
        if (cancelled || !resolved) return;
        setExtraSignedUrls((prev) => ({ ...prev, ...resolved }));
      })
      .catch(() => {
        // Allow retry if request failed
        for (const path of missing) {
          requestedPathsRef.current.delete(path);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    onRequestSignedUrls,
    displayStoragePath,
    displayPdfStoragePath,
    visibleThumbPaths,
    mergedUrls,
  ]);

  function handleSelectSheet(sheet: ProjectDrawingSheet) {
    const grouping = getSheetRevitGrouping(sheet);
    setSelectedCode(sheet.code);
    setSelectedRevisionPath('');
    setSelectedHotspotCode(null);
    setSelectedPinId(null);
    setDraftPinCoords(null);
    setSavedMeasurements([]);
    setActiveMeasurePoints([]);
    setCalibratePoints([]);
    setHoverSnap(null);
    setLoupeState(null);
    setScaleOverrideDenom(null);
    pointersRef.current.clear();
    singleDragRef.current = null;
    pinchRef.current = null;
    wasPinchRef.current = false;
    setIsStageInteracting(false);
    setViewport({ scale: null, panX: 0, panY: 0, rotation: 0 });
    setCollapsedGroups((prev) => ({
      ...prev,
      [`main:${grouping.mainCategory}`]: false,
      [`sub:${grouping.mainCategory}::${grouping.subCategory}`]: false,
    }));
  }

  function handleZoomBy(factor: number) {
    setViewport((prev) => {
      const m = metricsRef.current;
      const currentScale = prev.scale ?? computeFitScale(m);
      const nextScale = clampScaleForMetrics(currentScale * factor, m);
      const ratio = nextScale / currentScale;
      return {
        ...prev,
        scale: nextScale,
        panX: prev.panX * ratio,
        panY: prev.panY * ratio,
      };
    });
  }

  function handleFitStage() {
    setViewport((prev) => ({
      ...prev,
      scale: null,
      panX: 0,
      panY: 0,
    }));
  }

  function handleActualSize() {
    setViewport((prev) => ({
      ...prev,
      scale: 1,
      panX: 0,
      panY: 0,
    }));
  }

  function handleRotate90() {
    setViewport((prev) => ({
      ...prev,
      rotation: ((prev.rotation + 90) % 360) as 0 | 90 | 180 | 270,
    }));
  }

  async function handleRefreshActiveUrl() {
    if (!onRequestSignedUrls || !displayStoragePath) return;
    requestedPathsRef.current.delete(displayStoragePath);
    try {
      const resolved = await onRequestSignedUrls([displayStoragePath]);
      if (resolved && resolved[displayStoragePath]) {
        const nextUrl = resolved[displayStoragePath];
        setExtraSignedUrls((prev) => ({
          ...prev,
          [displayStoragePath]: nextUrl,
        }));
        setFailedImageUrls((prev) => {
          const copy = { ...prev };
          delete copy[nextUrl];
          return copy;
        });
      }
    } catch {
      setStatusMessage('İmzalı pafta bağlantısı yenilenemedi.');
    }
  }

  async function handleDownloadWebp() {
    if (!activeSheet) return;
    const baseFilename = `${sanitizeDriveSegment(activeSheet.code, 'PAFTA', 32)}_${sanitizeDriveSegment(displayRevision || 'REV', 'REV', 16)}_${formatArchiveDateStamp(activeSheet.updatedAt)}`;

    if (activeImageUrl) {
      try {
        const response = await fetch(activeImageUrl);
        if (response.ok) {
          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = `${baseFilename}.webp`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
          return;
        }
      } catch {
        // Fall through to opening URL in new tab
      }
      window.open(activeImageUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    setStatusMessage(
      'WebP görsel bağlantısı henüz hazır değil; imzalı URL yüklendikten sonra indirilebilir.',
    );
  }

  function mapStageClientPointExact(
    clientX: number,
    clientY: number,
  ): {
    xPercent: number;
    yPercent: number;
    inside: boolean;
    stageX: number;
    stageY: number;
  } | null {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - rect.width / 2;
    const dy = py - rect.height / 2;

    const currentScale = viewport.scale ?? fitScale;
    const rx = (dx - viewport.panX) / currentScale;
    const ry = (dy - viewport.panY) / currentScale;

    let lx = rx;
    let ly = ry;
    if (viewport.rotation === 90) {
      lx = ry;
      ly = -rx;
    } else if (viewport.rotation === 180) {
      lx = -rx;
      ly = -ry;
    } else if (viewport.rotation === 270) {
      lx = -ry;
      ly = rx;
    }

    const normX = (lx + rawWidth / 2) / rawWidth;
    const normY = (ly + rawHeight / 2) / rawHeight;
    const inside =
      normX >= -0.02 && normX <= 1.02 && normY >= -0.02 && normY <= 1.02;

    return {
      xPercent: Math.min(100, Math.max(0, normX * 100)),
      yPercent: Math.min(100, Math.max(0, normY * 100)),
      inside,
      stageX: px,
      stageY: py,
    };
  }

  function mapStageClientPointToSheetPercent(
    clientX: number,
    clientY: number,
  ): { xPercent: number; yPercent: number; inside: boolean } | null {
    const exact = mapStageClientPointExact(clientX, clientY);
    if (!exact) return null;
    return {
      xPercent: clampHotspotPercent(exact.xPercent),
      yPercent: clampHotspotPercent(exact.yPercent),
      inside: exact.inside,
    };
  }

  function resolveSnappedMeasurePoint(
    raw: SheetPoint,
    anchor?: SheetPoint | null,
  ): SnapResolution {
    const vertices = activeVectorHandle?.vertices;
    if (vectorSnapEnabled && vertices && vertices.length > 0) {
      const snapPx = 16;
      const rx = (snapPx / Math.max(0.05, effectiveScale) / rawWidth) * 100;
      const ry = (snapPx / Math.max(0.05, effectiveScale) / rawHeight) * 100;
      const hit = findNearestVectorVertex(raw, vertices, rx, ry);
      if (hit) {
        return { point: hit, kind: 'vertex' };
      }
    }
    if (orthoSnapEnabled && anchor) {
      return {
        point: applyOrthoSnap(
          anchor,
          raw,
          resolvedScale.metersPerPercentX,
          resolvedScale.metersPerPercentY,
          45,
        ),
        kind: 'ortho',
      };
    }
    return { point: raw, kind: 'none' };
  }

  function getActiveMeasureAnchor(): SheetPoint | null {
    if (measureMode === 'calibrate') {
      return calibratePoints[calibratePoints.length - 1] ?? null;
    }
    return activeMeasurePoints[activeMeasurePoints.length - 1] ?? null;
  }

  function buildLoupeReadout(
    snap: SnapResolution,
    anchor?: SheetPoint | null,
  ): string {
    const parts: string[] = [];
    if (anchor) {
      const len = computeSegmentLengthMeters(
        anchor,
        snap.point,
        resolvedScale.metersPerPercentX,
        resolvedScale.metersPerPercentY,
      );
      parts.push(formatMeasureLength(len));
    }
    if (snap.kind === 'vertex') parts.push('Köşe Yakalandı');
    else if (snap.kind === 'ortho') parts.push('Dik Kilit');
    return parts.join(' · ') || 'Hassas Seçim';
  }

  function commitMeasurementFromPoints(
    modeToSave: 'distance' | 'polyline' | 'area',
    pts: SheetPoint[],
  ) {
    if (modeToSave === 'area' && pts.length < 3) return;
    if (modeToSave !== 'area' && pts.length < 2) return;
    measureIdCounterRef.current += 1;
    const id = `meas-${measureIdCounterRef.current}`;
    if (modeToSave === 'area') {
      const poly = computePolygonMetrics(
        pts,
        resolvedScale.metersPerPercentX,
        resolvedScale.metersPerPercentY,
      );
      setSavedMeasurements((prev) => [
        ...prev,
        {
          id,
          mode: 'area',
          points: pts,
          totalLengthMeters: poly.perimeterMeters,
          segmentMeters: poly.segmentMeters,
          areaSqm: poly.areaSqm,
          perimeterMeters: poly.perimeterMeters,
          scaleLabel: resolvedScale.label,
        },
      ]);
    } else {
      const line = computePolylineMetrics(
        pts,
        resolvedScale.metersPerPercentX,
        resolvedScale.metersPerPercentY,
      );
      setSavedMeasurements((prev) => [
        ...prev,
        {
          id,
          mode: modeToSave,
          points: pts,
          totalLengthMeters: line.totalLengthMeters,
          segmentMeters: line.segmentMeters,
          scaleLabel: resolvedScale.label,
        },
      ]);
    }
    setActiveMeasurePoints([]);
    setHoverSnap(null);
  }

  function handlePlaceMeasurePoint(pt: SheetPoint) {
    if (measureMode === 'calibrate') {
      setCalibratePoints((prev) => {
        if (prev.length >= 2) return [pt];
        return [...prev, pt];
      });
      return;
    }
    if (measureMode === 'distance') {
      if (activeMeasurePoints.length === 0) {
        setActiveMeasurePoints([pt]);
      } else {
        commitMeasurementFromPoints('distance', [activeMeasurePoints[0], pt]);
      }
      return;
    }
    if (measureMode === 'polyline' || measureMode === 'area') {
      setActiveMeasurePoints((prev) => [...prev, pt]);
    }
  }

  function handleFinishActiveMeasurement() {
    if (measureMode === 'polyline' && activeMeasurePoints.length >= 2) {
      commitMeasurementFromPoints('polyline', activeMeasurePoints);
    } else if (measureMode === 'area' && activeMeasurePoints.length >= 3) {
      commitMeasurementFromPoints('area', activeMeasurePoints);
    }
  }

  function handleApplyTwoPointCalibration() {
    if (!activeSheet || calibratePoints.length < 2) return;
    const parsedMeters = Number(calibrateInput.replace(',', '.'));
    if (!Number.isFinite(parsedMeters) || parsedMeters <= 0) {
      setStatusMessage('Kalibrasyon için 0’dan büyük bir metre değeri girin.');
      return;
    }
    const aspect =
      resolvedScale.widthMm > 0 && resolvedScale.heightMm > 0
        ? resolvedScale.widthMm / resolvedScale.heightMm
        : rawWidth / rawHeight;
    const cal = computeCalibrationFromTwoPoints(
      calibratePoints[0],
      calibratePoints[1],
      parsedMeters,
      aspect,
      resolvedScale.widthMm,
    );
    if (!cal) {
      setStatusMessage(
        'İki nokta birbirine çok yakın; daha uzak iki nokta seçin.',
      );
      return;
    }
    const key = normalizeDrawingCode(activeSheet.code);
    setLocalCalibration((prev) => ({
      ...prev,
      [key]: { mx: cal.metersPerPercentX, my: cal.metersPerPercentY },
    }));
    setScaleOverrideDenom(null);
    setCalibratePoints([]);
    setMeasureMode('distance');
    setStatusMessage(
      `${activeSheet.code} ölçeği kalibre edildi (${formatMeasureLength(parsedMeters)}${cal.impliedScaleDenominator ? ` · ~1:${cal.impliedScaleDenominator}` : ''}).`,
    );

    if (!readOnly && onUpdateSheets) {
      const nextSheets = sheets.map((item) =>
        normalizeDrawingCode(item.code) === key
          ? {
              ...item,
              calibratedMetersPerPercentX: cal.metersPerPercentX,
              calibratedMetersPerPercentY: cal.metersPerPercentY,
              updatedAt: new Date().toISOString(),
            }
          : item,
      );
      void onUpdateSheets(nextSheets);
    }
  }

  function handlePersistScaleOverride() {
    if (!activeSheet || !scaleOverrideDenom || readOnly || !onUpdateSheets) {
      return;
    }
    const key = normalizeDrawingCode(activeSheet.code);
    const nextSheets = sheets.map((item) =>
      normalizeDrawingCode(item.code) === key
        ? {
            ...item,
            scaleDenominator: scaleOverrideDenom,
            calibratedMetersPerPercentX: undefined,
            calibratedMetersPerPercentY: undefined,
            updatedAt: new Date().toISOString(),
          }
        : item,
    );
    setLocalCalibration((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setScaleOverrideDenom(null);
    void onUpdateSheets(nextSheets);
    setStatusMessage(
      `${activeSheet.code} ölçeği 1:${scaleOverrideDenom} olarak kaydedildi.`,
    );
  }

  function handleClearSheetCalibration() {
    if (!activeSheet) return;
    const key = normalizeDrawingCode(activeSheet.code);
    setLocalCalibration((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    if (!readOnly && onUpdateSheets) {
      const nextSheets = sheets.map((item) =>
        normalizeDrawingCode(item.code) === key
          ? {
              ...item,
              calibratedMetersPerPercentX: undefined,
              calibratedMetersPerPercentY: undefined,
              updatedAt: new Date().toISOString(),
            }
          : item,
      );
      void onUpdateSheets(nextSheets);
    }
    setStatusMessage(`${activeSheet.code} manuel kalibrasyonu sıfırlandı.`);
  }

  async function handleCopyLatestMeasurement() {
    const latest = savedMeasurements[savedMeasurements.length - 1];
    if (!latest || !activeSheet) return;
    const summary = buildMeasurementSummaryText(latest, activeSheet.code);
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedMeasureSummary(true);
      window.setTimeout(() => setCopiedMeasureSummary(false), 2000);
    } catch {
      setStatusMessage(summary);
    }
  }

  function handleCreatePinFromLatestMeasurement() {
    const latest = savedMeasurements[savedMeasurements.length - 1];
    if (!latest || !activeSheet || readOnly) return;
    const center = computePolygonCentroid(latest.points);
    const nearestHotspot = findNearestRoomHotspot(
      activeSheet.roomHotspots,
      center.xPercent,
      center.yPercent,
      12,
    );
    const summary = buildMeasurementSummaryText(latest, activeSheet.code);
    setMeasureMode('off');
    setShowOverlays(true);
    setDraftPinCoords({
      xPercent: clampHotspotPercent(center.xPercent),
      yPercent: clampHotspotPercent(center.yPercent),
    });
    setDraftPinTitle(
      latest.mode === 'area'
        ? `Alan Ölçümü: ${formatMeasureArea(latest.areaSqm ?? 0)}`
        : `Mesafe Ölçümü: ${formatMeasureLength(latest.totalLengthMeters)}`,
    );
    setDraftPinCategory('Saha Notu');
    setDraftPinRoomCode(nearestHotspot?.roomCode ?? '');
    setDraftPinNote(summary);
    setDraftPinPhotos([]);
    setDraftPinPhotoError('');
    setCreatePinKanban(false);
    setCreatePinPunch(false);
    setSelectedHotspotCode(null);
    setSelectedPinId(null);
  }

  function handleStartVertexDrag(
    index: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    event.stopPropagation();
    const stageEl = stageRef.current;
    if (stageEl) {
      try {
        stageEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic capture error
      }
    }
    const isCalibrate = measureMode === 'calibrate';
    draggingVertexRef.current = {
      pointerId: event.pointerId,
      index,
      isCalibrate,
    };
    const exact = mapStageClientPointExact(event.clientX, event.clientY);
    if (exact) {
      const list = isCalibrate ? calibratePoints : activeMeasurePoints;
      const anchor = index > 0 ? list[index - 1] : list[index + 1];
      const snap = resolveSnappedMeasurePoint(
        { xPercent: exact.xPercent, yPercent: exact.yPercent },
        anchor,
      );
      setLoupeState({
        stageX: exact.stageX,
        stageY: exact.stageY,
        snap,
        label: buildLoupeReadout(snap, anchor),
      });
    }
  }

  function clearTouchAimTimer() {
    if (
      touchAimRef.current?.timerId !== null &&
      touchAimRef.current?.timerId !== undefined
    ) {
      window.clearTimeout(touchAimRef.current.timerId);
    }
    touchAimRef.current = null;
  }

  function handleStagePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (pointersRef.current.size === 1) {
      wasPinchRef.current = false;
      pinchRef.current = null;
      singleDragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
        moved: false,
      };

      // Touch press-and-hold (190ms) activates finger-offset magnifier aiming in measure mode
      if (measureMode !== 'off' && event.pointerType === 'touch') {
        clearTouchAimTimer();
        const downX = event.clientX;
        const downY = event.clientY;
        const pointerId = event.pointerId;
        const timerId = window.setTimeout(() => {
          if (
            touchAimRef.current?.pointerId === pointerId &&
            singleDragRef.current &&
            !singleDragRef.current.moved &&
            pointersRef.current.size === 1
          ) {
            touchAimRef.current.active = true;
            touchAimRef.current.timerId = null;
            const exact = mapStageClientPointExact(downX, downY);
            if (exact?.inside) {
              const anchor = getActiveMeasureAnchor();
              const snap = resolveSnappedMeasurePoint(
                { xPercent: exact.xPercent, yPercent: exact.yPercent },
                anchor,
              );
              setHoverSnap(snap);
              setLoupeState({
                stageX: exact.stageX,
                stageY: exact.stageY,
                snap,
                label: buildLoupeReadout(snap, anchor),
              });
            }
          }
        }, 190);
        touchAimRef.current = { pointerId, timerId, active: false };
      }
    } else if (pointersRef.current.size >= 2) {
      clearTouchAimTimer();
      draggingVertexRef.current = null;
      setLoupeState(null);
      wasPinchRef.current = true;
      singleDragRef.current = null;
      setIsStageInteracting(true);
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      if (!p1 || !p2) return;
      const rect = event.currentTarget.getBoundingClientRect();
      pinchRef.current = {
        dist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        midX: (p1.x + p2.x) / 2 - rect.left,
        midY: (p1.y + p2.y) / 2 - rect.top,
        startScale: viewport.scale ?? fitScale,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
      };
    }
  }

  function handleStagePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    // 1. Active vertex handle fine-tune drag
    if (
      draggingVertexRef.current &&
      draggingVertexRef.current.pointerId === event.pointerId
    ) {
      const exact = mapStageClientPointExact(event.clientX, event.clientY);
      if (!exact) return;
      const { index, isCalibrate } = draggingVertexRef.current;
      const list = isCalibrate ? calibratePoints : activeMeasurePoints;
      const anchor = index > 0 ? list[index - 1] : list[index + 1];
      const snap = resolveSnappedMeasurePoint(
        { xPercent: exact.xPercent, yPercent: exact.yPercent },
        anchor,
      );
      if (isCalibrate) {
        setCalibratePoints((prev) =>
          prev.map((p, idx) => (idx === index ? snap.point : p)),
        );
      } else {
        setActiveMeasurePoints((prev) =>
          prev.map((p, idx) => (idx === index ? snap.point : p)),
        );
      }
      setLoupeState({
        stageX: exact.stageX,
        stageY: exact.stageY,
        snap,
        label: buildLoupeReadout(snap, anchor),
      });
      return;
    }

    // 2. Touch press-and-hold magnifier aiming
    if (
      touchAimRef.current?.active &&
      touchAimRef.current.pointerId === event.pointerId
    ) {
      const exact = mapStageClientPointExact(event.clientX, event.clientY);
      if (exact?.inside) {
        const anchor = getActiveMeasureAnchor();
        const snap = resolveSnappedMeasurePoint(
          { xPercent: exact.xPercent, yPercent: exact.yPercent },
          anchor,
        );
        setHoverSnap(snap);
        setLoupeState({
          stageX: exact.stageX,
          stageY: exact.stageY,
          snap,
          label: buildLoupeReadout(snap, anchor),
        });
      }
      return;
    }

    // 3. Desktop hover preview while measure mode is active (no pointer down)
    if (!pointersRef.current.has(event.pointerId)) {
      if (measureMode !== 'off' && event.pointerType === 'mouse') {
        const exact = mapStageClientPointExact(event.clientX, event.clientY);
        if (exact?.inside) {
          const anchor = getActiveMeasureAnchor();
          setHoverSnap(
            resolveSnappedMeasurePoint(
              { xPercent: exact.xPercent, yPercent: exact.yPercent },
              anchor,
            ),
          );
        } else {
          setHoverSnap(null);
        }
      }
      return;
    }

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (
      pointersRef.current.size === 1 &&
      singleDragRef.current &&
      singleDragRef.current.pointerId === event.pointerId
    ) {
      const dx = event.clientX - singleDragRef.current.startX;
      const dy = event.clientY - singleDragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) {
        if (!singleDragRef.current.moved) {
          singleDragRef.current.moved = true;
          setIsStageInteracting(true);
        }
        if (touchAimRef.current && !touchAimRef.current.active) {
          clearTouchAimTimer();
        }
      }
      if (singleDragRef.current.moved) {
        const nextPanX = singleDragRef.current.startPanX + dx;
        const nextPanY = singleDragRef.current.startPanY + dy;
        setViewport((prev) => ({
          ...prev,
          scale: prev.scale ?? fitScale,
          panX: nextPanX,
          panY: nextPanY,
        }));
      }
      return;
    }

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      if (!p1 || !p2) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const curDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const curMidX = (p1.x + p2.x) / 2 - rect.left;
      const curMidY = (p1.y + p2.y) / 2 - rect.top;
      const pinch = pinchRef.current;

      const nextScale = clampScaleForMetrics(
        pinch.startScale * (curDist / pinch.dist),
        metricsRef.current,
      );
      const rx =
        (pinch.midX - rect.width / 2 - pinch.startPanX) / pinch.startScale;
      const ry =
        (pinch.midY - rect.height / 2 - pinch.startPanY) / pinch.startScale;

      const nextPanX = curMidX - rect.width / 2 - nextScale * rx;
      const nextPanY = curMidY - rect.height / 2 - nextScale * ry;

      setViewport((prev) => ({
        ...prev,
        scale: nextScale,
        panX: nextPanX,
        panY: nextPanY,
      }));
    }
  }

  function handleStagePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (
      draggingVertexRef.current &&
      draggingVertexRef.current.pointerId === event.pointerId
    ) {
      draggingVertexRef.current = null;
      pointersRef.current.delete(event.pointerId);
      setLoupeState(null);
      if (pointersRef.current.size === 0) {
        setIsStageInteracting(false);
      }
      return;
    }

    const wasTouchAiming =
      touchAimRef.current?.active &&
      touchAimRef.current.pointerId === event.pointerId;
    clearTouchAimTimer();

    pointersRef.current.delete(event.pointerId);

    if (wasTouchAiming) {
      singleDragRef.current = null;
      setLoupeState(null);
      if (pointersRef.current.size === 0) {
        setIsStageInteracting(false);
      }
      if (event.type === 'pointerup' && activeSheet && measureMode !== 'off') {
        const exact = mapStageClientPointExact(event.clientX, event.clientY);
        if (exact?.inside) {
          const anchor = getActiveMeasureAnchor();
          const snap = resolveSnappedMeasurePoint(
            { xPercent: exact.xPercent, yPercent: exact.yPercent },
            anchor,
          );
          handlePlaceMeasurePoint(snap.point);
        }
      }
      return;
    }

    if (pointersRef.current.size === 1) {
      const entry = Array.from(pointersRef.current.entries())[0];
      pinchRef.current = null;
      if (entry) {
        singleDragRef.current = {
          pointerId: entry[0],
          startX: entry[1].x,
          startY: entry[1].y,
          startPanX: viewport.panX,
          startPanY: viewport.panY,
          moved: true,
        };
      }
      return;
    }

    if (pointersRef.current.size === 0) {
      setIsStageInteracting(false);
      const drag = singleDragRef.current;
      const wasPinch = wasPinchRef.current;
      singleDragRef.current = null;
      pinchRef.current = null;
      wasPinchRef.current = false;

      if (
        event.type === 'pointerup' &&
        drag &&
        !drag.moved &&
        !wasPinch &&
        activeSheet
      ) {
        if (measureMode !== 'off') {
          const exact = mapStageClientPointExact(event.clientX, event.clientY);
          if (exact?.inside) {
            const anchor = getActiveMeasureAnchor();
            const snap = resolveSnappedMeasurePoint(
              { xPercent: exact.xPercent, yPercent: exact.yPercent },
              anchor,
            );
            handlePlaceMeasurePoint(snap.point);
          }
        } else if (pinMode && !readOnly) {
          const mapped = mapStageClientPointToSheetPercent(
            event.clientX,
            event.clientY,
          );
          if (mapped?.inside) {
            const nearestHotspot = findNearestRoomHotspot(
              activeSheet.roomHotspots,
              mapped.xPercent,
              mapped.yPercent,
              12,
            );
            setDraftPinCoords({
              xPercent: mapped.xPercent,
              yPercent: mapped.yPercent,
            });
            setDraftPinTitle('');
            setDraftPinCategory(DRAWING_PIN_CATEGORIES[0]);
            setDraftPinRoomCode(nearestHotspot?.roomCode ?? '');
            setDraftPinNote('');
            setDraftPinPhotos([]);
            setDraftPinPhotoError('');
            setCreatePinKanban(false);
            setCreatePinPunch(false);
            setSelectedHotspotCode(null);
            setSelectedPinId(null);
          }
        } else {
          setSelectedHotspotCode(null);
          setSelectedPinId(null);
        }
      }
    }
  }

  function handleStageLostPointerCapture(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    pointersRef.current.delete(event.pointerId);
    if (
      draggingVertexRef.current &&
      draggingVertexRef.current.pointerId === event.pointerId
    ) {
      draggingVertexRef.current = null;
      setLoupeState(null);
    }
    if (
      touchAimRef.current &&
      touchAimRef.current.pointerId === event.pointerId
    ) {
      clearTouchAimTimer();
      setLoupeState(null);
    }
    if (pointersRef.current.size === 0) {
      singleDragRef.current = null;
      pinchRef.current = null;
      wasPinchRef.current = false;
      setIsStageInteracting(false);
    }
  }

  function handleStageDoubleClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (measureMode === 'polyline' || measureMode === 'area') {
      handleFinishActiveMeasurement();
      return;
    }
    if (pinMode || measureMode !== 'off') return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const dx = px - rect.width / 2;
    const dy = py - rect.height / 2;

    setViewport((prev) => {
      const m = metricsRef.current;
      const fit = computeFitScale(m);
      const currentScale = prev.scale ?? fit;
      if (currentScale > fit * 1.25) {
        return {
          ...prev,
          scale: null,
          panX: 0,
          panY: 0,
        };
      }
      const targetScale = clampScaleForMetrics(Math.max(fit * 2.4, 0.9), m);
      const ratio = targetScale / currentScale;
      return {
        ...prev,
        scale: targetScale,
        panX: dx - ratio * (dx - prev.panX),
        panY: dy - ratio * (dy - prev.panY),
      };
    });
  }

  async function handleSelectPinPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || !activeSheet || readOnly) return;

    const slots = MAX_PIN_PHOTOS - draftPinPhotos.length;
    if (slots <= 0) {
      setDraftPinPhotoError(
        `Her saha iğnesine en fazla ${MAX_PIN_PHOTOS} fotoğraf eklenebilir.`,
      );
      return;
    }

    const cleanRoomCode = draftPinRoomCode.trim().toUpperCase();
    const matchedRoom = cleanRoomCode
      ? (resolveHotspotRoom(cleanRoomCode) ?? undefined)
      : undefined;

    setDraftPinPhotoError('');
    setDraftPinPhotoBusy(true);
    try {
      const added: FieldPhotoAttachment[] = [];
      for (const file of files.slice(0, slots)) {
        const attachment = cleanRoomCode
          ? await prepareFieldPhotoAttachment(
              file,
              {
                category: 'rooms',
                entityCode: buildRoomDriveFolderName(
                  cleanRoomCode,
                  matchedRoom?.name ?? '',
                ),
                floorFolder: buildRoomDriveFloorFolder(
                  matchedRoom?.specs?.floorKey,
                  matchedRoom?.floor || DRAWING_FLOOR_LABELS[activeSheet.floor],
                ),
                roomName: matchedRoom?.name ?? '',
                discipline: `${activeSheet.code} · ${draftPinCategory}`,
                actor: actorLabel || 'Saha Kullanıcısı',
                caption: `${activeSheet.code} · ${cleanRoomCode} · ${draftPinTitle.trim() || file.name}`,
              },
              'pin-photo',
            )
          : await prepareFieldPhotoAttachment(
              file,
              {
                category: 'kanban',
                entityCode: activeSheet.code,
                discipline: `${activeSheet.discipline} · ${draftPinCategory}`,
                actor: actorLabel || 'Saha Kullanıcısı',
                caption: `${activeSheet.code} · ${draftPinTitle.trim() || file.name}`,
              },
              'pin-photo',
            );
        added.push(attachment);
      }

      setDraftPinPhotos((prev) => [...prev, ...added].slice(0, MAX_PIN_PHOTOS));
      const failedPhoto = added.find((photo) => photo.driveStatus === 'failed');
      if (failedPhoto) {
        setDraftPinPhotoError(
          `Fotoğraf eklendi ancak Drive'a yedeklenemedi (yerel kopya korundu): ${failedPhoto.driveError || 'Bağlantı bekleniyor.'}`,
        );
      }
    } catch (error) {
      setDraftPinPhotoError(
        error instanceof Error
          ? error.message
          : 'Fotoğraf işlenirken hata oluştu.',
      );
    } finally {
      setDraftPinPhotoBusy(false);
    }
  }

  function handleRemoveDraftPinPhoto(photoId: string) {
    setDraftPinPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
  }

  async function handleSaveNewPin(event: SyntheticEvent) {
    event.preventDefault();
    if (
      !activeSheet ||
      !draftPinCoords ||
      readOnly ||
      draftPinSaveBusy ||
      draftPinPhotoBusy
    ) {
      return;
    }
    const cleanTitle = draftPinTitle.trim();
    if (!cleanTitle) return;

    const nowIso = new Date().toISOString();
    const cleanNote = draftPinNote.trim();
    const cleanRoomCode = draftPinRoomCode.trim()
      ? draftPinRoomCode.trim().toUpperCase()
      : undefined;
    const xPercent = clampHotspotPercent(draftPinCoords.xPercent);
    const yPercent = clampHotspotPercent(draftPinCoords.yPercent);
    const photos = draftPinPhotos.slice(0, MAX_PIN_PHOTOS);

    setDraftPinSaveBusy(true);
    setDraftPinPhotoError('');

    let linkedKanbanCode: string | undefined;
    let linkedPunchId: string | undefined;
    const actionWarnings: string[] = [];
    const sharedPunchId =
      createPinPunch && onCreatePinRoomPunch && cleanRoomCode
        ? `pin-punch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : undefined;

    try {
      if (createPinKanban && onCreatePinKanbanIssue) {
        try {
          const createdCode = await onCreatePinKanbanIssue({
            sheet: activeSheet,
            pinTitle: cleanTitle,
            pinNote: cleanNote,
            category: draftPinCategory,
            roomCode: cleanRoomCode,
            linkedPunchId: sharedPunchId,
            xPercent,
            yPercent,
            photos,
          });
          if (createdCode?.trim()) {
            linkedKanbanCode = createdCode.trim();
          }
        } catch (error) {
          actionWarnings.push(
            error instanceof Error
              ? `Kanban kartı açılamadı: ${error.message}`
              : 'Kanban kartı açılamadı.',
          );
        }
      }

      if (createPinPunch && onCreatePinRoomPunch && cleanRoomCode) {
        try {
          const punchDescription = cleanNote
            ? `[${activeSheet.code} · ${draftPinCategory}] ${cleanTitle} — ${cleanNote}`
            : `[${activeSheet.code} · ${draftPinCategory}] ${cleanTitle}`;
          const createdPunchId = await onCreatePinRoomPunch({
            sheet: activeSheet,
            roomCode: cleanRoomCode,
            description: punchDescription,
            photos,
            punchId: sharedPunchId,
            linkedKanbanCode,
          });
          if (createdPunchId?.trim()) {
            linkedPunchId = createdPunchId.trim();
          }
        } catch (error) {
          actionWarnings.push(
            error instanceof Error
              ? `Mahal punch kaydı açılamadı: ${error.message}`
              : 'Mahal punch kaydı açılamadı.',
          );
        }
      }

      const newPin: DrawingFieldPin = {
        id: makePinId(),
        xPercent,
        yPercent,
        title: cleanTitle,
        note: cleanNote,
        category: draftPinCategory,
        roomCode: cleanRoomCode,
        author: actorLabel || 'Saha Kullanıcısı',
        createdAt: nowIso,
        updatedAt: nowIso,
        resolved: false,
        resolvedAt: null,
        ...(photos.length > 0 ? { photos } : {}),
        ...(linkedKanbanCode ? { linkedKanbanCode } : {}),
        ...(linkedPunchId ? { linkedPunchId } : {}),
      };

      const nextSheets = sheets.map((sheet) =>
        normalizeDrawingCode(sheet.code) ===
        normalizeDrawingCode(activeSheet.code)
          ? {
              ...sheet,
              updatedAt: nowIso,
              sourceTag:
                sheet.sourceTag ??
                (isLegacyDriveSeedSheet(sheet)
                  ? 'Drive Arşiv Seti'
                  : undefined),
              pins: [...sheet.pins, newPin],
            }
          : sheet,
      );

      setDraftPinCoords(null);
      setDraftPinPhotos([]);
      setCreatePinKanban(false);
      setCreatePinPunch(false);
      setPinMode(false);
      setSelectedPinId(newPin.id);

      const linkedSummary: string[] = [];
      if (linkedKanbanCode) linkedSummary.push(`Kanban: ${linkedKanbanCode}`);
      if (linkedPunchId) linkedSummary.push(`Mahal Punch: ${linkedPunchId}`);
      const baseNotice =
        linkedSummary.length > 0
          ? `"${cleanTitle}" saha iğnesi kaydedildi (${linkedSummary.join(' · ')}).`
          : `"${cleanTitle}" saha iğnesi paftaya kaydedildi.`;
      setStatusMessage(
        actionWarnings.length > 0
          ? `${baseNotice} Uyarı: ${actionWarnings.join(' ')}`
          : baseNotice,
      );

      await onUpdateSheets(nextSheets);
    } finally {
      setDraftPinSaveBusy(false);
    }
  }

  async function handleTogglePinResolved(pin: DrawingFieldPin) {
    if (!activeSheet || readOnly) return;
    const nowIso = new Date().toISOString();
    const nextResolved = !pin.resolved;

    const nextSheets = sheets.map((sheet) =>
      normalizeDrawingCode(sheet.code) ===
      normalizeDrawingCode(activeSheet.code)
        ? {
            ...sheet,
            updatedAt: nowIso,
            sourceTag:
              sheet.sourceTag ??
              (isLegacyDriveSeedSheet(sheet) ? 'Drive Arşiv Seti' : undefined),
            pins: sheet.pins.map((item) =>
              item.id === pin.id
                ? {
                    ...item,
                    resolved: nextResolved,
                    resolvedBy: nextResolved
                      ? actorLabel || 'Saha Kullanıcısı'
                      : undefined,
                    resolvedAt: nextResolved ? nowIso : null,
                    updatedAt: nowIso,
                  }
                : item,
            ),
          }
        : sheet,
    );

    setStatusMessage(
      nextResolved
        ? `"${pin.title}" iğnesi çözüldü olarak işaretlendi.`
        : `"${pin.title}" iğnesi tekrar açıldı.`,
    );
    await onUpdateSheets(nextSheets);
  }

  async function handleToggleSheetArchived(targetSheet: ProjectDrawingSheet) {
    if (readOnly) return;
    const nowIso = new Date().toISOString();
    const nextArchived = !targetSheet.isArchived;

    const nextSheets = sheets.map((sheet) =>
      normalizeDrawingCode(sheet.code) ===
      normalizeDrawingCode(targetSheet.code)
        ? {
            ...sheet,
            isArchived: nextArchived,
            updatedAt: nowIso,
            sourceTag:
              sheet.sourceTag ??
              (isLegacyDriveSeedSheet(sheet) ? 'Drive Arşiv Seti' : undefined),
          }
        : sheet,
    );

    if (
      nextArchived &&
      !showArchived &&
      activeSheet &&
      normalizeDrawingCode(targetSheet.code) ===
        normalizeDrawingCode(activeSheet.code)
    ) {
      const targetKey = normalizeDrawingCode(targetSheet.code);
      const remainingVisible = filteredSheets.filter(
        (s) => normalizeDrawingCode(s.code) !== targetKey,
      );
      const nextFallback =
        remainingVisible.find(
          (s) => normalizeDrawingCode(s.code) === '101-01',
        ) ??
        remainingVisible[0] ??
        activeSheets.find((s) => normalizeDrawingCode(s.code) === '101-01') ??
        activeSheets.find((s) => normalizeDrawingCode(s.code) !== targetKey);
      setSelectedCode(nextFallback?.code ?? '');
      setSelectedHotspotCode(null);
      setSelectedPinId(null);
      setDraftPinCoords(null);
      setSelectedRevisionPath('');
    }

    setStatusMessage(
      nextArchived
        ? `${targetSheet.code} arşive ayrıldı (hiçbir pafta, iğne veya revizyon silinmedi).`
        : `${targetSheet.code} arşivden çıkarılarak aktif listeye alındı.`,
    );
    await onUpdateSheets(nextSheets);
  }

  function applyUploadFiles(
    incoming: File[],
    mode: 'replace' | 'append' = 'replace',
  ) {
    const valid: File[] = [];
    const invalidNames: string[] = [];

    for (const file of incoming) {
      if (isSupportedDrawingFile(file)) {
        valid.push(file);
      } else {
        invalidNames.push(file.name);
      }
    }

    let nextFiles: File[];
    if (mode === 'append' && uploadFiles.length > 0) {
      const seen = new Set(
        uploadFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`),
      );
      nextFiles = [...uploadFiles];
      for (const file of valid) {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          nextFiles.push(file);
        }
      }
    } else {
      nextFiles = valid;
    }

    setUploadFiles(nextFiles);
    if (invalidNames.length > 0) {
      setUploadError(
        `Desteklenmeyen dosya türü atlandı (${invalidNames.join(', ')}). PDF, PNG, JPG veya WebP seçin.`,
      );
    } else {
      setUploadError('');
    }

    if (nextFiles.length === 1 && nextFiles[0]) {
      const file = nextFiles[0];
      const guessedCode = inferDrawingCodeFromFilename(file.name, 1, 1);
      const stemTitle = buildStemTitle(file.name, 1, 1);

      setUploadCode(guessedCode);
      setUploadCodeManuallyEdited(false);
      setUploadTitle(stemTitle || guessedCode);
      setUploadFloor(inferDrawingFloorFromText(file.name));
      setUploadDiscipline(inferDrawingDisciplineFromText(file.name));
      if (!uploadRevisionManuallyEdited) {
        setUploadRevision(suggestNextRevision(sheets, guessedCode));
      }
    } else if (nextFiles.length > 1 && !uploadRevisionManuallyEdited) {
      setUploadRevision(legacyActiveCount > 0 ? 'Rev.02' : 'Rev.01');
    }
  }

  function handleSelectUploadFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length === 0) return;
    applyUploadFiles(picked, 'replace');
  }

  function handleRemoveUploadFile(index: number) {
    const nextFiles = uploadFiles.filter((_, idx) => idx !== index);
    setUploadFiles(nextFiles);
    if (nextFiles.length === 1 && nextFiles[0]) {
      const file = nextFiles[0];
      const guessedCode = inferDrawingCodeFromFilename(file.name, 1, 1);
      setUploadCode(guessedCode);
      setUploadCodeManuallyEdited(false);
      setUploadTitle(buildStemTitle(file.name, 1, 1) || guessedCode);
      setUploadFloor(inferDrawingFloorFromText(file.name));
      setUploadDiscipline(inferDrawingDisciplineFromText(file.name));
      if (!uploadRevisionManuallyEdited) {
        setUploadRevision(suggestNextRevision(sheets, guessedCode));
      }
    }
  }

  function handleUploadDrop(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOverUpload(false);
    if (uploadBusy) return;
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      applyUploadFiles(dropped, uploadFiles.length > 0 ? 'append' : 'replace');
    }
  }

  async function handleCopyRevitMcpPrompt() {
    try {
      await navigator.clipboard.writeText(REVIT_MCP_GUIDE_PROMPT);
      setGuideCopied(true);
    } catch {
      setStatusMessage(
        'Pano erişimi engellendi; rehber metnini manuel olarak seçip kopyalayabilirsiniz.',
      );
    }
  }

  function handleOpenUploadModal() {
    setUploadFiles([]);
    setUploadCode('');
    setUploadCodeManuallyEdited(false);
    setUploadTitle('');
    setUploadFloor(floorFilter !== 'all' ? floorFilter : '00 FFL');
    setUploadDiscipline(
      disciplineFilter !== 'all' ? disciplineFilter : 'Mimari',
    );
    setUploadRevision(legacyActiveCount > 0 ? 'Rev.02' : 'Rev.01');
    setUploadRevisionManuallyEdited(false);
    setUploadNote('');
    setHideLegacyAfterUpload(legacyActiveCount > 0);
    setIsDragOverUpload(false);
    setShowRevitGuide(false);
    setGuideCopied(false);
    setUploadProgressText('');
    setUploadProgressPercent(0);
    setUploadError('');
    setUploadModalOpen(true);
  }

  async function handleSubmitUpload(event: SyntheticEvent) {
    event.preventDefault();
    if (readOnly) return;
    if (uploadFiles.length === 0) {
      setUploadError('Lütfen en az bir PDF veya görsel pafta dosyası seçin.');
      return;
    }

    const isBatch = uploadFiles.length > 1;
    const singleFile = !isBatch ? uploadFiles[0] : null;
    const singleGuessedCode = singleFile
      ? inferDrawingCodeFromFilename(singleFile.name, 1, 1)
      : '';
    const baseCode = singleFile
      ? normalizeDrawingCode(uploadCode || singleGuessedCode)
      : '';

    if (!isBatch && !baseCode) {
      setUploadError('Pafta kodu boş bırakılamaz.');
      return;
    }

    const cleanRevision = uploadRevision.trim() || 'Rev.01';
    const baseTitle = singleFile
      ? uploadTitle.trim() || buildStemTitle(singleFile.name, 1, 1) || baseCode
      : '';

    setUploadBusy(true);
    setUploadError('');
    setUploadProgressPercent(4);
    setUploadProgressText(
      isBatch
        ? `${uploadFiles.length} dosya okunuyor ve WebP dönüşümüne hazırlanıyor…`
        : 'Dosya okunuyor ve WebP dönüşümüne hazırlanıyor…',
    );

    try {
      const nowIso = new Date().toISOString();
      const stamp = formatArchiveDateStamp(nowIso);
      const uploadedSheets: ProjectDrawingSheet[] = [];
      const localUrlUpdates: Record<string, string> = {};
      const uploadedPaths: string[] = [];
      const usedCodesInBatch = new Set<string>();

      for (let fIdx = 0; fIdx < uploadFiles.length; fIdx += 1) {
        const file = uploadFiles[fIdx];
        if (!file) continue;

        const convertedPages = await convertFileToDrawingWebpPages(file, {
          maxDimension: 3200,
          thumbDimension: 560,
          quality: 0.82,
          onPageProgress: (done, total) => {
            const fileSpan = 55 / Math.max(1, uploadFiles.length);
            const pct = Math.max(
              8,
              Math.round(
                fIdx * fileSpan + (done / Math.max(1, total)) * fileSpan,
              ),
            );
            setUploadProgressPercent(pct);
            setUploadProgressText(
              isBatch
                ? `[${fIdx + 1}/${uploadFiles.length}] ${file.name} · Sayfa ${done}/${total} WebP’ye dönüştürülüyor…`
                : `Sayfa ${done} / ${total} WebP formatına dönüştürülüyor…`,
            );
          },
        });

        if (convertedPages.length === 0) {
          throw new Error(
            `"${file.name}" dosyasından dönüştürülebilir sayfa çıkarılamadı.`,
          );
        }

        const firstDetectedCode = convertedPages[0]?.detectedSheetCode;
        const backupCode = isBatch
          ? normalizeDrawingCode(
              firstDetectedCode ||
                inferDrawingCodeFromFilename(file.name, 1, 1),
            )
          : !uploadCodeManuallyEdited &&
              isGenericDrawingCode(baseCode) &&
              firstDetectedCode
            ? normalizeDrawingCode(firstDetectedCode)
            : baseCode;

        let sourceDriveUrl: string | undefined;
        if (backupToDrive && onUploadSourcePdfToDrive) {
          setUploadProgressText(
            isBatch
              ? `[${fIdx + 1}/${uploadFiles.length}] ${file.name} Google Drive arşivine yedekleniyor…`
              : 'Kaynak dosya Google Drive arşivine yedekleniyor…',
          );
          try {
            sourceDriveUrl = await onUploadSourcePdfToDrive(
              file,
              backupCode,
              cleanRevision,
            );
          } catch {
            // Non-fatal: continue saving WebP sheets cleanly
          }
        }

        const isOriginalPdf =
          file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        let sharedPdfStoragePath: string | undefined;
        if (isOriginalPdf && file.size > 0 && file.size <= 48 * 1024 * 1024) {
          const pdfSeg = sanitizeDriveSegment(
            backupCode || file.name,
            'PAFTA',
            42,
          );
          const revSeg = sanitizeDriveSegment(cleanRevision, 'REV01', 20);
          const candidatePdfPath = `uploads/${pdfSeg}/${revSeg}_${stamp}_${fIdx}.pdf`;
          try {
            if (onUploadSheetAsset) {
              await onUploadSheetAsset(
                candidatePdfPath,
                file,
                'application/pdf',
              );
              uploadedPaths.push(candidatePdfPath);
            } else {
              const pdfObjUrl = URL.createObjectURL(file);
              localObjectUrlsRef.current.push(pdfObjUrl);
              localUrlUpdates[candidatePdfPath] = pdfObjUrl;
            }
            sharedPdfStoragePath = candidatePdfPath;
          } catch {
            // Non-fatal: continue with WebP sheet if PDF upload fails
          }
        }

        const filenameFloor = inferDrawingFloorFromText(file.name);
        const filenameDiscipline = inferDrawingDisciplineFromText(file.name);

        for (let pIdx = 0; pIdx < convertedPages.length; pIdx += 1) {
          const page = convertedPages[pIdx];
          if (!page) continue;

          let candidateCode: string;
          if (!isBatch) {
            if (convertedPages.length === 1) {
              candidateCode =
                !uploadCodeManuallyEdited &&
                isGenericDrawingCode(baseCode) &&
                page.detectedSheetCode
                  ? normalizeDrawingCode(page.detectedSheetCode)
                  : baseCode;
            } else {
              candidateCode =
                !uploadCodeManuallyEdited && page.detectedSheetCode
                  ? normalizeDrawingCode(page.detectedSheetCode)
                  : `${baseCode}-${String(page.pageNumber).padStart(2, '0')}`;
            }
          } else {
            candidateCode = page.detectedSheetCode
              ? normalizeDrawingCode(page.detectedSheetCode)
              : inferDrawingCodeFromFilename(
                  file.name,
                  page.pageNumber,
                  convertedPages.length,
                );
          }

          let pageCode = candidateCode || 'PAFTA';
          if (usedCodesInBatch.has(pageCode)) {
            let suffix = 2;
            while (
              usedCodesInBatch.has(
                `${pageCode}-${String(suffix).padStart(2, '0')}`,
              )
            ) {
              suffix += 1;
            }
            pageCode = `${pageCode}-${String(suffix).padStart(2, '0')}`;
          }
          usedCodesInBatch.add(pageCode);

          const pageTitle = !isBatch
            ? convertedPages.length === 1
              ? baseTitle
              : page.detectedTitle
                ? `${page.detectedTitle} (${pageCode})`
                : `${baseTitle} (Sayfa ${page.pageNumber})`
            : page.detectedTitle ||
              buildStemTitle(file.name, page.pageNumber, convertedPages.length);

          const pageFloor: DrawingFloor = !isBatch
            ? convertedPages.length === 1
              ? uploadFloor
              : (page.detectedFloor ?? uploadFloor)
            : page.detectedFloor &&
                (page.detectedFloor !== '00 FFL' || filenameFloor === '00 FFL')
              ? page.detectedFloor
              : filenameFloor;

          const pageDiscipline: DrawingDiscipline = !isBatch
            ? convertedPages.length === 1
              ? uploadDiscipline
              : page.detectedDiscipline && page.detectedDiscipline !== 'Diğer'
                ? page.detectedDiscipline
                : uploadDiscipline
            : page.detectedDiscipline && page.detectedDiscipline !== 'Diğer'
              ? page.detectedDiscipline
              : filenameDiscipline;

          const pageRevision =
            cleanRevision || page.detectedRevision || 'Rev.01';
          const existingMatch = sheets.find(
            (item) => normalizeDrawingCode(item.code) === pageCode,
          );
          const safeCodeSeg = sanitizeDriveSegment(pageCode, 'PAFTA', 42);
          const safeRevSeg = sanitizeDriveSegment(pageRevision, 'REV01', 20);
          const storagePath = `uploads/${safeCodeSeg}/${safeRevSeg}_${stamp}_p${page.pageNumber}.webp`;
          const thumbStoragePath = `uploads/${safeCodeSeg}/${safeRevSeg}_${stamp}_p${page.pageNumber}_thumb.webp`;

          const totalProgressBase = 60;
          const fileWeight = 35 / Math.max(1, uploadFiles.length);
          const uploadPct = Math.min(
            96,
            Math.round(
              totalProgressBase +
                fIdx * fileWeight +
                ((pIdx + 1) / convertedPages.length) * fileWeight,
            ),
          );
          setUploadProgressPercent(uploadPct);
          setUploadProgressText(
            `Pafta yükleniyor: ${pageCode} (${pIdx + 1}/${convertedPages.length})…`,
          );

          if (onUploadSheetAsset) {
            await onUploadSheetAsset(
              storagePath,
              page.fullBlob,
              page.fullBlob.type || 'image/webp',
            );
            await onUploadSheetAsset(
              thumbStoragePath,
              page.thumbBlob,
              page.thumbBlob.type || 'image/webp',
            );
            uploadedPaths.push(storagePath, thumbStoragePath);
          } else {
            const fullObjUrl = URL.createObjectURL(page.fullBlob);
            const thumbObjUrl = URL.createObjectURL(page.thumbBlob);
            localObjectUrlsRef.current.push(fullObjUrl, thumbObjUrl);
            localUrlUpdates[storagePath] = fullObjUrl;
            localUrlUpdates[thumbStoragePath] = thumbObjUrl;
          }

          const enrichedExtractedHotspots: DrawingRoomHotspot[] = (
            page.extractedHotspots ?? []
          ).map((hotspot) => {
            const matchedRoom = resolveHotspotRoom(hotspot.roomCode);
            return matchedRoom?.name && !hotspot.roomName
              ? { ...hotspot, roomName: matchedRoom.name }
              : hotspot;
          });

          const revisionEntry: DrawingRevisionEntry = {
            revision: pageRevision,
            storagePath,
            thumbStoragePath,
            ...(sharedPdfStoragePath
              ? { pdfStoragePath: sharedPdfStoragePath }
              : {}),
            ...(page.pdfWidthMm ? { pdfWidthMm: page.pdfWidthMm } : {}),
            ...(page.pdfHeightMm ? { pdfHeightMm: page.pdfHeightMm } : {}),
            ...(page.detectedScaleDenominator
              ? { scaleDenominator: page.detectedScaleDenominator }
              : {}),
            width: page.width,
            height: page.height,
            fileSizeKb: page.fullSizeKb,
            sourcePdfName: file.name,
            sourcePageNumber: page.pageNumber,
            driveUrl: sourceDriveUrl,
            uploadedBy: actorLabel || 'Saha Kullanıcısı',
            uploadedAt: nowIso,
            note: uploadNote.trim() || undefined,
          };

          const grouping = inferRevitSheetGrouping(pageCode, pageTitle);
          const mergedUploadHotspots: DrawingRoomHotspot[] = (() => {
            const byCode = new Map<string, DrawingRoomHotspot>();
            for (const hotspot of enrichedExtractedHotspots) {
              const codeKey = hotspot.roomCode.trim().toUpperCase();
              if (codeKey) byCode.set(codeKey, hotspot);
            }
            for (const hotspot of existingMatch?.roomHotspots ?? []) {
              const codeKey = hotspot.roomCode.trim().toUpperCase();
              if (codeKey) byCode.set(codeKey, hotspot);
            }
            return Array.from(byCode.values());
          })();

          uploadedSheets.push({
            id:
              existingMatch?.id ??
              `sheet-${safeCodeSeg.toLowerCase()}-${Date.now()}-${fIdx}-${page.pageNumber}`,
            code: pageCode,
            title: pageTitle,
            floor: pageFloor,
            ...(existingMatch?.floorPlanKey
              ? { floorPlanKey: existingMatch.floorPlanKey }
              : {}),
            discipline: pageDiscipline,
            revision: pageRevision,
            updatedAt: nowIso,
            ...(existingMatch?.revitUniqueId
              ? { revitUniqueId: existingMatch.revitUniqueId }
              : {}),
            storagePath,
            thumbStoragePath,
            ...(sharedPdfStoragePath
              ? { pdfStoragePath: sharedPdfStoragePath }
              : existingMatch?.pdfStoragePath
                ? { pdfStoragePath: existingMatch.pdfStoragePath }
                : {}),
            ...(page.pdfWidthMm
              ? { pdfWidthMm: page.pdfWidthMm }
              : existingMatch?.pdfWidthMm
                ? { pdfWidthMm: existingMatch.pdfWidthMm }
                : {}),
            ...(page.pdfHeightMm
              ? { pdfHeightMm: page.pdfHeightMm }
              : existingMatch?.pdfHeightMm
                ? { pdfHeightMm: existingMatch.pdfHeightMm }
                : {}),
            ...(page.detectedScaleDenominator
              ? { scaleDenominator: page.detectedScaleDenominator }
              : existingMatch?.scaleDenominator
                ? { scaleDenominator: existingMatch.scaleDenominator }
                : {}),
            ...(existingMatch?.calibratedMetersPerPercentX &&
            existingMatch?.calibratedMetersPerPercentY
              ? {
                  calibratedMetersPerPercentX:
                    existingMatch.calibratedMetersPerPercentX,
                  calibratedMetersPerPercentY:
                    existingMatch.calibratedMetersPerPercentY,
                }
              : {}),
            width: page.width,
            height: page.height,
            fileSizeKb: page.fullSizeKb,
            sourcePdfName: file.name,
            sourcePageNumber: page.pageNumber,
            driveUrl: sourceDriveUrl ?? existingMatch?.driveUrl,
            isArchived: false,
            sourceTag: REVIT_PRESS_SOURCE_TAG,
            mainCategory: existingMatch?.mainCategory || grouping.mainCategory,
            subCategory: existingMatch?.subCategory || grouping.subCategory,
            ...(existingMatch?.vectorSvgPreview
              ? { vectorSvgPreview: existingMatch.vectorSvgPreview }
              : {}),
            ...(existingMatch?.roomOverlays
              ? { roomOverlays: existingMatch.roomOverlays }
              : {}),
            roomHotspots: mergedUploadHotspots,
            pins: existingMatch?.pins ?? [],
            revisions: [revisionEntry],
          });
        }
      }

      if (Object.keys(localUrlUpdates).length > 0) {
        setExtraSignedUrls((prev) => ({ ...prev, ...localUrlUpdates }));
      }

      if (onRequestSignedUrls && uploadedPaths.length > 0) {
        try {
          const signed = await onRequestSignedUrls(uploadedPaths);
          if (signed) {
            setExtraSignedUrls((prev) => ({ ...prev, ...signed }));
          }
        } catch {
          // Will retry via effect if needed
        }
      }

      let nextMergedSheets = mergeProjectDrawings(uploadedSheets, sheets);
      let archivedLegacyCountNow = 0;

      if (hideLegacyAfterUpload && legacyActiveCount > 0) {
        const uploadedCodeSet = new Set(
          uploadedSheets.map((s) => normalizeDrawingCode(s.code)),
        );
        nextMergedSheets = nextMergedSheets.map((sheet) => {
          const key = normalizeDrawingCode(sheet.code);
          if (
            !uploadedCodeSet.has(key) &&
            !sheet.isArchived &&
            isLegacyDriveSeedSheet(sheet)
          ) {
            archivedLegacyCountNow += 1;
            return {
              ...sheet,
              isArchived: true,
              updatedAt: nowIso,
              sourceTag: sheet.sourceTag || 'Drive Arşiv Seti',
            };
          }
          return sheet;
        });
      }

      await onUpdateSheets(nextMergedSheets);

      const firstNew = uploadedSheets[0];
      if (firstNew) {
        const firstGrouping = getSheetRevitGrouping(firstNew);
        setSelectedCode(firstNew.code);
        setSelectedRevisionPath('');
        setViewport({ scale: null, panX: 0, panY: 0, rotation: 0 });
        setCollapsedGroups((prev) => ({
          ...prev,
          [`main:${firstGrouping.mainCategory}`]: false,
          [`sub:${firstGrouping.mainCategory}::${firstGrouping.subCategory}`]: false,
        }));
      }

      setUploadProgressPercent(100);
      setUploadModalOpen(false);
      setStatusMessage(
        archivedLegacyCountNow > 0
          ? `${uploadedSheets.length} pafta (${cleanRevision}) yüklendi; ${archivedLegacyCountNow} eski Drive arşiv paftası veri silinmeden arşive ayrıldı.`
          : `${uploadedSheets.length} pafta (${cleanRevision}) mevcut projeye eklendi / güncellendi.`,
      );
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : 'Pafta dönüştürme veya yükleme sırasında bir hata oluştu.',
      );
    } finally {
      setUploadBusy(false);
    }
  }

  function handleExportCatalogJson() {
    if (sheets.length === 0) return;
    const jsonText = serializeDrawingCatalogManifest(
      sheets,
      DEFAULT_PROJECT_CODE,
    );
    const todayStamp = new Date().toISOString().slice(0, 10);
    const fileName = `pafta-katalogu-${todayStamp}.json`;
    const blob = new Blob([jsonText], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage(
      `${sheets.length} pafta içeren katalog paketi (${fileName}) indirildi.`,
    );
  }

  async function handleManifestFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || readOnly) return;

    try {
      const rawText = await file.text();
      const parsed = parseDrawingCatalogManifest(rawText, {
        rejectDemoPaths: isLive,
      });
      setPendingManifestImport({
        fileName: file.name,
        sheets: parsed.sheets,
        errors: parsed.errors,
        warnings: parsed.warnings,
      });
    } catch (error) {
      setPendingManifestImport({
        fileName: file.name,
        sheets: [],
        errors: [
          error instanceof Error
            ? `Dosya okunamadı: ${error.message}`
            : 'JSON dosyası okunamadı.',
        ],
        warnings: [],
      });
    }
  }

  function handleCancelManifestImport() {
    if (manifestImportBusy) return;
    setPendingManifestImport(null);
  }

  async function handleConfirmManifestImport() {
    if (
      readOnly ||
      manifestImportBusy ||
      !pendingManifestPreview ||
      pendingManifestPreview.sheets.length === 0
    ) {
      return;
    }

    setManifestImportBusy(true);
    try {
      const incoming = pendingManifestPreview.sheets;
      const merged = mergeProjectDrawings(incoming, sheets);

      if (onRequestSignedUrls) {
        const pathsToSign = Array.from(
          new Set(
            incoming
              .flatMap((sheet) => [
                sheet.storagePath,
                sheet.thumbStoragePath ?? '',
                ...(sheet.revisions ?? []).flatMap((rev) => [
                  rev.storagePath,
                  rev.thumbStoragePath ?? '',
                ]),
              ])
              .map((path) => path.trim())
              .filter(
                (path) =>
                  Boolean(path) &&
                  !isLocalPublicDrawingPath(path) &&
                  !mergedUrls[path],
              ),
          ),
        ).slice(0, 60);

        if (pathsToSign.length > 0) {
          try {
            const signed = await onRequestSignedUrls(pathsToSign);
            if (signed) {
              setExtraSignedUrls((prev) => ({ ...prev, ...signed }));
            }
          } catch {
            // Existing signed URL effect will retry on demand
          }
        }
      }

      await onUpdateSheets(merged);

      const firstImported =
        incoming.find((sheet) => !sheet.isArchived) ?? incoming[0];
      if (firstImported && (!activeSheet || sheets.length === 0)) {
        const firstGrouping = getSheetRevitGrouping(firstImported);
        setSelectedCode(firstImported.code);
        setSelectedRevisionPath('');
        setViewport({ scale: null, panX: 0, panY: 0, rotation: 0 });
        setCollapsedGroups((prev) => ({
          ...prev,
          [`main:${firstGrouping.mainCategory}`]: false,
          [`sub:${firstGrouping.mainCategory}::${firstGrouping.subCategory}`]: false,
        }));
      }

      setStatusMessage(
        `Pafta paketi aktarıldı: ${pendingManifestPreview.newCount} yeni pafta, ${pendingManifestPreview.updatedCount} güncellenen revizyon birleştirildi (toplam ${merged.length} pafta).`,
      );
      setPendingManifestImport(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Pafta paketi kaydedilirken bir hata oluştu.';
      setPendingManifestImport({
        fileName: pendingManifestPreview.fileName,
        sheets: pendingManifestPreview.sheets,
        warnings: pendingManifestPreview.warnings,
        errors: [...pendingManifestPreview.errors, message],
      });
    } finally {
      setManifestImportBusy(false);
    }
  }

  const totalHotspots = useMemo(
    () => visiblePool.reduce((sum, s) => sum + s.roomHotspots.length, 0),
    [visiblePool],
  );
  const totalOpenPins = useMemo(
    () =>
      visiblePool.reduce(
        (sum, s) => sum + s.pins.filter((pin) => !pin.resolved).length,
        0,
      ),
    [visiblePool],
  );

  const selectedHotspot: DrawingRoomHotspot | null =
    effectiveActiveHotspots.find(
      (h) =>
        h.roomCode.trim().toUpperCase() ===
        selectedHotspotCode?.trim().toUpperCase(),
    ) ??
    (() => {
      if (!selectedHotspotCode) return null;
      const targetKey = selectedHotspotCode.trim().toUpperCase();
      const matchedOverlay = activeRoomOverlays.find(
        (ov) => ov.roomCode.trim().toUpperCase() === targetKey,
      );
      if (!matchedOverlay) return null;
      return {
        roomCode: matchedOverlay.roomCode,
        roomName: matchedOverlay.roomName,
        xPercent: matchedOverlay.labelXPercent,
        yPercent: matchedOverlay.labelYPercent,
        label: matchedOverlay.roomCode,
      };
    })();

  const selectedHotspotRoom = selectedHotspot
    ? resolveHotspotRoom(selectedHotspot.roomCode)
    : null;
  const selectedHotspotProgress = selectedHotspotRoom
    ? (roomProgressMap.get(selectedHotspotRoom.code.trim().toUpperCase()) ??
      null)
    : null;

  const activeSheetMatchedRooms = useMemo(() => {
    if (!effectiveActiveHotspots.length) return [];
    const seen = new Map<string, RoomHandover>();
    for (const hotspot of effectiveActiveHotspots) {
      const matched = resolveHotspotRoom(hotspot.roomCode);
      if (!matched) continue;
      const key = matched.code.trim().toUpperCase();
      if (!seen.has(key)) seen.set(key, matched);
    }
    return sortRoomsByFloorAndCode(Array.from(seen.values()));
  }, [effectiveActiveHotspots, resolveHotspotRoom]);

  const selectedPin: DrawingFieldPin | null =
    activeSheet?.pins.find((p) => p.id === selectedPinId) ?? null;

  function renderSheetCard(sheet: ProjectDrawingSheet, compact = false) {
    const isSelected =
      activeSheet &&
      normalizeDrawingCode(sheet.code) ===
        normalizeDrawingCode(activeSheet.code);
    const thumbUrl =
      resolveDrawingAssetUrl(sheet.thumbStoragePath, mergedUrls) || undefined;
    const vectorThumbUrl =
      !thumbUrl && sheet.floorPlanKey
        ? floorPlanThumbUrlByKey[sheet.floorPlanKey]
        : undefined;
    const openPinsCount = sheet.pins.filter((p) => !p.resolved).length;
    const isPdfPending = !sheet.storagePath?.trim();

    return (
      <button
        key={sheet.id || sheet.code}
        type="button"
        onClick={() => handleSelectSheet(sheet)}
        className={cn(
          'flex w-full min-w-0 items-start gap-2 rounded-xl border text-left transition-all',
          compact ? 'p-1.5' : 'gap-2.5 p-2',
          isSelected
            ? 'border-[#236b58] bg-[#eef8f3] ring-1 ring-[#236b58]/30'
            : 'border-[#e2ece7] bg-[#fcfefd] hover:border-[#bdd4ca] hover:bg-[#f6fbf8]',
          sheet.isArchived && 'opacity-75',
        )}
      >
        <div
          className={cn(
            'flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#d6e4dd] bg-[#eef5f2]',
            compact ? 'h-10 w-13' : 'h-12 w-16',
          )}
        >
          {thumbUrl && !failedImageUrls[thumbUrl] ? (
            <>
              {/* oxlint-disable-next-line next/no-img-element */}
              <img
                src={thumbUrl}
                alt={`${sheet.code} küçük önizleme`}
                loading="lazy"
                onError={() =>
                  setFailedImageUrls((prev) => ({
                    ...prev,
                    [thumbUrl]: true,
                  }))
                }
                className="h-full w-full object-cover"
              />
            </>
          ) : vectorThumbUrl ? (
            <>
              {/* oxlint-disable-next-line next/no-img-element */}
              <img
                src={vectorThumbUrl}
                alt={`${sheet.code} vektör önizleme`}
                loading="lazy"
                className="h-full w-full bg-white object-contain"
              />
            </>
          ) : (
            <Compass
              className={cn('text-[#386959]', compact ? 'h-4 w-4' : 'h-5 w-5')}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-mono text-[11px] font-extrabold text-[#18352e]">
              {sheet.code}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {sheet.isArchived ? (
                <Badge
                  variant="outline"
                  className="h-4 border-[#e4cfab] bg-[#fff6e4] px-1 text-[8px] font-bold text-[#8a5d17]"
                >
                  Arşiv
                </Badge>
              ) : null}
              {isPdfPending ? (
                <Badge
                  variant="outline"
                  className="h-4 border-[#edd29f] bg-[#fff7e4] px-1 text-[8px] font-bold text-[#8d5c16]"
                >
                  SVG
                </Badge>
              ) : null}
              <Badge
                variant="outline"
                className="h-4 border-[#c9ddd4] bg-white px-1.5 text-[9px] font-bold text-[#2b5b4b]"
              >
                {sheet.revision}
              </Badge>
            </div>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#27403b]">
            {sheet.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] text-[#5e766f]">
            <span>{sheet.floor}</span>
            <span>·</span>
            <span>{sheet.discipline}</span>
            {sheet.roomHotspots.length > 0 ? (
              <span className="rounded bg-[#e3f1ea] px-1 py-0.2 font-bold text-[#1f5c4a]">
                {sheet.roomHotspots.length} mahal
              </span>
            ) : null}
            {openPinsCount > 0 ? (
              <span className="rounded bg-[#fff1df] px-1 py-0.2 font-bold text-[#9a6016]">
                {openPinsCount} iğne
              </span>
            ) : null}
          </div>
        </div>
      </button>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      {/* Header & Summary Card */}
      <div className="rounded-2xl border border-[#dce7e2] bg-white p-4 shadow-[0_8px_24px_rgba(24,53,46,0.04)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9a6b2b]">
                DİJİTAL PROJE &amp; PAFTA GÖRÜNTÜLEYİCİ
              </p>
              {activeDeliverySummary ? (
                <Badge
                  variant="outline"
                  className="border-[#b9dbc9] bg-[#ecf8f2] text-[10px] font-bold text-[#1f5c4a]"
                >
                  {activeDeliverySummary.tag} · {activeDeliverySummary.count}{' '}
                  Aktif Pafta
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-[-0.02em] text-[#18352e] sm:text-xl">
              Mimari, Mutfak, RCP ve MEP Paftaları
            </h2>
            <p className="mt-0.5 text-xs text-[#5d736c]">
              {archivedCount > 0
                ? `${activeSheets.length} aktif pafta (${archivedCount} arşiv)`
                : `${sheets.length} pafta`}{' '}
              · {totalHotspots} mahal etiketi · {totalOpenPins} açık saha iğnesi
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={manifestFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(event) => void handleManifestFileChange(event)}
              className="hidden"
              aria-label="Pafta paketi JSON dosyası seç"
            />
            {DRIVE_DOCUMENTS_ROOT_FOLDER_URL ? (
              <a
                href={DRIVE_DOCUMENTS_ROOT_FOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold text-[#355249] transition-colors hover:bg-[#f2f8f5]"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#236b58]" />
                Drive Arşivi
              </a>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sheets.length === 0}
              onClick={handleExportCatalogJson}
              title="Mevcut pafta kataloğunu (revizyonlar, mahal etiketleri ve saha iğneleri dahil) JSON olarak indir"
              className="h-8 border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold text-[#355249] hover:bg-[#f2f8f5]"
            >
              <Download className="h-3.5 w-3.5 text-[#236b58]" />
              JSON Dışa Aktar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={readOnly || manifestImportBusy}
              onClick={() => manifestFileInputRef.current?.click()}
              title="Revit / PDF pafta paketi JSON kataloğunu mevcut paftalarla kayıpsız birleştir"
              className="h-8 border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold text-[#355249] hover:bg-[#f2f8f5]"
            >
              <FileText className="h-3.5 w-3.5 text-[#236b58]" />
              Paket İçe Aktar (JSON)
            </Button>
            {!readOnly && onOpenBimImport ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenBimImport}
                title="Revit Parametrically .bim.json paketini kayıpsız içe aktar"
                className="h-8 border-[#b9dbc9] bg-[#eef8f3] px-2.5 text-xs font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
              >
                <FileJson className="h-3.5 w-3.5" />
                BIM Paketi (.bim.json)
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={readOnly}
              onClick={handleOpenUploadModal}
              className="h-8 bg-[#236b58] text-white hover:bg-[#1d594a]"
            >
              <Upload className="h-3.5 w-3.5" />
              Yeni Proje / PDF Yükle
            </Button>
          </div>
        </div>

        {readOnly ? (
          <output className="mt-3 flex items-center gap-2 rounded-xl border border-[#efd19d] bg-[#fff5df] px-3 py-2 text-xs text-[#8a5d17]">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            Salt okunur mod: Paftaları ve mahal durumlarını inceleyebilirsiniz;
            yeni pafta veya saha iğnesi eklemek için yetkili hesapla giriş
            yapın.
          </output>
        ) : null}

        {statusMessage ? (
          <output className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-3 py-2 text-xs font-semibold text-[#1f5c4a]">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              aria-label="Bildirimi kapat"
              className="rounded p-0.5 text-[#1f5c4a] hover:bg-[#d7efe2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </output>
        ) : null}

        {pendingManifestPreview ? (
          <section
            aria-label="Pafta paketi JSON içe aktarım önizlemesi"
            className={cn(
              'mt-3 rounded-xl border px-3.5 py-3 text-xs',
              pendingManifestPreview.sheets.length > 0
                ? 'border-[#b9dbc9] bg-[#f2faf6] text-[#1d3e35]'
                : 'border-[#f0c7bd] bg-[#fff3f0] text-[#8d3322]',
            )}
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className="border-[#c5ded3] bg-white text-[10px] font-bold text-[#235446]"
                  >
                    {pendingManifestPreview.fileName}
                  </Badge>
                  {pendingManifestPreview.sheets.length > 0 ? (
                    <span className="font-bold text-[#18352e]">
                      {pendingManifestPreview.newCount} yeni pafta,{' '}
                      {pendingManifestPreview.updatedCount} güncellenecek
                      revizyon, mevcut iğneler &amp; revizyon geçmişi korunur
                    </span>
                  ) : (
                    <span className="font-bold text-[#8d3322]">
                      Aktarılacak geçerli pafta bulunamadı
                    </span>
                  )}
                </div>

                {pendingManifestPreview.warnings.length > 0 ? (
                  <div className="rounded-lg border border-[#efd4a0] bg-[#fff8e9] px-2.5 py-1.5 text-[11px] text-[#7c4e12]">
                    <p className="font-semibold">
                      Uyarılar ({pendingManifestPreview.warnings.length}):
                    </p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {pendingManifestPreview.warnings
                        .slice(0, 4)
                        .map((warning, index) => (
                          <li key={`manifest-warn-${index}-${warning}`}>
                            {warning}
                          </li>
                        ))}
                    </ul>
                    {pendingManifestPreview.warnings.length > 4 ? (
                      <p className="mt-0.5 font-semibold">
                        +{pendingManifestPreview.warnings.length - 4} diğer
                        uyarı
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {pendingManifestPreview.errors.length > 0 ? (
                  <div className="rounded-lg border border-[#f2c6bc] bg-[#fff2ef] px-2.5 py-1.5 text-[11px] text-[#9b3422]">
                    <p className="font-semibold">
                      Hatalar ({pendingManifestPreview.errors.length}):
                    </p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {pendingManifestPreview.errors
                        .slice(0, 4)
                        .map((errorMsg, index) => (
                          <li key={`manifest-err-${index}-${errorMsg}`}>
                            {errorMsg}
                          </li>
                        ))}
                    </ul>
                    {pendingManifestPreview.errors.length > 4 ? (
                      <p className="mt-0.5 font-semibold">
                        +{pendingManifestPreview.errors.length - 4} diğer hata
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {pendingManifestPreview.sheets.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={readOnly || manifestImportBusy}
                    onClick={() => void handleConfirmManifestImport()}
                    className="h-8 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                  >
                    {manifestImportBusy ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {manifestImportBusy
                      ? 'Aktarılıyor…'
                      : 'İçe Aktarımı Onayla'}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={manifestImportBusy}
                  onClick={handleCancelManifestImport}
                  className="h-8 border-[#d0ddd8] bg-white text-xs font-semibold text-[#355249] hover:bg-[#f2f8f5]"
                >
                  <X className="h-3.5 w-3.5" />
                  {pendingManifestPreview.sheets.length > 0 ? 'İptal' : 'Kapat'}
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        {/* Search + Floor & Discipline Filters */}
        <div className="mt-4 space-y-2.5 border-t border-[#e8efec] pt-3.5">
          <div className="relative">
            <label htmlFor="drawings-search-input" className="sr-only">
              Pafta kodu, adı, disiplin veya mahal kodu ara
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6b8078]"
            />
            <input
              id="drawings-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pafta kodu (101-01, MIM-101), başlık, kategori veya mahal kodu (PRJ/101/001) ara…"
              className="h-9 w-full rounded-xl border border-[#d6e2dd] bg-[#f8fbf9] pr-3 pl-8 text-xs text-[#1d302e] placeholder:text-[#7c9089] focus:border-[#236b58] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#6f847d]">
              Kat:
            </span>
            <button
              type="button"
              onClick={() => setFloorFilter('all')}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                floorFilter === 'all'
                  ? 'border-[#236b58] bg-[#236b58] text-white'
                  : 'border-[#d6e2dd] bg-white text-[#415c54] hover:bg-[#f2f7f5]',
              )}
            >
              Tümü ({visiblePool.length})
            </button>
            {DRAWING_FLOORS.map((floor) => {
              const count = floorCounts.get(floor) ?? 0;
              return (
                <button
                  key={floor}
                  type="button"
                  onClick={() => setFloorFilter(floor)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    floorFilter === floor
                      ? 'border-[#236b58] bg-[#236b58] text-white'
                      : 'border-[#d6e2dd] bg-white text-[#415c54] hover:bg-[#f2f7f5]',
                  )}
                >
                  {DRAWING_FLOOR_LABELS[floor]} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#6f847d]">
              Disiplin:
            </span>
            <button
              type="button"
              onClick={() => setDisciplineFilter('all')}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                disciplineFilter === 'all'
                  ? 'border-[#18352e] bg-[#18352e] text-white'
                  : 'border-[#d6e2dd] bg-white text-[#415c54] hover:bg-[#f2f7f5]',
              )}
            >
              Tüm Disiplinler
            </button>
            {DRAWING_DISCIPLINES.map((discipline) => {
              const count = disciplineCounts.get(discipline) ?? 0;
              return (
                <button
                  key={discipline}
                  type="button"
                  onClick={() => setDisciplineFilter(discipline)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    disciplineFilter === discipline
                      ? 'border-[#18352e] bg-[#18352e] text-white'
                      : 'border-[#d6e2dd] bg-white text-[#415c54] hover:bg-[#f2f7f5]',
                  )}
                >
                  {discipline} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legacy Drive Archive Banner (only shown when active unarchived legacy sheets exist) */}
      {legacyActiveCount > 0 ? (
        <output className="flex flex-col gap-2.5 rounded-2xl border border-[#edd39f] bg-[#fff8e8] px-4 py-3 text-xs text-[#7c4e12] shadow-[0_6px_18px_rgba(154,107,43,0.06)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b57316] sm:mt-0" />
            <p className="leading-relaxed">
              <strong>{legacyActiveCount} aktif pafta</strong> Google Drive
              arşiv setinden yüklü. Güncel Revit / Press PDF paftalarınızı toplu
              yükleyerek eski Drive paftalarını{' '}
              <strong>veri silmeden arşive ayırabilirsiniz</strong>.
            </p>
          </div>
          {!readOnly ? (
            <Button
              type="button"
              size="sm"
              onClick={handleOpenUploadModal}
              className="h-8 shrink-0 bg-[#9a6b2b] text-xs font-bold text-white hover:bg-[#825820]"
            >
              <Upload className="h-3.5 w-3.5" />
              Revit / Press Toplu PDF Yükle
            </Button>
          ) : null}
        </output>
      ) : null}

      {/* Main Split Workspace: Revit Project Browser Sidebar + Zoom/Pan Stage */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
        {/* Revit Project Browser & Sheet Selector Sidebar */}
        <aside className="min-w-0 rounded-2xl border border-[#dce7e2] bg-white p-3 shadow-[0_8px_24px_rgba(24,53,46,0.035)]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#355249]">
              Pafta Listesi ({filteredSheets.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !showArchived;
                  setShowArchived(next);
                  if (!next && activeSheet?.isArchived) {
                    const fallback =
                      activeSheets.find(
                        (s) => normalizeDrawingCode(s.code) === '101-01',
                      ) ?? activeSheets[0];
                    setSelectedCode(fallback?.code ?? '');
                    setSelectedRevisionPath('');
                    setSelectedHotspotCode(null);
                    setSelectedPinId(null);
                    setDraftPinCoords(null);
                  } else if (next && activeSheet && !activeSheet.isArchived) {
                    setSelectedCode(activeSheet.code);
                  }
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors',
                  showArchived
                    ? 'border-[#9a6b2b] bg-[#fff5df] text-[#875814]'
                    : 'border-[#d6e2dd] bg-[#f8fbf9] text-[#516962] hover:bg-[#eef4f1]',
                )}
              >
                <Archive className="h-2.5 w-2.5" />
                Arşivlenenler ({archivedCount})
              </button>
              {(searchQuery ||
                floorFilter !== 'all' ||
                disciplineFilter !== 'all' ||
                mainCategoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFloorFilter('all');
                    setDisciplineFilter('all');
                    setMainCategoryFilter('all');
                  }}
                  className="text-[11px] font-semibold text-[#236b58] hover:underline"
                >
                  Filtreyi Temizle
                </button>
              )}
            </div>
          </div>

          {/* Tree / List Mode Switcher + Expand/Collapse All */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <fieldset className="m-0 inline-flex min-w-0 rounded-lg border border-[#d6e2dd] bg-[#f4f8f6] p-0.5">
              <legend className="sr-only">Pafta listesi görünüm modu</legend>
              <button
                type="button"
                onClick={() => setBrowserTreeMode('tree')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-colors',
                  browserTreeMode === 'tree'
                    ? 'bg-[#18352e] text-white shadow-xs'
                    : 'text-[#48635b] hover:text-[#18352e]',
                )}
              >
                <FolderTree className="h-3 w-3" />
                Ağaç
              </button>
              <button
                type="button"
                onClick={() => setBrowserTreeMode('flat')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-colors',
                  browserTreeMode === 'flat'
                    ? 'bg-[#18352e] text-white shadow-xs'
                    : 'text-[#48635b] hover:text-[#18352e]',
                )}
              >
                <List className="h-3 w-3" />
                Liste
              </button>
            </fieldset>

            {browserTreeMode === 'tree' && browserTree.length > 0 ? (
              <button
                type="button"
                disabled={hasAutoExpandFilters}
                title={
                  hasAutoExpandFilters
                    ? 'Arama veya kat/disiplin filtresi aktifken eşleşen klasörler otomatik açılır'
                    : 'Tüm klasörleri aç veya kapat'
                }
                onClick={handleToggleAllGroups}
                className="rounded-md border border-[#d6e2dd] bg-white px-2 py-1 text-[10px] font-bold text-[#355249] transition-colors hover:bg-[#f2f7f5] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {allSubGroupsExpanded ? 'Tümünü Kapat' : 'Tümünü Aç'}
              </button>
            ) : null}
          </div>

          {/* Ana Kategori Pills */}
          <div className="mb-2.5 flex flex-wrap items-center gap-1 border-b border-[#e8efec] pb-2.5">
            <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6f847d]">
              Ana Kategori:
            </span>
            <button
              type="button"
              onClick={() => setMainCategoryFilter('all')}
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors',
                mainCategoryFilter === 'all'
                  ? 'border-[#18352e] bg-[#18352e] text-white'
                  : 'border-[#d6e2dd] bg-[#f8fbf9] text-[#415c54] hover:bg-[#eef4f1]',
              )}
            >
              Tümü ({visiblePool.length})
            </button>
            {REVIT_MAIN_CATEGORIES.map((cat) => {
              const count = mainCategoryCounts.get(cat.id) ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={cat.label}
                  onClick={() => {
                    setMainCategoryFilter(cat.id);
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [`main:${cat.id}`]: false,
                    }));
                  }}
                  className={cn(
                    'rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors',
                    mainCategoryFilter === cat.id
                      ? 'border-[#236b58] bg-[#236b58] text-white'
                      : 'border-[#d6e2dd] bg-white text-[#355249] hover:bg-[#f2f7f5]',
                  )}
                >
                  {cat.shortLabel} ({count})
                </button>
              );
            })}
            {extraMainCategories.map((catId) => {
              const count = mainCategoryCounts.get(catId) ?? 0;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => {
                    setMainCategoryFilter(catId);
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [`main:${catId}`]: false,
                    }));
                  }}
                  className={cn(
                    'rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors',
                    mainCategoryFilter === catId
                      ? 'border-[#236b58] bg-[#236b58] text-white'
                      : 'border-[#d6e2dd] bg-white text-[#355249] hover:bg-[#f2f7f5]',
                  )}
                >
                  {catId} ({count})
                </button>
              );
            })}
          </div>

          {filteredSheets.length === 0 ? (
            <div className="space-y-2 rounded-xl border border-dashed border-[#d5e2dc] bg-[#f8fbf9] p-6 text-center text-xs text-[#647a73]">
              <Layers className="mx-auto h-5 w-5 text-[#7a928a]" />
              <p>Seçili filtrelerle eşleşen pafta bulunamadı.</p>
              {archivedCount > 0 && !showArchived ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setShowArchived(true)}
                >
                  <ArchiveRestore className="h-3 w-3" />
                  Arşivlenenleri Göster ({archivedCount})
                </Button>
              ) : null}
            </div>
          ) : browserTreeMode === 'tree' ? (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5 lg:max-h-[640px]">
              {browserTree.map((main) => {
                const mainCollapsed = isMainGroupCollapsed(
                  main.key,
                  main.mainCategory,
                );
                return (
                  <div
                    key={main.key}
                    className="rounded-xl border border-[#dce7e2] bg-[#f9fcfa]"
                  >
                    <button
                      type="button"
                      aria-expanded={!mainCollapsed}
                      title={main.label}
                      onClick={() =>
                        toggleGroupCollapsed(main.key, mainCollapsed)
                      }
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#eef6f2]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {mainCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#4a665d]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#236b58]" />
                        )}
                        {mainCollapsed ? (
                          <Folder className="h-3.5 w-3.5 shrink-0 text-[#9a6b2b]" />
                        ) : (
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#236b58]" />
                        )}
                        <span className="truncate font-mono text-[11px] font-extrabold text-[#18352e]">
                          {main.mainCategory}
                        </span>
                      </span>
                      <Badge
                        variant="outline"
                        className="h-4 shrink-0 border-[#c9ddd4] bg-white px-1.5 font-mono text-[9px] font-bold text-[#2b5b4b]"
                      >
                        {main.totalCount}
                      </Badge>
                    </button>

                    {!mainCollapsed ? (
                      <div className="space-y-1 border-t border-[#e5efea] px-1.5 py-1.5">
                        {main.subCategories.map((sub) => {
                          const subCollapsed = isSubGroupCollapsed(sub.key);
                          const containsActive = activeSubKey === sub.key;
                          return (
                            <div
                              key={sub.key}
                              className={cn(
                                'rounded-lg border transition-colors',
                                containsActive
                                  ? 'border-[#b9dbc9] bg-white'
                                  : 'border-transparent bg-white/80',
                              )}
                            >
                              <button
                                type="button"
                                aria-expanded={!subCollapsed}
                                onClick={() =>
                                  toggleGroupCollapsed(sub.key, subCollapsed)
                                }
                                className="flex w-full items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#eef6f2]"
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  {subCollapsed ? (
                                    <ChevronRight className="h-3 w-3 shrink-0 text-[#5d736c]" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3 shrink-0 text-[#236b58]" />
                                  )}
                                  <Folder className="h-3 w-3 shrink-0 text-[#5b7a6f]" />
                                  <span className="truncate font-mono text-[10px] font-bold text-[#25443c]">
                                    {sub.subCategory}
                                  </span>
                                </span>
                                <span className="shrink-0 rounded-full bg-[#e8f2ed] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#1f5c4a]">
                                  {sub.sheets.length}
                                </span>
                              </button>

                              {!subCollapsed ? (
                                <div className="space-y-1 border-t border-[#eef4f1] p-1.5 pl-2.5">
                                  {sub.sheets.map((sheet) =>
                                    renderSheetCard(sheet, true),
                                  )}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid max-h-60 gap-2 overflow-y-auto pr-0.5 lg:max-h-[640px]">
              {filteredSheets.map((sheet) => renderSheetCard(sheet, false))}
            </div>
          )}
        </aside>

        {/* Interactive Zoom & Pan Stage */}
        <section
          aria-label="Pafta çizim sahnesi"
          className={cn(
            'flex min-w-0 flex-col overflow-hidden border border-[#dce7e2] bg-white shadow-[0_8px_24px_rgba(24,53,46,0.04)]',
            isFullscreen
              ? 'fixed inset-0 z-50 rounded-none border-0'
              : 'rounded-2xl',
          )}
        >
          {activeSheet ? (
            <>
              {/* Stage Top Info + Revision + Controls */}
              <div className="border-b border-[#e5ede9] bg-[#f9fcfa] px-3 py-2.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-[#18352e] sm:text-sm">
                        {activeSheet.code}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-[#b9dbc9] bg-[#ecf8f2] text-[10px] font-bold text-[#1f5c4a]"
                      >
                        {activeSheet.floor}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border-[#d6e1dc] bg-white text-[10px] font-semibold text-[#3f5951]"
                      >
                        {activeSheet.discipline}
                      </Badge>
                      {activeSheetGrouping ? (
                        <Badge
                          variant="outline"
                          className="border-[#d6e1dc] bg-[#f4f8f6] font-mono text-[10px] font-semibold text-[#2d4840]"
                        >
                          {activeSheetGrouping.mainCategory} /{' '}
                          {activeSheetGrouping.subCategory}
                        </Badge>
                      ) : null}
                      {activeSheet.isArchived ? (
                        <Badge
                          variant="outline"
                          className="border-[#e4cfab] bg-[#fff6e4] text-[10px] font-bold text-[#8a5d17]"
                        >
                          Arşivde
                        </Badge>
                      ) : null}
                      {activeSheet.sourceTag &&
                      !isLegacyDriveSeedSheet(activeSheet) ? (
                        <Badge
                          variant="outline"
                          className="border-[#c5ddd2] bg-[#f1f9f5] text-[10px] font-bold text-[#1f5c4a]"
                        >
                          {activeSheet.sourceTag}
                        </Badge>
                      ) : null}
                      {isUsingVectorFloorPlanPreview ? (
                        <Badge
                          variant="outline"
                          className="border-[#edd29f] bg-[#fff7e4] text-[10px] font-bold text-[#8d5c16]"
                        >
                          Revit Vektör Önizleme — PDF yüklenince otomatik
                          bağlanır
                        </Badge>
                      ) : null}
                      {isViewingOlderRevision ? (
                        <Badge
                          variant="outline"
                          className="border-[#edd39f] bg-[#fff5df] text-[10px] font-bold text-[#9a681e]"
                        >
                          Eski Revizyon: {displayRevision}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-[#314a44]">
                      {activeSheet.title}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeRevisions.length > 1 ? (
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor="drawing-revision-select"
                          className="text-[10px] font-bold text-[#536b64]"
                        >
                          Revizyon:
                        </label>
                        <select
                          id="drawing-revision-select"
                          value={displayStoragePath}
                          onChange={(e) => {
                            setSelectedRevisionPath(e.target.value);
                            setViewport((prev) => ({
                              ...prev,
                              scale: null,
                              panX: 0,
                              panY: 0,
                            }));
                          }}
                          className="h-7 rounded-lg border border-[#cfdcd6] bg-white px-2 text-[11px] font-semibold text-[#1d302e]"
                        >
                          {activeRevisions.map((rev) => (
                            <option
                              key={rev.storagePath}
                              value={rev.storagePath}
                            >
                              {rev.revision} (
                              {formatArchiveDateStamp(rev.uploadedAt)})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <Badge
                        variant="outline"
                        className="h-7 border-[#cfdcd6] bg-white px-2 text-[11px] font-bold text-[#203230]"
                      >
                        {displayRevision}
                      </Badge>
                    )}

                    {displayDriveUrl ? (
                      <a
                        href={displayDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-2 text-[11px] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Kaynak PDF
                      </a>
                    ) : null}

                    {activeSheet && activeSheetMatchedRooms.length > 0 ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setQrModalTitle(
                            `${activeSheet.code} · Pafta Kapı QR Etiketleri (${activeSheetMatchedRooms.length} mahal)`,
                          );
                          setQrModalRooms(activeSheetMatchedRooms);
                        }}
                        className="h-7 border-[#c8dfd3] bg-[#eef8f3] text-[11px] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
                      >
                        <QrCode className="h-3 w-3" />
                        Pafta QR ({activeSheetMatchedRooms.length})
                      </Button>
                    ) : null}

                    {!readOnly ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          void handleToggleSheetArchived(activeSheet)
                        }
                        className="h-7 text-[11px] font-semibold"
                      >
                        {activeSheet.isArchived ? (
                          <>
                            <ArchiveRestore className="h-3 w-3" />
                            Arşivden Çıkar
                          </>
                        ) : (
                          <>
                            <Archive className="h-3 w-3" />
                            Arşive Ayır
                          </>
                        )}
                      </Button>
                    ) : null}
                  </div>
                </div>

                {/* Toolbar Controls */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => handleZoomBy(1 / 1.25)}
                    aria-label="Uzaklaştır"
                    title="Uzaklaştır"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">-</span>
                  </Button>

                  <output
                    aria-label="Yakınlaştırma oranı"
                    className="inline-flex h-6 min-w-12 items-center justify-center rounded-md border border-[#d6e2dd] bg-white px-2 font-mono text-[11px] font-bold text-[#18352e]"
                  >
                    %{zoomPercent}
                  </output>

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => handleZoomBy(1.25)}
                    aria-label="Yakınlaştır"
                    title="Yakınlaştır"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">+</span>
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleFitStage}
                  >
                    Sığdır
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleActualSize}
                  >
                    %100
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleRotate90}
                  >
                    <RotateCw className="h-3 w-3" />
                    90° Döndür
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant={showOverlays ? 'secondary' : 'outline'}
                    onClick={() => setShowOverlays((prev) => !prev)}
                  >
                    {showOverlays ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3" />
                    )}
                    Mahal &amp; İğneler (
                    {activeSheet.roomHotspots.length + activeSheet.pins.length})
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    disabled={readOnly}
                    variant={pinMode ? 'default' : 'outline'}
                    onClick={() => {
                      setPinMode((prev) => {
                        const next = !prev;
                        if (next) {
                          setMeasureMode('off');
                          setHoverSnap(null);
                          setLoupeState(null);
                        }
                        return next;
                      });
                      setShowOverlays(true);
                      setDraftPinCoords(null);
                    }}
                    className={cn(
                      pinMode && 'bg-[#9a6b2b] text-white hover:bg-[#825820]',
                    )}
                  >
                    <Pin className="h-3 w-3" />
                    Saha İğnesi Bırak
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant={measureMode !== 'off' ? 'default' : 'outline'}
                    onClick={() => {
                      setMeasureMode((prev) => {
                        const next = prev === 'off' ? 'distance' : 'off';
                        if (next !== 'off') {
                          setPinMode(false);
                          setDraftPinCoords(null);
                        } else {
                          setActiveMeasurePoints([]);
                          setCalibratePoints([]);
                          setHoverSnap(null);
                          setLoupeState(null);
                        }
                        return next;
                      });
                    }}
                    className={cn(
                      measureMode !== 'off' &&
                        'bg-[#1f5c4a] text-white hover:bg-[#184b3c]',
                    )}
                  >
                    <Ruler className="h-3 w-3" />
                    Ölçüm
                    {savedMeasurements.length > 0
                      ? ` (${savedMeasurements.length})`
                      : ''}
                  </Button>

                  {displayPdfStoragePath ? (
                    <Button
                      type="button"
                      size="xs"
                      variant={vectorHdMode === 'off' ? 'outline' : 'secondary'}
                      onClick={() => {
                        setVectorErrorUrl(null);
                        setVectorHdMode((prev) =>
                          prev === 'off'
                            ? 'on'
                            : prev === 'auto'
                              ? 'on'
                              : 'off',
                        );
                      }}
                      title={
                        vectorHdMode === 'off'
                          ? 'Vektör PDF HD yakınlaştırmayı aç'
                          : isVectorLoading
                            ? 'Orijinal vektör PDF yükleniyor…'
                            : activeVectorTile
                              ? 'Vektör PDF HD aktif (kapatmak için tıklayın)'
                              : 'Yakınlaştırıldığında vektör PDF otomatik devreye girer'
                      }
                      className={cn(
                        vectorHdMode !== 'off' &&
                          activeVectorTile &&
                          'border border-[#9fd4bc] bg-[#e6f7ef] font-bold text-[#145c43]',
                        vectorHdMode !== 'off' &&
                          isVectorLoading &&
                          'border border-[#edd39f] bg-[#fff8e8] font-bold text-[#875814]',
                      )}
                    >
                      <Sparkles className="h-3 w-3" />
                      {vectorHdMode === 'off'
                        ? 'Vektör HD: Kapalı'
                        : isVectorLoading
                          ? 'Vektör PDF…'
                          : activeVectorTile
                            ? 'Vektör HD ✓'
                            : 'Vektör HD'}
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setIsFullscreen((prev) => !prev)}
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3 w-3" />
                        Çık
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3" />
                        Tam Ekran
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void handleDownloadWebp()}
                  >
                    <Download className="h-3 w-3" />
                    WebP İndir
                  </Button>

                  {activePdfUrl ? (
                    <a
                      href={activePdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-6 items-center gap-1 rounded-md border border-[#cfdcd6] bg-white px-2 text-[11px] font-semibold text-[#1f5c4a] hover:bg-[#eef8f3]"
                    >
                      <FileText className="h-3 w-3" />
                      Vektör PDF
                    </a>
                  ) : null}

                  {!canRenderImage &&
                  onRequestSignedUrls &&
                  displayStoragePath ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void handleRefreshActiveUrl()}
                    >
                      <RefreshCw className="h-3 w-3" />
                      Görseli Yenile
                    </Button>
                  ) : null}
                </div>

                {measureMode !== 'off' ? (
                  <DrawingMeasureToolbar
                    mode={measureMode}
                    onSelectMode={(next) => {
                      setMeasureMode(next);
                      setActiveMeasurePoints([]);
                      setCalibratePoints([]);
                      setHoverSnap(null);
                      setLoupeState(null);
                    }}
                    resolvedScale={resolvedScale}
                    scaleOverrideDenom={scaleOverrideDenom}
                    onChangeScaleOverride={setScaleOverrideDenom}
                    onPersistScale={handlePersistScaleOverride}
                    canPersist={!readOnly && Boolean(onUpdateSheets)}
                    orthoEnabled={orthoSnapEnabled}
                    onToggleOrtho={() => setOrthoSnapEnabled((prev) => !prev)}
                    vectorSnapEnabled={vectorSnapEnabled}
                    onToggleVectorSnap={() =>
                      setVectorSnapEnabled((prev) => !prev)
                    }
                    vectorVertexCount={activeVectorHandle?.vertices.length ?? 0}
                    hasVectorPdf={Boolean(displayPdfStoragePath)}
                    activePointCount={activeMeasurePoints.length}
                    savedMeasurements={savedMeasurements}
                    calibratePointsCount={calibratePoints.length}
                    calibrateInput={calibrateInput}
                    onChangeCalibrateInput={setCalibrateInput}
                    onApplyCalibration={handleApplyTwoPointCalibration}
                    onClearCalibration={handleClearSheetCalibration}
                    hasSavedCalibration={Boolean(
                      activeLocalCal ||
                      (activeSheet.calibratedMetersPerPercentX &&
                        activeSheet.calibratedMetersPerPercentY),
                    )}
                    onUndoPoint={() => {
                      if (measureMode === 'calibrate') {
                        setCalibratePoints((prev) => prev.slice(0, -1));
                      } else {
                        setActiveMeasurePoints((prev) => prev.slice(0, -1));
                      }
                    }}
                    onFinishActive={handleFinishActiveMeasurement}
                    onClearAll={() => {
                      setSavedMeasurements([]);
                      setActiveMeasurePoints([]);
                      setCalibratePoints([]);
                      setHoverSnap(null);
                      setLoupeState(null);
                    }}
                    onCopySummary={() => void handleCopyLatestMeasurement()}
                    copiedSummary={copiedMeasureSummary}
                    onCreatePinFromMeasurement={
                      !readOnly
                        ? handleCreatePinFromLatestMeasurement
                        : undefined
                    }
                  />
                ) : null}

                {pinMode && !readOnly ? (
                  <output className="mt-2 block rounded-lg border border-[#edd39f] bg-[#fff8e8] px-2.5 py-1.5 text-[11px] font-semibold text-[#875814]">
                    İğne modu aktif: Pafta üzerinde işaretlemek istediğiniz
                    noktaya dokunun veya tıklayın.
                  </output>
                ) : null}
              </div>

              {/* Interactive Canvas Stage */}
              <div
                className={cn(
                  'relative w-full overflow-hidden bg-[#edf3f0]',
                  isFullscreen ? 'flex-1' : 'h-[430px] sm:h-[580px]',
                )}
              >
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerEnd}
                  onPointerCancel={handleStagePointerEnd}
                  onLostPointerCapture={handleStageLostPointerCapture}
                  onDoubleClick={handleStageDoubleClick}
                  className={cn(
                    'absolute inset-0 select-none touch-none',
                    measureMode !== 'off' || (pinMode && !readOnly)
                      ? 'cursor-crosshair'
                      : 'cursor-grab active:cursor-grabbing',
                  )}
                >
                  {/* Transformed Sheet Plane */}
                  <div
                    className="pointer-events-none absolute top-1/2 left-1/2 origin-center shadow-[0_14px_40px_rgba(24,53,46,0.18)]"
                    style={{
                      width: `${rawWidth}px`,
                      height: `${rawHeight}px`,
                      transform: `translate(-50%, -50%) translate(${viewport.panX}px, ${viewport.panY}px) scale(${effectiveScale}) rotate(${viewport.rotation}deg)`,
                    }}
                  >
                    {canRenderImage ? (
                      <>
                        {/* oxlint-disable-next-line next/no-img-element */}
                        <img
                          ref={imageElRef}
                          src={activeImageUrl}
                          alt={`${activeSheet.code} ${activeSheet.title}`}
                          crossOrigin="anonymous"
                          draggable={false}
                          onLoad={(e) => {
                            const imgEl = e.currentTarget;
                            if (
                              imgEl.naturalWidth > 0 &&
                              imgEl.naturalHeight > 0
                            ) {
                              setNaturalImageDims((prev) => ({
                                ...prev,
                                [activeImageUrl]: {
                                  width: imgEl.naturalWidth,
                                  height: imgEl.naturalHeight,
                                },
                              }));
                            }
                          }}
                          onError={() =>
                            setFailedImageUrls((prev) => ({
                              ...prev,
                              [activeImageUrl]: true,
                            }))
                          }
                          className="h-full w-full bg-white object-contain select-none"
                        />
                      </>
                    ) : isUsingVectorFloorPlanPreview ? (
                      <>
                        {/* oxlint-disable-next-line next/no-img-element */}
                        <img
                          ref={imageElRef}
                          src={activeVectorSvgDataUrl}
                          alt={`${activeSheet.code} Revit vektör kat planı önizlemesi`}
                          draggable={false}
                          className="h-full w-full bg-white object-contain select-none"
                        />
                        {showOverlays && activeRoomOverlays.length > 0 ? (
                          <>
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 h-full w-full"
                            >
                              {activeRoomOverlays.map((ov) => {
                                const roomKey = ov.roomCode
                                  .trim()
                                  .toUpperCase();
                                const isSelected =
                                  selectedHotspotCode?.trim().toUpperCase() ===
                                  roomKey;
                                const pointsAttr = ov.polygonPercent
                                  .map(([x, y]) => `${x},${y}`)
                                  .join(' ');
                                return (
                                  <polygon
                                    key={roomKey}
                                    points={pointsAttr}
                                    fill={
                                      isSelected
                                        ? 'rgba(35, 107, 88, 0.28)'
                                        : 'rgba(35, 107, 88, 0.04)'
                                    }
                                    stroke={
                                      isSelected
                                        ? '#174d3d'
                                        : 'rgba(35, 107, 88, 0.35)'
                                    }
                                    strokeWidth={isSelected ? 0.55 : 0.25}
                                  />
                                );
                              })}
                            </svg>
                            <div
                              aria-label="Tıklanabilir Revit mahal poligonları"
                              className="pointer-events-none absolute inset-0 h-full w-full"
                            >
                              {activeRoomOverlays.map((ov) => {
                                const roomKey = ov.roomCode
                                  .trim()
                                  .toUpperCase();
                                const clipPath = `polygon(${ov.polygonPercent
                                  .map(([x, y]) => `${x}% ${y}%`)
                                  .join(', ')})`;
                                const titleText = `${ov.roomCode} · ${ov.roomName}${
                                  ov.areaSqm > 0
                                    ? ` (${ov.areaSqm.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} m²)`
                                    : ''
                                }`;
                                return (
                                  <button
                                    key={roomKey}
                                    type="button"
                                    aria-label={`Mahal poligonu: ${ov.roomCode} ${ov.roomName}`}
                                    title={titleText}
                                    style={{ clipPath }}
                                    className="pointer-events-auto absolute inset-0 h-full w-full cursor-pointer border-0 bg-transparent p-0 outline-none transition-colors hover:bg-[#236b58]/15 focus-visible:bg-[#236b58]/20"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onDoubleClick={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedHotspotCode(roomKey);
                                      setSelectedPinId(null);
                                      setDraftPinCoords(null);
                                    }}
                                  />
                                );
                              })}
                            </div>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <ArchitecturalBlueprintFallback
                        sheet={activeSheet}
                        width={rawWidth}
                        height={rawHeight}
                        revision={displayRevision}
                        loadingUrl={loadingUrls}
                        urlFailed={isImageBroken}
                      />
                    )}

                    {/* Crisp Vector PDF Viewport Tile Overlay */}
                    {activePdfUrl ? (
                      <canvas
                        ref={vectorCanvasRef}
                        aria-hidden="true"
                        className={cn(
                          'pointer-events-none absolute transition-opacity duration-100',
                          activeVectorTile
                            ? 'visible opacity-100'
                            : 'invisible opacity-0',
                        )}
                        style={
                          activeVectorTile
                            ? {
                                left: `${activeVectorTile.u0 * 100}%`,
                                top: `${activeVectorTile.v0 * 100}%`,
                                width: `${(activeVectorTile.u1 - activeVectorTile.u0) * 100}%`,
                                height: `${(activeVectorTile.v1 - activeVectorTile.v0) * 100}%`,
                              }
                            : {
                                left: '0%',
                                top: '0%',
                                width: '100%',
                                height: '100%',
                              }
                        }
                      />
                    ) : null}

                    {/* Counter-Scaled Room Hotspots & Field Pins Overlay */}
                    {showOverlays ? (
                      <div className="absolute inset-0">
                        {effectiveActiveHotspots.map((hotspot) => {
                          const roomKey = hotspot.roomCode.trim().toUpperCase();
                          const matchedRoom = resolveHotspotRoom(
                            hotspot.roomCode,
                          );
                          const progress = matchedRoom
                            ? roomProgressMap.get(
                                matchedRoom.code.trim().toUpperCase(),
                              )
                            : undefined;
                          const isSelected =
                            selectedHotspotCode?.trim().toUpperCase() ===
                            roomKey;
                          const status = progress?.status ?? null;
                          const xPct = clampHotspotPercent(hotspot.xPercent);
                          const yPct = clampHotspotPercent(hotspot.yPercent);
                          const compactDot =
                            effectiveScale < 0.4 && !isSelected;

                          return (
                            <div
                              key={roomKey}
                              className={cn(
                                'absolute h-0 w-0',
                                isSelected && 'z-10',
                              )}
                              style={{
                                left: `${xPct}%`,
                                top: `${yPct}%`,
                                transform: `rotate(${-viewport.rotation}deg) scale(${1 / effectiveScale})`,
                                transformOrigin: '0 0',
                              }}
                            >
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedHotspotCode(roomKey);
                                  setSelectedPinId(null);
                                  setDraftPinCoords(null);
                                }}
                                aria-label={`Mahal ${hotspot.roomCode}`}
                                title={`${hotspot.roomCode}${progress ? ` (%${progress.percent})` : ''}`}
                                className={
                                  compactDot
                                    ? cn(
                                        getHotspotToneClasses(
                                          status,
                                          isSelected,
                                        ),
                                        'pointer-events-auto block h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md transition-transform',
                                      )
                                    : cn(
                                        'pointer-events-auto inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-extrabold whitespace-nowrap transition-transform',
                                        getHotspotToneClasses(
                                          status,
                                          isSelected,
                                        ),
                                      )
                                }
                              >
                                {compactDot ? null : (
                                  <>
                                    <Building2 className="h-2.5 w-2.5 shrink-0" />
                                    <span>{hotspot.roomCode}</span>
                                    {progress ? (
                                      <span className="rounded-full bg-black/20 px-1 text-[9px]">
                                        %{progress.percent}
                                      </span>
                                    ) : null}
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}

                        {activeSheet.pins.map((pin) => {
                          const isSelected = selectedPinId === pin.id;
                          const xPct = clampHotspotPercent(pin.xPercent);
                          const yPct = clampHotspotPercent(pin.yPercent);
                          const photoCount = pin.photos?.length ?? 0;
                          return (
                            <div
                              key={pin.id}
                              className="absolute h-0 w-0"
                              style={{
                                left: `${xPct}%`,
                                top: `${yPct}%`,
                                transform: `rotate(${-viewport.rotation}deg) scale(${1 / effectiveScale})`,
                                transformOrigin: '0 0',
                              }}
                            >
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPinId(pin.id);
                                  setSelectedHotspotCode(null);
                                  setDraftPinCoords(null);
                                }}
                                aria-label={`Saha iğnesi: ${pin.title}`}
                                title={`${pin.title}${pin.linkedKanbanCode ? ` (${pin.linkedKanbanCode})` : ''}`}
                                className={cn(
                                  'pointer-events-auto relative flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 shadow-lg transition-transform',
                                  pin.resolved
                                    ? 'border-white bg-[#2c7a5f] text-white'
                                    : 'border-white bg-[#d9532f] text-white',
                                  isSelected &&
                                    'scale-125 ring-3 ring-[#18352e]',
                                )}
                              >
                                {pin.resolved ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <MapPin className="h-3.5 w-3.5" />
                                )}
                                {photoCount > 0 ? (
                                  <span className="absolute -right-1 -bottom-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#18352e] px-0.5 text-[8px] font-extrabold text-white">
                                    {photoCount}
                                  </span>
                                ) : null}
                              </button>
                            </div>
                          );
                        })}

                        {draftPinCoords ? (
                          <div
                            className="absolute h-0 w-0"
                            style={{
                              left: `${draftPinCoords.xPercent}%`,
                              top: `${draftPinCoords.yPercent}%`,
                              transform: `rotate(${-viewport.rotation}deg) scale(${1 / effectiveScale})`,
                              transformOrigin: '0 0',
                            }}
                          >
                            <div className="flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 animate-pulse items-center justify-center rounded-full border-2 border-white bg-[#9a6b2b] text-white shadow-lg">
                              <Plus className="h-4 w-4" />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Interactive Measurement & Calibration Vector Overlay */}
                    <DrawingMeasurePlaneOverlay
                      mode={measureMode}
                      savedMeasurements={savedMeasurements}
                      activePoints={activeMeasurePoints}
                      calibratePoints={calibratePoints}
                      hoverSnap={hoverSnap}
                      scale={resolvedScale}
                      effectiveScale={effectiveScale}
                      rotation={viewport.rotation}
                      onStartVertexDrag={handleStartVertexDrag}
                      onDeleteMeasurement={(id) =>
                        setSavedMeasurements((prev) =>
                          prev.filter((item) => item.id !== id),
                        )
                      }
                    />
                  </div>
                </div>

                {/* Finger-Offset 2.5x Magnifier Loupe */}
                <DrawingMagnifierLoupe
                  loupe={loupeState}
                  stageWidth={stageSize.width}
                  imageElRef={imageElRef}
                  vectorCanvasRef={vectorCanvasRef}
                  vectorTileBounds={activeVectorTile}
                />

                {/* Selected Room Hotspot Popover */}
                {selectedHotspot ? (
                  <div className="absolute inset-x-2 bottom-2 z-20 rounded-xl border border-[#cde0d7] bg-white/95 p-3 shadow-2xl backdrop-blur-xs sm:inset-x-auto sm:right-3 sm:bottom-3 sm:w-80">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-extrabold text-[#18352e]">
                          {selectedHotspot.roomCode}
                        </p>
                        {selectedHotspotRoom &&
                        selectedHotspotRoom.code.trim().toUpperCase() !==
                          selectedHotspot.roomCode.trim().toUpperCase() ? (
                          <p className="font-mono text-[10px] font-semibold text-[#236b58]">
                            Eşleşen kart: {selectedHotspotRoom.code}
                          </p>
                        ) : null}
                        <h4 className="truncate text-xs font-bold text-[#203230]">
                          {selectedHotspotRoom?.name ||
                            selectedHotspot.roomName ||
                            selectedHotspot.label ||
                            'Mahal Kaydı'}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedHotspotCode(null)}
                        aria-label="Mahal bilgisini kapat"
                        className="rounded-md p-1 text-[#5f766f] hover:bg-[#eef4f1]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {selectedHotspotRoom && selectedHotspotProgress ? (
                      <div className="mt-2 space-y-2 text-[11px] text-[#455e57]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="border-[#cbe0d6] bg-[#f1f8f4] text-[10px] font-bold text-[#1f5c4a]"
                          >
                            {selectedHotspotProgress.status}
                          </Badge>
                          <span>{selectedHotspotRoom.floor}</span>
                          {selectedHotspotRoom.areaSqm ? (
                            <span>· {selectedHotspotRoom.areaSqm} m²</span>
                          ) : null}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-semibold">
                            <span>Kontrol İlerlemesi</span>
                            <span>
                              %{selectedHotspotProgress.percent} (
                              {selectedHotspotProgress.completed}/
                              {selectedHotspotProgress.applicable})
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[#e4ece8]">
                            <div
                              className="h-full rounded-full bg-[#236b58]"
                              style={{
                                width: `${selectedHotspotProgress.percent}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-[10px] font-semibold">
                          <span className="text-[#a4543d]">
                            Eksik: {selectedHotspotProgress.missingCount}
                          </span>
                          <span className="text-[#9a681e]">
                            Açık Punch: {selectedHotspotProgress.openPunchCount}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-[#5e746d]">
                        Bu mahal kodu henüz mahal teslim listesiyle
                        eşleştirilmedi.
                      </p>
                    )}

                    {selectedHotspotRoom ? (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setQrModalTitle(
                              `${selectedHotspotRoom.code} · Kapı QR Etiketi`,
                            );
                            setQrModalRooms([selectedHotspotRoom]);
                          }}
                          className={cn(
                            'h-8 border-[#c8dfd3] bg-[#eef8f3] text-xs font-bold text-[#1f5c4a] hover:bg-[#dff1e8]',
                            onOpenRoom ? 'shrink-0 px-2.5' : 'w-full',
                          )}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Kapı QR
                        </Button>
                        {onOpenRoom ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onOpenRoom(selectedHotspotRoom.code)}
                            className="h-8 flex-1 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Mahal Kartına Git
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Selected Field Pin Popover */}
                {selectedPin ? (
                  <div className="absolute inset-x-2 bottom-2 z-20 max-h-[calc(100%-1rem)] overflow-y-auto rounded-xl border border-[#e3d7be] bg-white/95 p-3 shadow-2xl backdrop-blur-xs sm:inset-x-auto sm:right-3 sm:bottom-3 sm:w-96">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[10px] font-bold',
                              selectedPin.resolved
                                ? 'border-[#b9d6c4] bg-[#edf8ef] text-[#286843]'
                                : 'border-[#f0c9bd] bg-[#fff0eb] text-[#a4543d]',
                            )}
                          >
                            {selectedPin.resolved ? 'Çözüldü' : 'Açık İğne'}
                          </Badge>
                          {selectedPin.category ? (
                            <span className="text-[10px] font-semibold text-[#6f837c]">
                              {selectedPin.category}
                            </span>
                          ) : null}
                        </div>
                        <h4 className="mt-1 text-xs font-bold text-[#18352e]">
                          {selectedPin.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPinId(null)}
                        aria-label="Saha iğnesini kapat"
                        className="rounded-md p-1 text-[#5f766f] hover:bg-[#eef4f1]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {selectedPin.note ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#39534c]">
                        {selectedPin.note}
                      </p>
                    ) : null}

                    {selectedPin.linkedKanbanCode ||
                    selectedPin.linkedPunchId ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {selectedPin.linkedKanbanCode ? (
                          onOpenKanbanIssue ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenKanbanIssue(
                                  selectedPin.linkedKanbanCode ?? '',
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#b9dbc9] bg-[#eef8f3] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#1f5c4a] transition-colors hover:bg-[#dff1e8]"
                            >
                              <ExternalLink className="h-2.5 w-2.5" />
                              Kanban: {selectedPin.linkedKanbanCode}
                            </button>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-[#b9dbc9] bg-[#eef8f3] font-mono text-[10px] font-bold text-[#1f5c4a]"
                            >
                              Kanban: {selectedPin.linkedKanbanCode}
                            </Badge>
                          )
                        ) : null}

                        {selectedPin.linkedPunchId ? (
                          <Badge
                            variant="outline"
                            className="border-[#edd39f] bg-[#fff5df] font-mono text-[10px] font-bold text-[#8a5d17]"
                          >
                            Mahal Punch: {selectedPin.linkedPunchId}
                          </Badge>
                        ) : null}
                      </div>
                    ) : null}

                    {selectedPin.photos && selectedPin.photos.length > 0 ? (
                      <div className="mt-2.5">
                        <p className="mb-1 text-[10px] font-bold text-[#445f57]">
                          Saha Fotoğrafları ({selectedPin.photos.length})
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {selectedPin.photos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setPreviewPhoto(photo)}
                              aria-label={`Fotoğrafı büyüt: ${photo.caption || 'Saha fotoğrafı'}`}
                              className="group relative h-14 w-full overflow-hidden rounded-lg border border-[#d6e3dd] bg-[#f4f8f6]"
                            >
                              {/* oxlint-disable-next-line next/no-img-element */}
                              <img
                                src={photo.dataUrl}
                                alt={photo.caption || 'Saha iğnesi fotoğrafı'}
                                loading="lazy"
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                              {photo.driveStatus === 'synced' ? (
                                <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#18352e]/85 px-1 py-0.5 text-[7px] font-extrabold text-[#b8f0d4]">
                                  Drive
                                </span>
                              ) : photo.driveStatus === 'failed' ? (
                                <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#9f3124]/90 px-1 py-0.5 text-[7px] font-extrabold text-white">
                                  Hata
                                </span>
                              ) : (
                                <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#5c726b]/90 px-1 py-0.5 text-[7px] font-extrabold text-white">
                                  Yerel
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-2 space-y-0.5 text-[10px] text-[#637972]">
                      <p>
                        Ekleyen: <strong>{selectedPin.author}</strong> ·{' '}
                        {formatAuditDate(selectedPin.createdAt)}
                      </p>
                      {selectedPin.resolved && selectedPin.resolvedBy ? (
                        <p className="text-[#286843]">
                          Çözen: <strong>{selectedPin.resolvedBy}</strong>
                          {selectedPin.resolvedAt
                            ? ` · ${formatAuditDate(selectedPin.resolvedAt)}`
                            : ''}
                        </p>
                      ) : null}
                      {selectedPin.roomCode ? (
                        <p>
                          İlgili Mahal:{' '}
                          <span className="font-mono font-bold text-[#18352e]">
                            {selectedPin.roomCode}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {!readOnly ? (
                        <Button
                          type="button"
                          size="xs"
                          variant={selectedPin.resolved ? 'outline' : 'default'}
                          onClick={() =>
                            void handleTogglePinResolved(selectedPin)
                          }
                          className={cn(
                            'h-7 flex-1 text-[11px] font-bold',
                            !selectedPin.resolved &&
                              'bg-[#236b58] text-white hover:bg-[#1d594a]',
                          )}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {selectedPin.resolved
                            ? 'Tekrar Aç'
                            : 'Çözüldü İşaretle'}
                        </Button>
                      ) : null}

                      {selectedPin.roomCode && onOpenRoom ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => onOpenRoom(selectedPin.roomCode ?? '')}
                          className="h-7 text-[11px] font-bold"
                        >
                          Mahale Git
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* New Pin Creation Popover */}
                {draftPinCoords && !readOnly ? (
                  <form
                    onSubmit={(e) => void handleSaveNewPin(e)}
                    className="absolute inset-x-2 bottom-2 z-20 max-h-[calc(100%-1rem)] space-y-2.5 overflow-y-auto rounded-xl border border-[#d6c299] bg-white p-3 shadow-2xl sm:inset-x-auto sm:right-3 sm:bottom-3 sm:w-96"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#18352e]">
                        Yeni Saha İğnesi (%{draftPinCoords.xPercent}, %
                        {draftPinCoords.yPercent})
                      </span>
                      <button
                        type="button"
                        disabled={draftPinSaveBusy}
                        onClick={() => setDraftPinCoords(null)}
                        aria-label="Yeni iğneyi iptal et"
                        className="rounded-md p-1 text-[#5f766f] hover:bg-[#eef4f1]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="drawing-pin-title"
                        className="mb-1 block text-[10px] font-bold text-[#445f57]"
                      >
                        İğne Başlığı *
                      </label>
                      <input
                        id="drawing-pin-title"
                        type="text"
                        required
                        disabled={draftPinSaveBusy}
                        value={draftPinTitle}
                        onChange={(e) => setDraftPinTitle(e.target.value)}
                        placeholder="Örn. DKP şaft geçişi kot çakışması"
                        className="h-8 w-full rounded-lg border border-[#d3e0da] px-2.5 text-xs text-[#1d302e]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="drawing-pin-category"
                          className="mb-1 block text-[10px] font-bold text-[#445f57]"
                        >
                          Kategori
                        </label>
                        <select
                          id="drawing-pin-category"
                          disabled={draftPinSaveBusy}
                          value={draftPinCategory}
                          onChange={(e) => {
                            const nextCat = e.target.value;
                            setDraftPinCategory(nextCat);
                            const issueCat = isPinIssueCategory(nextCat);
                            setCreatePinKanban(issueCat);
                            setCreatePinPunch(issueCat);
                          }}
                          className="h-8 w-full rounded-lg border border-[#d3e0da] bg-white px-2 text-xs text-[#1d302e]"
                        >
                          {DRAWING_PIN_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="drawing-pin-room"
                          className="mb-1 block text-[10px] font-bold text-[#445f57]"
                        >
                          İlgili Mahal
                        </label>
                        <select
                          id="drawing-pin-room"
                          disabled={draftPinSaveBusy}
                          value={draftPinRoomCode}
                          onChange={(e) => setDraftPinRoomCode(e.target.value)}
                          className="h-8 w-full rounded-lg border border-[#d3e0da] bg-white px-2 text-xs text-[#1d302e]"
                        >
                          <option value="">Seçiniz (Opsiyonel)</option>
                          {activeSheet.roomHotspots.map((hotspot) => (
                            <option
                              key={hotspot.roomCode}
                              value={hotspot.roomCode}
                            >
                              {hotspot.roomCode}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="drawing-pin-note"
                        className="mb-1 block text-[10px] font-bold text-[#445f57]"
                      >
                        Saha Notu
                      </label>
                      <textarea
                        id="drawing-pin-note"
                        rows={2}
                        disabled={draftPinSaveBusy}
                        value={draftPinNote}
                        onChange={(e) => setDraftPinNote(e.target.value)}
                        placeholder="Ölçü, fotoğraf referansı veya sorumluya not…"
                        className="w-full rounded-lg border border-[#d3e0da] px-2.5 py-1.5 text-xs text-[#1d302e]"
                      />
                    </div>

                    <div className="space-y-1.5 rounded-lg border border-[#dce7e2] bg-[#f8fbf9] p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#355249]">
                          <Camera className="h-3 w-3 text-[#236b58]" />
                          Saha Fotoğrafı ({draftPinPhotos.length}/
                          {MAX_PIN_PHOTOS})
                        </span>
                        {draftPinPhotoBusy ? (
                          <span className="text-[10px] font-semibold text-[#9a6b2b]">
                            Hazırlanıyor…
                          </span>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label
                          htmlFor="drawing-pin-camera"
                          className={cn(
                            'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#236b58] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#1d594a]',
                            (draftPinPhotoBusy ||
                              draftPinSaveBusy ||
                              draftPinPhotos.length >= MAX_PIN_PHOTOS) &&
                              'pointer-events-none opacity-55',
                          )}
                        >
                          <Camera className="h-3.5 w-3.5 shrink-0" />
                          Kameradan Çek
                        </label>
                        <input
                          id="drawing-pin-camera"
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={
                            draftPinPhotoBusy ||
                            draftPinSaveBusy ||
                            draftPinPhotos.length >= MAX_PIN_PHOTOS
                          }
                          onChange={(e) => void handleSelectPinPhotos(e)}
                          className="sr-only"
                        />
                        <label
                          htmlFor="drawing-pin-photos"
                          className={cn(
                            'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#c6d9cf] bg-white px-2.5 text-[11px] font-bold text-[#1f5c4a] transition hover:bg-[#eef7f2]',
                            (draftPinPhotoBusy ||
                              draftPinSaveBusy ||
                              draftPinPhotos.length >= MAX_PIN_PHOTOS) &&
                              'pointer-events-none opacity-55',
                          )}
                        >
                          <Upload className="h-3.5 w-3.5 shrink-0" />
                          Galeriden Seç
                        </label>
                        <input
                          id="drawing-pin-photos"
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={
                            draftPinPhotoBusy ||
                            draftPinSaveBusy ||
                            draftPinPhotos.length >= MAX_PIN_PHOTOS
                          }
                          onChange={(e) => void handleSelectPinPhotos(e)}
                          className="sr-only"
                        />
                      </div>

                      {draftPinPhotos.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {draftPinPhotos.map((photo) => (
                            <div
                              key={photo.id}
                              className="relative h-14 w-14 overflow-hidden rounded-lg border border-[#cfe0d8] bg-white"
                            >
                              <button
                                type="button"
                                onClick={() => setPreviewPhoto(photo)}
                                aria-label={`Fotoğrafı önizle: ${photo.caption || 'Saha fotoğrafı'}`}
                                className="h-full w-full"
                              >
                                {/* oxlint-disable-next-line next/no-img-element */}
                                <img
                                  src={photo.dataUrl}
                                  alt={photo.caption || 'Taslak fotoğrafı'}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                disabled={draftPinSaveBusy}
                                onClick={() =>
                                  handleRemoveDraftPinPhoto(photo.id)
                                }
                                aria-label="Fotoğrafı kaldır"
                                className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#18352e]/85 text-white hover:bg-[#9f3124]"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {draftPinPhotoError ? (
                        <output className="block text-[10px] font-semibold text-[#9a3522]">
                          {draftPinPhotoError}
                        </output>
                      ) : null}
                    </div>

                    {onCreatePinKanbanIssue ||
                    (onCreatePinRoomPunch && draftPinRoomCode.trim()) ? (
                      <div className="space-y-1.5 rounded-lg border border-[#e3d7be] bg-[#fffaf0] px-2.5 py-2">
                        {onCreatePinKanbanIssue ? (
                          <div className="flex items-center gap-2">
                            <input
                              id="drawing-pin-create-kanban"
                              type="checkbox"
                              disabled={draftPinSaveBusy}
                              checked={createPinKanban}
                              onChange={(e) =>
                                setCreatePinKanban(e.target.checked)
                              }
                              className="h-3.5 w-3.5 rounded border-[#b8cdc3] text-[#236b58]"
                            />
                            <label
                              htmlFor="drawing-pin-create-kanban"
                              className="text-[11px] font-semibold text-[#2d4840]"
                            >
                              Şantiye Kanban&apos;da Kart Aç
                            </label>
                          </div>
                        ) : null}

                        {onCreatePinRoomPunch && draftPinRoomCode.trim() ? (
                          <div className="flex items-center gap-2">
                            <input
                              id="drawing-pin-create-punch"
                              type="checkbox"
                              disabled={draftPinSaveBusy}
                              checked={createPinPunch}
                              onChange={(e) =>
                                setCreatePinPunch(e.target.checked)
                              }
                              className="h-3.5 w-3.5 rounded border-[#b8cdc3] text-[#236b58]"
                            />
                            <label
                              htmlFor="drawing-pin-create-punch"
                              className="text-[11px] font-semibold text-[#2d4840]"
                            >
                              Seçili Mahale Fotoğraflı Punch Ekle (
                              {draftPinRoomCode.trim()})
                            </label>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={draftPinSaveBusy}
                        onClick={() => setDraftPinCoords(null)}
                      >
                        Vazgeç
                      </Button>
                      <Button
                        type="submit"
                        size="xs"
                        disabled={
                          draftPinPhotoBusy ||
                          draftPinSaveBusy ||
                          !draftPinTitle.trim()
                        }
                        className="bg-[#236b58] text-white hover:bg-[#1d594a]"
                      >
                        {draftPinSaveBusy ? 'Kaydediliyor…' : 'İğneyi Kaydet'}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </div>

              {/* Stage Footer: Legend + Quick Room Hotspots & Field Pins Strip */}
              <div className="border-t border-[#e5ede9] bg-[#fbfdfb] px-3 py-2.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#566e67]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1f6f52]" />
                      Teslim Edildi
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#b57316]" />
                      Devam Ediyor
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#c04930]" />
                      Eksikli
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#36564d]" />
                      Planlandı
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#d9532f]" />
                      Açık İğne
                    </span>
                  </div>
                  <span className="font-mono">
                    {rawWidth}×{rawHeight} px · {activeSheet.fileSizeKb} KB ·{' '}
                    {activeSheet.sourcePdfName}
                  </span>
                </div>

                {activeSheet.roomHotspots.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[10px] font-bold text-[#4a665d]">
                      Paftadaki Mahaller:
                    </span>
                    {activeSheet.roomHotspots.slice(0, 18).map((hotspot) => {
                      const roomKey = hotspot.roomCode.trim().toUpperCase();
                      const matchedRoom = resolveHotspotRoom(hotspot.roomCode);
                      const progress = matchedRoom
                        ? roomProgressMap.get(
                            matchedRoom.code.trim().toUpperCase(),
                          )
                        : undefined;
                      const status = progress?.status ?? null;
                      return (
                        <button
                          key={`chip-${roomKey}`}
                          type="button"
                          onClick={() => {
                            setSelectedHotspotCode(roomKey);
                            setSelectedPinId(null);
                            setShowOverlays(true);
                          }}
                          className={cn(
                            'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors',
                            status === 'Teslim Edildi'
                              ? 'border-[#b9decb] bg-[#ebf8f1] text-[#1f5c4a]'
                              : status === 'Eksikli'
                                ? 'border-[#f0c9bd] bg-[#fff0eb] text-[#a4543d]'
                                : status === 'Devam Ediyor'
                                  ? 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]'
                                  : 'border-[#d6e1dc] bg-white text-[#355249]',
                          )}
                        >
                          {hotspot.roomCode}
                        </button>
                      );
                    })}
                    {activeSheet.roomHotspots.length > 18 ? (
                      <span className="text-[10px] font-semibold text-[#647b74]">
                        +{activeSheet.roomHotspots.length - 18} mahal daha
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-3 p-6 text-center">
              <FileText className="h-8 w-8 text-[#6f867e]" />
              <div>
                <p className="text-sm font-bold text-[#18352e]">
                  Henüz görüntülenen pafta yok
                </p>
                <p className="mt-1 text-xs text-[#607770]">
                  PDF veya görsel pafta yükleyerek etkileşimli proje
                  görüntüleyiciyi başlatabilirsiniz.
                </p>
              </div>
              {!readOnly ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleOpenUploadModal}
                    className="bg-[#236b58] text-white hover:bg-[#1d594a]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Yeni Proje / PDF Yükle
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={manifestImportBusy}
                    onClick={() => manifestFileInputRef.current?.click()}
                    className="border-[#d6e1dc] bg-white text-xs font-semibold text-[#355249] hover:bg-[#f2f8f5]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#236b58]" />
                    Paket İçe Aktar (JSON)
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>

      {/* Upload / Revision Modal */}
      {uploadModalOpen ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
          <button
            type="button"
            disabled={uploadBusy}
            onClick={() => setUploadModalOpen(false)}
            aria-label="Pafta yükleme penceresini kapat"
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <dialog
            open
            aria-label="Yeni Proje / PDF Yükle"
            className="relative z-10 m-0 flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e5ede9] bg-[#fafcfb] px-4 py-3 sm:px-5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9a6b2b]">
                  OTOMATİK MOBİL WEBP DÖNÜŞÜMÜ
                </p>
                <h3 className="text-sm font-bold text-[#18352e]">
                  Yeni Proje / PDF Paftası Yükle
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={uploadBusy}
                onClick={() => setUploadModalOpen(false)}
                aria-label="Yükleme penceresini kapat"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form
              onSubmit={(e) => void handleSubmitUpload(e)}
              className="space-y-3.5 overflow-y-auto p-4 sm:p-5"
            >
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadBusy) setIsDragOverUpload(true);
                }}
                onDragLeave={() => setIsDragOverUpload(false)}
                onDrop={handleUploadDrop}
                className={cn(
                  'rounded-xl border border-dashed p-3 transition-colors',
                  isDragOverUpload
                    ? 'border-[#236b58] bg-[#e9f7f0]'
                    : 'border-[#c5d7cf] bg-[#f8fbf9]',
                )}
              >
                <label
                  htmlFor="drawing-upload-file"
                  className="mb-1.5 block text-xs font-bold text-[#203230]"
                >
                  PDF veya Görsel Pafta (.pdf, .png, .jpg, .webp — Tekli veya
                  Toplu Sürükle-Bırak) *
                </label>
                <input
                  id="drawing-upload-file"
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                  disabled={uploadBusy}
                  onChange={handleSelectUploadFiles}
                  className="block w-full rounded-xl border border-[#d4e1db] bg-white px-3 py-2 text-xs text-[#1d302e] file:mr-3 file:rounded-lg file:border-0 file:bg-[#236b58] file:px-3 file:py-1 file:text-xs file:font-bold file:text-white hover:file:bg-[#1d594a]"
                />
                {uploadFiles.length === 1 && uploadFiles[0] ? (
                  <p className="mt-1.5 text-[11px] text-[#556d65]">
                    Seçilen: <strong>{uploadFiles[0].name}</strong> (
                    {Math.max(1, Math.round(uploadFiles[0].size / 1024))} KB) —
                    her sayfa 3200px WebP + 560px küçük resme dönüştürülür ve
                    vektörel PDF mahal etiketleri otomatik okunur.
                  </p>
                ) : uploadFiles.length > 1 ? (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#18352e]">
                        Toplu Pafta Kuyruğu ({uploadFiles.length} dosya)
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="border-[#b9dbc9] bg-[#ecf8f2] text-[9px] font-bold text-[#1f5c4a]"
                        >
                          {REVIT_PRESS_SOURCE_TAG}
                        </Badge>
                        <button
                          type="button"
                          disabled={uploadBusy}
                          onClick={() => setUploadFiles([])}
                          className="text-[10px] font-semibold text-[#9a3522] hover:underline"
                        >
                          Listeyi Temizle
                        </button>
                      </div>
                    </div>
                    <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                      {uploadFiles.map((file, idx) => (
                        <div
                          key={`${file.name}-${file.size}-${file.lastModified}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#dce7e2] bg-white px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#18352e]">
                              {file.name}
                            </p>
                            <p className="text-[9px] text-[#5c746c]">
                              {Math.max(1, Math.round(file.size / 1024))} KB ·{' '}
                              {inferDrawingFloorFromText(file.name)} ·{' '}
                              {inferDrawingDisciplineFromText(file.name)}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={uploadBusy}
                            onClick={() => handleRemoveUploadFile(idx)}
                            aria-label={`${file.name} dosyasını listeden çıkar`}
                            className="rounded p-1 text-[#607770] hover:bg-[#eef4f1] hover:text-[#9a3522]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-[#5e746d]">
                    Revit Press ile dışa aktarılan tekli veya çoklu PDF
                    paftalarını buraya sürükleyip bırakabilirsiniz.
                  </p>
                )}
              </div>

              {uploadFiles.length <= 1 ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="drawing-upload-code"
                        className="mb-1 block text-xs font-bold text-[#203230]"
                      >
                        Pafta Kodu *
                      </label>
                      <input
                        id="drawing-upload-code"
                        type="text"
                        required
                        disabled={uploadBusy}
                        value={uploadCode}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUploadCode(val);
                          setUploadCodeManuallyEdited(true);
                          if (!uploadRevisionManuallyEdited) {
                            setUploadRevision(suggestNextRevision(sheets, val));
                          }
                        }}
                        placeholder="Örn. MIM-101-02 (PDF antetinden otomatik okunur)"
                        className="h-9 w-full rounded-xl border border-[#d4e1db] px-3 font-mono text-xs text-[#1d302e]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="drawing-upload-revision"
                        className="mb-1 block text-xs font-bold text-[#203230]"
                      >
                        Revizyon No *
                      </label>
                      <input
                        id="drawing-upload-revision"
                        type="text"
                        required
                        disabled={uploadBusy}
                        value={uploadRevision}
                        onChange={(e) => {
                          setUploadRevision(e.target.value);
                          setUploadRevisionManuallyEdited(true);
                        }}
                        placeholder="Rev.01"
                        className="h-9 w-full rounded-xl border border-[#d4e1db] px-3 text-xs text-[#1d302e]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="drawing-upload-title"
                      className="mb-1 block text-xs font-bold text-[#203230]"
                    >
                      Pafta Başlığı *
                    </label>
                    <input
                      id="drawing-upload-title"
                      type="text"
                      required
                      disabled={uploadBusy}
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="Örn. Zemin Kat (00 FFL) Mimari Plan"
                      className="h-9 w-full rounded-xl border border-[#d4e1db] px-3 text-xs text-[#1d302e]"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="drawing-upload-floor"
                        className="mb-1 block text-xs font-bold text-[#203230]"
                      >
                        Kat / Bölüm
                      </label>
                      <select
                        id="drawing-upload-floor"
                        disabled={uploadBusy}
                        value={uploadFloor}
                        onChange={(e) =>
                          setUploadFloor(e.target.value as DrawingFloor)
                        }
                        className="h-9 w-full rounded-xl border border-[#d4e1db] bg-white px-3 text-xs text-[#1d302e]"
                      >
                        {DRAWING_FLOORS.map((floor) => (
                          <option key={floor} value={floor}>
                            {DRAWING_FLOOR_LABELS[floor]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="drawing-upload-discipline"
                        className="mb-1 block text-xs font-bold text-[#203230]"
                      >
                        Disiplin
                      </label>
                      <select
                        id="drawing-upload-discipline"
                        disabled={uploadBusy}
                        value={uploadDiscipline}
                        onChange={(e) =>
                          setUploadDiscipline(
                            e.target.value as DrawingDiscipline,
                          )
                        }
                        className="h-9 w-full rounded-xl border border-[#d4e1db] bg-white px-3 text-xs text-[#1d302e]"
                      >
                        {DRAWING_DISCIPLINES.map((discipline) => (
                          <option key={discipline} value={discipline}>
                            {discipline}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5 rounded-xl border border-[#dce7e2] bg-[#f9fcfa] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-[#18352e]">
                      Toplu Yükleme Ayarları ({uploadFiles.length} dosya)
                    </p>
                    <span className="text-[10px] font-semibold text-[#556d65]">
                      Pafta kodları, katlar ve mahal etiketleri PDF metninden
                      otomatik okunur
                    </span>
                  </div>
                  <div>
                    <label
                      htmlFor="drawing-upload-revision"
                      className="mb-1 block text-xs font-bold text-[#203230]"
                    >
                      Set Revizyon Etiketi *
                    </label>
                    <input
                      id="drawing-upload-revision"
                      type="text"
                      required
                      disabled={uploadBusy}
                      value={uploadRevision}
                      onChange={(e) => {
                        setUploadRevision(e.target.value);
                        setUploadRevisionManuallyEdited(true);
                      }}
                      placeholder="Örn. Rev.02 / Güncel Revit"
                      className="h-9 w-full rounded-xl border border-[#d4e1db] bg-white px-3 text-xs text-[#1d302e]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="drawing-upload-note"
                  className="mb-1 block text-xs font-bold text-[#203230]"
                >
                  Revizyon Notu (Opsiyonel)
                </label>
                <input
                  id="drawing-upload-note"
                  type="text"
                  disabled={uploadBusy}
                  value={uploadNote}
                  onChange={(e) => setUploadNote(e.target.value)}
                  placeholder="Örn. DKP davlumbaz ve yağ tutucu hat güncellemesi"
                  className="h-9 w-full rounded-xl border border-[#d4e1db] px-3 text-xs text-[#1d302e]"
                />
              </div>

              {legacyActiveCount > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#edd39f] bg-[#fff8e8] px-3 py-2">
                  <input
                    id="drawing-upload-hide-legacy"
                    type="checkbox"
                    disabled={uploadBusy}
                    checked={hideLegacyAfterUpload}
                    onChange={(e) => setHideLegacyAfterUpload(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#b8cdc3] text-[#9a6b2b]"
                  />
                  <label
                    htmlFor="drawing-upload-hide-legacy"
                    className="text-xs font-semibold text-[#7c4e12]"
                  >
                    Yükleme sonrası eski Drive arşiv paftalarını arşive gizle
                    (Veri silinmez · {legacyActiveCount} pafta)
                  </label>
                </div>
              ) : null}

              {onUploadSourcePdfToDrive ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#dce7e2] bg-[#f7fbf9] px-3 py-2">
                  <input
                    id="drawing-upload-drive-backup"
                    type="checkbox"
                    disabled={uploadBusy}
                    checked={backupToDrive}
                    onChange={(e) => setBackupToDrive(e.target.checked)}
                    className="h-4 w-4 rounded border-[#b8cdc3] text-[#236b58]"
                  />
                  <label
                    htmlFor="drawing-upload-drive-backup"
                    className="text-xs font-semibold text-[#2d4840]"
                  >
                    Kaynak PDF/görseli Google Drive proje klasörüne de yedekle
                  </label>
                </div>
              ) : null}

              {/* Toggleable Revit Press & Local Revit MCP Guide */}
              <div className="rounded-xl border border-[#d8e4df] bg-[#f8fbf9]">
                <button
                  type="button"
                  aria-expanded={showRevitGuide}
                  onClick={() => setShowRevitGuide((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-bold text-[#18352e] hover:bg-[#eff6f2]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#236b58]" />
                    Revit Press &amp; Yerel Revit MCP Aktarım Rehberi
                  </span>
                  {showRevitGuide ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[#5b736b]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#5b736b]" />
                  )}
                </button>

                {showRevitGuide ? (
                  <div className="space-y-2.5 border-t border-[#e1ece7] px-3 py-2.5 text-[11px] leading-relaxed text-[#355249]">
                    <ol className="list-decimal space-y-1 pl-4">
                      <li>
                        Revit içinde <strong>Revit Press</strong> /{' '}
                        <strong>ProSheets</strong> / <code>File → Print</code>{' '}
                        ile güncel ViewSheet setini{' '}
                        <strong>Vector Processing (300 DPI)</strong> olarak dışa
                        aktarın.
                      </li>
                      <li>
                        Vektörel PDF çıktısı sayesinde <code>PRJ/101/001</code>{' '}
                        veya <code>M-101</code> mahal etiketleri ve antet
                        kodları yükleme sırasında otomatik hotspot olarak
                        çıkarılır.
                      </li>
                      <li>
                        Birden fazla PDF dosyasını yukarıdaki alana topluca
                        sürükleyin; eski Drive seti veri kaybı olmadan arşive
                        alınır.
                      </li>
                    </ol>

                    <div className="space-y-1.5 rounded-lg border border-[#d4e1db] bg-white p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9a6b2b]">
                          Antigravity Desktop (Yerel Revit MCP) Promptu
                        </span>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void handleCopyRevitMcpPrompt()}
                          className="h-6 px-2 text-[10px] font-bold"
                        >
                          <Copy className="h-3 w-3" />
                          {guideCopied ? 'Kopyalandı' : 'Promptu Kopyala'}
                        </Button>
                      </div>
                      <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md bg-[#f4f8f6] p-2 font-mono text-[10px] text-[#1d302e]">
                        {REVIT_MCP_GUIDE_PROMPT}
                      </pre>
                    </div>
                  </div>
                ) : null}
              </div>

              <p className="rounded-xl border border-[#dbe8e0] bg-[#edf6f0] px-3 py-2 text-[11px] text-[#35594c]">
                Güvenli Revizyon Birleştirme: Mevcut paftalar, önceki
                revizyonlar, mahal etiketleri ve saha iğneleri asla silinmez;
                aynı kodlu paftaya yeni revizyon eklenir.
              </p>

              {uploadBusy ? (
                <output className="block space-y-1.5 rounded-xl border border-[#c6e1d3] bg-[#effaf4] px-3 py-2.5 text-xs font-semibold text-[#1f5c4a]">
                  <div className="flex items-center justify-between gap-2">
                    <span>{uploadProgressText}</span>
                    <span>%{uploadProgressPercent}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#d3ece0]">
                    <div
                      className="h-full rounded-full bg-[#236b58] transition-all"
                      style={{ width: `${uploadProgressPercent}%` }}
                    />
                  </div>
                </output>
              ) : null}

              {uploadError ? (
                <output className="flex items-start gap-2 rounded-xl border border-[#f1c4b8] bg-[#fff3f0] px-3 py-2 text-xs font-semibold text-[#9a3522]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{uploadError}</span>
                </output>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[#e8efec] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploadBusy}
                  onClick={() => setUploadModalOpen(false)}
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={uploadBusy || uploadFiles.length === 0}
                  className="bg-[#236b58] text-white hover:bg-[#1d594a]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadBusy
                    ? 'İşleniyor…'
                    : uploadFiles.length > 1
                      ? `${uploadFiles.length} Dosyayı Dönüştür ve Ekle`
                      : 'Dönüştür ve Paftaya Ekle'}
                </Button>
              </div>
            </form>
          </dialog>
        </div>
      ) : null}

      <DrawingPhotoLightbox
        photo={previewPhoto}
        onClose={() => setPreviewPhoto(null)}
      />

      {qrModalRooms.length > 0 ? (
        <RoomQrModal
          key={`${qrModalRooms.length}-${qrModalRooms[0]?.code ?? ''}`}
          rooms={qrModalRooms}
          title={qrModalTitle}
          onClose={() => setQrModalRooms([])}
        />
      ) : null}
    </div>
  );
}
