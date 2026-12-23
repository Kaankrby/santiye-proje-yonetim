'use client';

import {
  useEffect,
  useState,
  type ChangeEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  CloudUpload,
  Columns3,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  GripVertical,
  List,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';

import { AssigneeSelect } from '@/components/assignee-select';
import { ConfirmationForm } from '@/components/confirmation-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SectionTitle, StatusPill } from '@/components/workspace-primitives';
import type { AssigneeOption } from '@/lib/assignees';
import { DRIVE_KANBAN_ROOT_FOLDER_URL } from '@/lib/drive-folders';
import {
  isDriveBridgeConfigured,
  uploadDataUrlToDrive,
} from '@/lib/drive-upload';
import { formatDate } from '@/lib/format';
import { compressImageFileToDataUrl } from '@/lib/photo-utils';
import {
  ISSUE_DISCIPLINES,
  ISSUE_DISCIPLINE_META,
  ISSUE_FLOORS,
  ISSUE_PRIORITIES,
  KANBAN_STAGES,
  appendIssueNote,
  buildDriveImagePreviewUrls,
  enrichIssue,
  extractDriveFileIdFromUrl,
  extractIssueDrivePhotos,
  getLatestIssueNoteSnippet,
  kanbanStageLabel,
  parseIssueNoteEntries,
  serializeIssueSource,
  transitionIssueStage,
  type EnrichedIssue,
  type IssueDiscipline,
  type IssueDrivePhotoRef,
  type IssueFloor,
  type IssuePriority,
  type KanbanStageId,
} from '@/lib/field-issues';
import type { ConfirmationImport } from '@/lib/plan-import';
import type { ProjectDrawingSheet } from '@/lib/project-drawings';
import {
  findLinkedPunchForConfirmation,
  findUnsyncedOpenRoomPunches,
  parsePunchLinkFromConfirmation,
} from '@/lib/punch-kanban-sync';
import type { FieldPhotoAttachment, RoomHandover } from '@/lib/room-handover';
import type { LiveConfirmationPatch } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

type KanbanPhotoItem = {
  key: string;
  fileId: string | null;
  driveUrl: string | null;
  localDataUrl?: string;
  caption?: string;
};

type BoardViewMode = 'columns' | 'swimlanes' | 'list';
type QuickStatusFilter = 'all' | 'open' | 'critical' | 'done';
type ActiveStageId = Exclude<KanbanStageId, 'excluded'>;

const STAGE_ORDER: ActiveStageId[] = ['todo', 'in_progress', 'review', 'done'];

const STAGE_VISUALS: Record<
  ActiveStageId,
  {
    accentBar: string;
    dot: string;
    columnBg: string;
    columnBorder: string;
    headerText: string;
    pillBg: string;
    pillText: string;
    icon: typeof Circle;
  }
> = {
  todo: {
    accentBar: 'bg-[#647a73]',
    dot: '#647a73',
    columnBg: 'bg-[#f6f8f7]',
    columnBorder: 'border-[#dfe7e3]',
    headerText: 'text-[#283c38]',
    pillBg: 'bg-[#e9efec]',
    pillText: 'text-[#39524b]',
    icon: Circle,
  },
  in_progress: {
    accentBar: 'bg-[#236b58]',
    dot: '#236b58',
    columnBg: 'bg-[#f3f9f6]',
    columnBorder: 'border-[#cfe2d8]',
    headerText: 'text-[#1c4f41]',
    pillBg: 'bg-[#dff1e8]',
    pillText: 'text-[#1f5c4a]',
    icon: Clock3,
  },
  review: {
    accentBar: 'bg-[#c98a2c]',
    dot: '#c98a2c',
    columnBg: 'bg-[#fdfaf2]',
    columnBorder: 'border-[#ecdec0]',
    headerText: 'text-[#774f13]',
    pillBg: 'bg-[#faeccd]',
    pillText: 'text-[#875912]',
    icon: AlertCircle,
  },
  done: {
    accentBar: 'bg-[#2f7d4b]',
    dot: '#2f7d4b',
    columnBg: 'bg-[#f4faf6]',
    columnBorder: 'border-[#cde2d4]',
    headerText: 'text-[#205936]',
    pillBg: 'bg-[#dff2e5]',
    pillText: 'text-[#23633c]',
    icon: CheckCircle2,
  },
};

function priorityAccentColor(priority: IssuePriority): string {
  if (priority === 'Kritik') return '#c54934';
  if (priority === 'Yüksek') return '#c98a2c';
  if (priority === 'Normal') return '#2e7b63';
  return '#8da099';
}

function priorityPillClass(priority: IssuePriority): string {
  if (priority === 'Kritik') {
    return 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]';
  }
  if (priority === 'Yüksek') {
    return 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]';
  }
  if (priority === 'Normal') {
    return 'border-[#cfe2d8] bg-[#f2f9f5] text-[#266350]';
  }
  return 'border-[#d6e0dd] bg-[#f3f6f5] text-[#4e635d]';
}

function registerAttachmentByFileId(
  map: Map<string, FieldPhotoAttachment>,
  photo: FieldPhotoAttachment | undefined,
): void {
  if (!photo) return;
  const key =
    photo.driveFileId?.trim() ||
    extractDriveFileIdFromUrl(photo.driveUrl ?? '') ||
    '';
  if (!key) return;
  const existing = map.get(key);
  if (!existing || (!existing.dataUrl && photo.dataUrl)) {
    map.set(key, photo);
  }
}

function buildKanbanPhotoIndexes(
  rooms: readonly RoomHandover[],
  drawingSheets: readonly ProjectDrawingSheet[],
): {
  photoByFileId: Map<string, FieldPhotoAttachment>;
  linkedPinPhotosByCode: Map<string, FieldPhotoAttachment[]>;
} {
  const photoByFileId = new Map<string, FieldPhotoAttachment>();
  const linkedPinPhotosByCode = new Map<string, FieldPhotoAttachment[]>();

  for (const room of rooms) {
    for (const punch of room.punchList) {
      for (const photo of punch.photos ?? []) {
        registerAttachmentByFileId(photoByFileId, photo);
      }
    }
    for (const check of room.checklist) {
      for (const photo of check.photos ?? []) {
        registerAttachmentByFileId(photoByFileId, photo);
      }
    }
    for (const handover of room.handovers) {
      for (const entry of handover.disciplineApprovals ?? []) {
        for (const photo of entry.photos ?? []) {
          registerAttachmentByFileId(photoByFileId, photo);
        }
      }
      for (const note of handover.approvalNotes ?? []) {
        for (const photo of note.photos ?? []) {
          registerAttachmentByFileId(photoByFileId, photo);
        }
      }
    }
  }

  for (const sheet of drawingSheets) {
    for (const pin of sheet.pins ?? []) {
      const photos = pin.photos ?? [];
      if (!photos.length) continue;
      for (const photo of photos) {
        registerAttachmentByFileId(photoByFileId, photo);
      }
      const linkedCode = pin.linkedKanbanCode?.trim().toUpperCase();
      if (linkedCode) {
        const list = linkedPinPhotosByCode.get(linkedCode);
        if (list) {
          list.push(...photos);
        } else {
          linkedPinPhotosByCode.set(linkedCode, [...photos]);
        }
      }
    }
  }

  return { photoByFileId, linkedPinPhotosByCode };
}

function enrichDrivePhotoRef(
  ref: IssueDrivePhotoRef,
  photoByFileId: Map<string, FieldPhotoAttachment>,
  uploadedPhotoThumbs: Record<string, string>,
): KanbanPhotoItem {
  const matched = photoByFileId.get(ref.fileId);
  return {
    key: ref.fileId,
    fileId: ref.fileId,
    driveUrl: ref.driveUrl,
    localDataUrl:
      uploadedPhotoThumbs[ref.fileId] ||
      ref.localDataUrl ||
      matched?.dataUrl ||
      undefined,
    caption: ref.caption || matched?.caption || undefined,
  };
}

function resolveAllIssuePhotos(
  entry: EnrichedIssue,
  rooms: readonly RoomHandover[],
  photoByFileId: Map<string, FieldPhotoAttachment>,
  linkedPinPhotosByCode: Map<string, FieldPhotoAttachment[]>,
  uploadedPhotoThumbs: Record<string, string>,
): {
  notePhotos: KanbanPhotoItem[];
  extraLinkedPhotos: KanbanPhotoItem[];
  allPhotos: KanbanPhotoItem[];
} {
  const notePhotos = extractIssueDrivePhotos(entry.item).map((ref) =>
    enrichDrivePhotoRef(ref, photoByFileId, uploadedPhotoThumbs),
  );
  const seenFileIds = new Set<string>(
    notePhotos.map((p) => p.fileId).filter((id): id is string => Boolean(id)),
  );
  const seenAttachmentIds = new Set<string>();

  const linkedAttachments: FieldPhotoAttachment[] = [
    ...(linkedPinPhotosByCode.get(entry.item.code.trim().toUpperCase()) ?? []),
    ...(findLinkedPunchForConfirmation(entry.item, rooms)?.punch.photos ?? []),
  ];

  const extraLinkedPhotos: KanbanPhotoItem[] = [];
  for (const photo of linkedAttachments) {
    const fileId =
      photo.driveFileId?.trim() ||
      extractDriveFileIdFromUrl(photo.driveUrl ?? '') ||
      null;
    if (fileId && seenFileIds.has(fileId)) continue;
    if (photo.id && seenAttachmentIds.has(photo.id)) continue;
    if (fileId) seenFileIds.add(fileId);
    if (photo.id) seenAttachmentIds.add(photo.id);
    extraLinkedPhotos.push({
      key: fileId || photo.id,
      fileId,
      driveUrl: photo.driveUrl?.trim() || null,
      localDataUrl:
        (fileId ? uploadedPhotoThumbs[fileId] : '') ||
        photo.dataUrl ||
        undefined,
      caption: photo.caption || undefined,
    });
  }

  return {
    notePhotos,
    extraLinkedPhotos,
    allPhotos: [...notePhotos, ...extraLinkedPhotos],
  };
}

function DrivePhotoImg({
  candidates,
  alt,
  className,
  fallback,
}: {
  candidates: readonly string[];
  alt: string;
  className: string;
  fallback: ReactNode;
}) {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const currentSrc = candidates[candidateIdx];
  if (!currentSrc) {
    return <>{fallback}</>;
  }
  return (
    /* oxlint-disable-next-line next/no-img-element */
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setCandidateIdx((prev) => prev + 1)}
      className={className}
    />
  );
}

type DrivePhotoTileVariant =
  | 'card-single'
  | 'card-grid'
  | 'list-thumb'
  | 'drawer-single'
  | 'drawer-grid';

function DrivePhotoTile({
  photo,
  variant,
  thumbWidth,
  extraCount = 0,
}: {
  photo: KanbanPhotoItem;
  variant: DrivePhotoTileVariant;
  thumbWidth: number;
  extraCount?: number;
}) {
  const candidates: string[] = [];
  if (photo.localDataUrl) candidates.push(photo.localDataUrl);
  if (photo.fileId) {
    candidates.push(...buildDriveImagePreviewUrls(photo.fileId, thumbWidth));
  }
  const candidatesKey = candidates.join('|');
  const label = photo.caption?.trim() || 'Saha fotoğrafı';
  const ariaLabel = photo.driveUrl
    ? `${label} — Google Drive’da aç`
    : `${label} (yerel kopya)`;

  const isCompactFallback = variant === 'list-thumb' || variant === 'card-grid';
  const fallbackNode = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#edf5f1] px-2 text-center text-[#1f5c4a]">
      <Camera className={isCompactFallback ? 'h-4 w-4' : 'h-5 w-5'} />
      {!isCompactFallback ? (
        <span className="text-[10px] font-bold">
          {photo.driveUrl ? 'Drive’da Aç' : 'Fotoğraf'}
        </span>
      ) : null}
    </div>
  );

  if (variant === 'drawer-single') {
    const inner = (
      <>
        <div className="relative h-52 w-full overflow-hidden bg-[#e9f2ed]">
          <DrivePhotoImg
            key={candidatesKey}
            candidates={candidates}
            alt={label}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            fallback={fallbackNode}
          />
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[#d9e8e0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1f5c4a]">
          <span className="truncate">{photo.caption || 'Saha Fotoğrafı'}</span>
          {photo.driveUrl ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <ExternalLink className="h-3 w-3 shrink-0" />
              Drive’da Aç
            </span>
          ) : (
            <span className="shrink-0 text-[10px] font-semibold text-[#5c726b]">
              Yerel
            </span>
          )}
        </div>
      </>
    );
    const tileClass =
      'group relative block overflow-hidden rounded-xl border border-[#cde0d6] bg-[#f2f7f4] transition hover:border-[#236b58]';
    return photo.driveUrl ? (
      <a
        href={photo.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={tileClass}
      >
        {inner}
      </a>
    ) : (
      <div className={tileClass}>{inner}</div>
    );
  }

  if (variant === 'drawer-grid') {
    const inner = (
      <>
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e9f2ed]">
          <DrivePhotoImg
            key={candidatesKey}
            candidates={candidates}
            alt={label}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            fallback={fallbackNode}
          />
        </div>
        <div className="flex items-center justify-between gap-1.5 border-t border-[#d9e8e0] bg-white px-2 py-1 text-[10px] font-bold text-[#1f5c4a]">
          <span className="truncate">
            {photo.driveUrl ? 'Drive’da Aç' : 'Yerel Kopya'}
          </span>
          {photo.driveUrl ? (
            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
          ) : null}
        </div>
      </>
    );
    const tileClass =
      'group relative block overflow-hidden rounded-xl border border-[#cde0d6] bg-[#f2f7f4] transition hover:border-[#236b58]';
    return photo.driveUrl ? (
      <a
        href={photo.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={tileClass}
      >
        {inner}
      </a>
    ) : (
      <div className={tileClass}>{inner}</div>
    );
  }

  if (variant === 'list-thumb') {
    const inner = (
      <>
        <DrivePhotoImg
          key={candidatesKey}
          candidates={candidates}
          alt={label}
          className="h-full w-full object-cover"
          fallback={fallbackNode}
        />
        {extraCount > 0 ? (
          <span className="absolute inset-0 flex items-center justify-center bg-[#10231e]/60 text-[10px] font-extrabold text-white">
            +{extraCount}
          </span>
        ) : null}
      </>
    );
    const tileClass =
      'relative block h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#d6e4dd] bg-[#f2f7f4] transition hover:border-[#236b58]';
    return photo.driveUrl ? (
      <a
        href={photo.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={tileClass}
      >
        {inner}
      </a>
    ) : (
      <div className={tileClass}>{inner}</div>
    );
  }

  if (variant === 'card-grid') {
    const inner = (
      <>
        <DrivePhotoImg
          key={candidatesKey}
          candidates={candidates}
          alt={label}
          className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.03]"
          fallback={fallbackNode}
        />
        {extraCount > 0 ? (
          <span className="absolute inset-0 flex items-center justify-center bg-[#10231e]/60 text-xs font-extrabold text-white">
            +{extraCount}
          </span>
        ) : photo.driveUrl ? (
          <span className="absolute bottom-1 right-1 inline-flex h-4 w-4 items-center justify-center rounded bg-[#10231e]/75 text-white">
            <ExternalLink className="h-2.5 w-2.5" />
          </span>
        ) : (
          <span className="absolute bottom-1 right-1 rounded bg-[#10231e]/70 px-1 py-0.5 text-[8px] font-bold text-white">
            Yerel
          </span>
        )}
      </>
    );
    const tileClass =
      'relative block h-20 w-full overflow-hidden rounded-lg border border-[#d6e4dd] bg-[#f2f7f4] transition hover:border-[#236b58]';
    return photo.driveUrl ? (
      <a
        href={photo.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        title={ariaLabel}
        className={tileClass}
      >
        {inner}
      </a>
    ) : (
      <div className={tileClass}>{inner}</div>
    );
  }

  // card-single
  const inner = (
    <>
      <DrivePhotoImg
        key={candidatesKey}
        candidates={candidates}
        alt={label}
        className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
        fallback={fallbackNode}
      />
      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-[#10231e]/75 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-[1px]">
        {photo.driveUrl ? (
          <>
            <ExternalLink className="h-2.5 w-2.5" /> Drive
          </>
        ) : (
          'Yerel'
        )}
      </span>
    </>
  );
  const tileClass =
    'relative block h-28 w-full overflow-hidden rounded-lg border border-[#d6e4dd] bg-[#f2f7f4] transition hover:border-[#236b58]';
  return photo.driveUrl ? (
    <a
      href={photo.driveUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      title={ariaLabel}
      className={tileClass}
    >
      {inner}
    </a>
  ) : (
    <div className={tileClass}>{inner}</div>
  );
}

export function CoordinationBoard({
  confirmations,
  catalogIssues = [],
  rooms = [],
  drawingSheets = [],
  assigneeOptions = [],
  projectName,
  projectCode,
  actorLabel,
  isLive,
  canSave,
  initialSelectedCode = '',
  onInitialSelectedHandled,
  onAddConfirmation,
  onUpdateConfirmation,
  onSeedCatalogIssues,
  onBulkSyncRoomPunches,
  onOpenRoom,
  onArchiveKanbanToDrive,
}: {
  confirmations: ConfirmationImport[];
  catalogIssues?: readonly ConfirmationImport[];
  rooms?: RoomHandover[];
  drawingSheets?: ProjectDrawingSheet[];
  assigneeOptions?: readonly AssigneeOption[];
  projectName: string;
  projectCode: string;
  actorLabel: string;
  isLive: boolean;
  canSave: boolean;
  initialSelectedCode?: string;
  onInitialSelectedHandled?: () => void;
  onAddConfirmation: (
    confirmation: ConfirmationImport,
    options?: {
      linkedRoomCode?: string;
      linkedPunchId?: string;
      syncToRoomPunch?: boolean;
    },
  ) => Promise<void>;
  onUpdateConfirmation: (
    code: string,
    patch: LiveConfirmationPatch,
  ) => Promise<void> | void;
  onSeedCatalogIssues?: (
    items: ConfirmationImport[],
  ) => Promise<{ inserted: number; skipped: number }>;
  onBulkSyncRoomPunches?: () => Promise<{
    created: number;
    updatedRooms: number;
  }>;
  onOpenRoom?: (roomCode: string) => void;
  onArchiveKanbanToDrive?: () => Promise<void>;
}) {
  const [viewMode, setViewMode] = useState<BoardViewMode>('columns');
  const [mobileStageTab, setMobileStageTab] =
    useState<ActiveStageId>('in_progress');
  const [disciplineFilter, setDisciplineFilter] = useState<
    IssueDiscipline | 'all'
  >('all');
  const [floorFilter, setFloorFilter] = useState<IssueFloor | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<QuickStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [formDiscipline, setFormDiscipline] = useState<IssueDiscipline>(
    ISSUE_DISCIPLINES[0],
  );
  const [selectedCode, setSelectedCode] = useState<string>(initialSelectedCode);
  const [draggedCode, setDraggedCode] = useState<string>('');
  const [dragOverStage, setDragOverStage] = useState<ActiveStageId | null>(
    null,
  );
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedError, setSeedError] = useState('');
  const [punchSyncBusy, setPunchSyncBusy] = useState(false);
  const [punchSyncMessage, setPunchSyncMessage] = useState('');
  const [punchSyncError, setPunchSyncError] = useState('');
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveMessage, setArchiveMessage] = useState('');
  const [archiveError, setArchiveError] = useState('');
  const [listLimit, setListLimit] = useState(40);
  const [columnLimits, setColumnLimits] = useState<Record<string, number>>({});
  const [uploadedPhotoThumbs, setUploadedPhotoThumbs] = useState<
    Record<string, string>
  >({});

  function handleCachePhotoThumb(fileId: string, thumbDataUrl: string) {
    if (!fileId || !thumbDataUrl) return;
    setUploadedPhotoThumbs((prev) => ({ ...prev, [fileId]: thumbDataUrl }));
  }

  const { photoByFileId, linkedPinPhotosByCode } = buildKanbanPhotoIndexes(
    rooms,
    drawingSheets,
  );

  const readOnly = isLive && !canSave;
  const driveReady = isDriveBridgeConfigured();

  const enrichedAll = confirmations.map(enrichIssue);
  const unsyncedRoomPunches = findUnsyncedOpenRoomPunches(rooms, confirmations);

  const existingCodes = new Set(
    confirmations.map((item) => item.code.trim().toUpperCase()),
  );
  const missingCatalogItems = catalogIssues.filter(
    (item) => !existingCodes.has(item.code.trim().toUpperCase()),
  );

  // Stage & KPI counts
  const stageCounts: Record<ActiveStageId, number> = {
    todo: 0,
    in_progress: 0,
    review: 0,
    done: 0,
  };
  for (const entry of enrichedAll) {
    if (entry.stage !== 'excluded') {
      stageCounts[entry.stage] += 1;
    }
  }
  const closedCount = stageCounts.done;
  const openCount =
    stageCounts.todo + stageCounts.in_progress + stageCounts.review;
  const criticalOpenCount = enrichedAll.filter(
    (entry) =>
      entry.priority === 'Kritik' &&
      entry.stage !== 'done' &&
      entry.stage !== 'excluded',
  ).length;
  const totalCount = enrichedAll.length;
  const progressPercent = totalCount
    ? Math.round((closedCount / totalCount) * 100)
    : 0;

  // Discipline counts
  const disciplineStats = new Map<
    IssueDiscipline,
    { total: number; done: number; critical: number }
  >();
  for (const d of ISSUE_DISCIPLINES) {
    disciplineStats.set(d, { total: 0, done: 0, critical: 0 });
  }
  for (const entry of enrichedAll) {
    const cur = disciplineStats.get(entry.disciplineKey) ?? {
      total: 0,
      done: 0,
      critical: 0,
    };
    cur.total += 1;
    if (entry.stage === 'done') cur.done += 1;
    else if (entry.priority === 'Kritik' && entry.stage !== 'excluded') {
      cur.critical += 1;
    }
    disciplineStats.set(entry.disciplineKey, cur);
  }

  const priorityRank: Record<IssuePriority, number> = {
    Kritik: 0,
    Yüksek: 1,
    Normal: 2,
    Düşük: 3,
  };
  const stageRank: Record<KanbanStageId, number> = {
    in_progress: 0,
    todo: 1,
    review: 2,
    done: 3,
    excluded: 4,
  };

  const query = search.trim().toLocaleLowerCase('tr-TR');
  const filtered = enrichedAll
    .filter((entry) => {
      if (
        disciplineFilter !== 'all' &&
        entry.disciplineKey !== disciplineFilter
      ) {
        return false;
      }
      if (floorFilter !== 'all' && entry.floor !== floorFilter) {
        return false;
      }
      if (
        statusFilter === 'open' &&
        (entry.stage === 'done' || entry.stage === 'excluded')
      ) {
        return false;
      }
      if (
        statusFilter === 'critical' &&
        (entry.priority !== 'Kritik' ||
          entry.stage === 'done' ||
          entry.stage === 'excluded')
      ) {
        return false;
      }
      if (statusFilter === 'done' && entry.stage !== 'done') {
        return false;
      }
      if (!query) return true;
      const haystack = [
        entry.item.code,
        entry.item.subject,
        entry.item.discipline,
        entry.item.owner,
        entry.item.decision,
        entry.item.closingDocument,
        entry.floor,
        entry.origin,
      ]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return haystack.includes(query);
    })
    .sort((left, right) => {
      const stageDiff = stageRank[left.stage] - stageRank[right.stage];
      if (stageDiff !== 0) return stageDiff;
      const prioDiff =
        priorityRank[left.priority] - priorityRank[right.priority];
      if (prioDiff !== 0) return prioDiff;
      return left.item.code.localeCompare(right.item.code);
    });

  const filteredStageCounts: Record<ActiveStageId, number> = {
    todo: 0,
    in_progress: 0,
    review: 0,
    done: 0,
  };
  for (const entry of filtered) {
    if (entry.stage !== 'excluded') {
      filteredStageCounts[entry.stage] += 1;
    }
  }

  const activeMobileStage: ActiveStageId = mobileStageTab;

  const selectedEntry = selectedCode
    ? (enrichedAll.find((entry) => entry.item.code === selectedCode) ?? null)
    : null;
  const selectedIndexInFiltered = selectedEntry
    ? filtered.findIndex((entry) => entry.item.code === selectedEntry.item.code)
    : -1;

  const hasActiveFilters =
    disciplineFilter !== 'all' ||
    floorFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(query);

  function resetAllFilters() {
    setDisciplineFilter('all');
    setFloorFilter('all');
    setStatusFilter('all');
    setSearch('');
  }

  async function handleSeedIssues() {
    if (!onSeedCatalogIssues || !missingCatalogItems.length || seedBusy) return;
    setSeedBusy(true);
    setSeedError('');
    try {
      await onSeedCatalogIssues([...missingCatalogItems]);
    } catch (cause) {
      setSeedError(
        cause instanceof Error
          ? cause.message
          : 'Saha Kanban konuları aktarılamadı.',
      );
    } finally {
      setSeedBusy(false);
    }
  }

  async function handleBulkSyncRoomPunches() {
    if (
      readOnly ||
      !onBulkSyncRoomPunches ||
      unsyncedRoomPunches.length === 0 ||
      punchSyncBusy
    ) {
      return;
    }
    setPunchSyncBusy(true);
    setPunchSyncError('');
    setPunchSyncMessage('');
    try {
      const result = await onBulkSyncRoomPunches();
      setPunchSyncMessage(
        result.created > 0
          ? `${result.created} açık mahal eksiği (${result.updatedRooms} mahal) Kanban panosuna aktarıldı ve çift yönlü bağlandı.`
          : 'Tüm açık mahal eksikleri zaten Kanban panosunda kayıtlı.',
      );
    } catch (cause) {
      setPunchSyncError(
        cause instanceof Error
          ? cause.message
          : 'Mahal eksikleri Kanban panosuna aktarılamadı.',
      );
    } finally {
      setPunchSyncBusy(false);
    }
  }

  function handleExportJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            projectCode,
            exportedAt: new Date().toISOString(),
            total: confirmations.length,
            items: confirmations,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Saha_Kanban_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function stepStage(entry: EnrichedIssue, direction: -1 | 1) {
    if (readOnly) return;
    const currentIdx = STAGE_ORDER.indexOf(
      entry.stage === 'excluded' ? 'todo' : entry.stage,
    );
    const nextIdx = currentIdx + direction;
    if (nextIdx < 0 || nextIdx >= STAGE_ORDER.length) return;
    const nextStage = STAGE_ORDER[nextIdx];
    if (!nextStage) return;
    const updated = transitionIssueStage(entry.item, nextStage);
    void onUpdateConfirmation(entry.item.code, {
      status: updated.status,
      source: updated.source,
    });
  }

  function moveToStage(code: string, targetStage: KanbanStageId) {
    if (readOnly) return;
    const found = confirmations.find((item) => item.code === code);
    if (!found) return;
    const updated = transitionIssueStage(found, targetStage);
    void onUpdateConfirmation(found.code, {
      status: updated.status,
      source: updated.source,
    });
  }

  const activeDisciplines =
    disciplineFilter === 'all' ? ISSUE_DISCIPLINES : [disciplineFilter];

  const donePct = totalCount ? (stageCounts.done / totalCount) * 100 : 0;
  const reviewPct = totalCount ? (stageCounts.review / totalCount) * 100 : 0;
  const inProgressPct = totalCount
    ? (stageCounts.in_progress / totalCount) * 100
    : 0;

  async function handleArchiveKanban() {
    if (!onArchiveKanbanToDrive || archiveBusy || readOnly) return;
    setArchiveBusy(true);
    setArchiveError('');
    setArchiveMessage('');
    try {
      await onArchiveKanbanToDrive();
      setArchiveMessage(
        'Tarihli Kanban raporu (.xlsx + .md) Google Drive (02_Kanban_Saha_Konulari) klasörüne aktarıldı.',
      );
    } catch (error) {
      setArchiveError(
        error instanceof Error
          ? error.message
          : 'Kanban raporu Google Drive’a aktarılamadı.',
      );
    } finally {
      setArchiveBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Teyit, Koordinasyon & Şantiye Kanbanı"
          title={`Saha Panosu (${openCount} açık · ${totalCount} toplam)`}
          detail="Kartlara tıklayarak detay çekmecesinden saha notu ekleyin, aşama değiştirin veya kapanış kanıtıyla kapatın."
        />
        <div className="flex flex-wrap gap-2">
          {DRIVE_KANBAN_ROOT_FOLDER_URL ? (
            <a
              href={DRIVE_KANBAN_ROOT_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-3 text-xs font-bold text-[#1f5c4a] transition hover:bg-[#dff1e8] sm:h-9"
            >
              <FolderOpen className="h-4 w-4" /> Drive Klasörü
            </a>
          ) : null}
          {!readOnly && driveReady && onArchiveKanbanToDrive ? (
            <Button
              type="button"
              variant="outline"
              disabled={archiveBusy}
              onClick={() => void handleArchiveKanban()}
              className="h-10 border-[#edd39f] bg-[#fffaf0] text-xs font-bold text-[#8b5b14] hover:bg-[#fff2d6] sm:h-9"
            >
              <CloudUpload className="h-4 w-4" />{' '}
              {archiveBusy ? 'Aktarılıyor…' : 'Drive’a Rapor Aktar'}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={handleExportJson}
            className="h-10 border-[#d2ddda] bg-white text-[#2f564b] hover:bg-[#f4f9f6] sm:h-9"
          >
            <Download className="h-4 w-4" /> JSON
          </Button>
          <Button
            type="button"
            aria-expanded={formOpen}
            disabled={readOnly}
            onClick={() => {
              setFormDiscipline(
                disciplineFilter === 'all'
                  ? ISSUE_DISCIPLINES[0]
                  : disciplineFilter,
              );
              setFormOpen((current) => !current);
            }}
            className="h-10 bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
          >
            <Plus className="h-4 w-4" />{' '}
            {formOpen ? 'Formu kapat' : 'Yeni konu'}
          </Button>
        </div>
      </div>

      {archiveMessage ? (
        <output className="block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2 text-xs font-semibold text-[#1f5c4a]">
          {archiveMessage}
        </output>
      ) : null}
      {archiveError ? (
        <p
          role="alert"
          className="rounded-xl border border-[#e8b4aa] bg-[#fff0ed] px-4 py-2 text-xs font-semibold text-[#9f3124]"
        >
          {archiveError}
        </p>
      ) : null}

      {readOnly ? (
        <output className="flex items-center gap-2.5 rounded-xl border border-[#efd19d] bg-[#fff8e8] px-4 py-2.5 text-xs text-[#875814]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Kartlara not eklemek, sürükle-bırak ile aşama değiştirmek veya
            konuları kapatmak için Google düzenleyici hesabıyla giriş yapın.
          </span>
        </output>
      ) : null}

      {isLive &&
      canSave &&
      onSeedCatalogIssues &&
      missingCatalogItems.length > 0 ? (
        <section
          aria-label="Örnek Şantiye Kanban konularını canlıya aktar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b9decb] bg-[#eef8f2] px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-xs font-bold text-[#1f5c4a]">
              <Database className="h-4 w-4 shrink-0" />
              Örnek Dijital Şantiye Kanban Paketi Hazır (
              {missingCatalogItems.length} yeni konu)
            </p>
            <p className="mt-0.5 text-[11px] text-[#456a5e]">
              Standart örnek saha ve koordinasyon maddeleri (<code>ACL/SH</code>
              ) mevcut kayıtları koruyarak eklenir.
            </p>
            {seedError ? (
              <p
                role="alert"
                className="mt-1 text-[11px] font-bold text-red-700"
              >
                {seedError}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            disabled={seedBusy}
            onClick={() => void handleSeedIssues()}
            className="h-10 shrink-0 bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
          >
            <Database className="h-4 w-4" />{' '}
            {seedBusy
              ? 'Aktarılıyor…'
              : `${missingCatalogItems.length} Konuyu Supabase’e Aktar`}
          </Button>
        </section>
      ) : null}

      {!readOnly && onBulkSyncRoomPunches && unsyncedRoomPunches.length > 0 ? (
        <section
          aria-label="Açık mahal eksiklerini Kanban panosuna aktar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b9decb] bg-[#eef8f2] px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-xs font-bold text-[#1f5c4a]">
              <ArrowLeftRight className="h-4 w-4 shrink-0" />
              Kanban’a Aktarılmamış {unsyncedRoomPunches.length} Açık Mahal
              Eksiği Var
            </p>
            <p className="mt-0.5 text-[11px] text-[#456a5e]">
              Mahal Teslim & QA/QC kartlarında açık duran eksikleri tek tıkla
              Kanban panosuna aktarın; kapatma ve notlar çift yönlü senkronize
              kalır.
            </p>
            {punchSyncError ? (
              <p
                role="alert"
                className="mt-1 text-[11px] font-bold text-red-700"
              >
                {punchSyncError}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            disabled={punchSyncBusy}
            onClick={() => void handleBulkSyncRoomPunches()}
            className="h-10 shrink-0 bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
          >
            <ArrowLeftRight className="h-4 w-4" />{' '}
            {punchSyncBusy
              ? 'Aktarılıyor…'
              : `${unsyncedRoomPunches.length} Mahal Eksiğini Kanban’a Aktar`}
          </Button>
        </section>
      ) : null}

      {punchSyncMessage ? (
        <output className="block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2 text-xs font-semibold text-[#1f5c4a]">
          {punchSyncMessage}
        </output>
      ) : null}

      {formOpen ? (
        <ConfirmationForm
          key={`${projectCode}-${formDiscipline}`}
          existing={confirmations}
          rooms={rooms}
          assigneeOptions={assigneeOptions}
          projectName={projectName}
          isLive={isLive}
          canSave={canSave}
          defaultDiscipline={formDiscipline}
          defaultFloor={floorFilter === 'all' ? 'Zemin Kat' : floorFilter}
          onSave={onAddConfirmation}
          onClose={() => setFormOpen(false)}
        />
      ) : null}

      {/* Unified Command Bar: Stacked Pipeline Progress + Clickable KPIs + Clean Controls */}
      <Card className="border border-[#e3ece7] bg-white shadow-[0_6px_24px_rgba(36,61,54,.04)]">
        <CardContent className="space-y-3.5 p-4">
          {/* Interactive Pipeline Summary Row */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-wrap lg:items-center">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                aria-pressed={statusFilter === 'all'}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition',
                  statusFilter === 'all'
                    ? 'border-[#1d3b34] bg-[#1d3b34] text-white'
                    : 'border-[#e3ece7] bg-[#fafcfb] text-[#243a36] hover:border-[#b9d4c7]',
                )}
              >
                <span className="text-[11px] font-semibold opacity-90">
                  Tümü
                </span>
                <span className="text-sm font-extrabold tabular-nums">
                  {totalCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setStatusFilter(
                    statusFilter === 'critical' ? 'all' : 'critical',
                  )
                }
                aria-pressed={statusFilter === 'critical'}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition',
                  statusFilter === 'critical'
                    ? 'border-[#b93f2c] bg-[#b93f2c] text-white'
                    : 'border-[#f0cbc0] bg-[#fff5f2] text-[#9c3222] hover:border-[#df9f8d]',
                )}
              >
                <span className="text-[11px] font-semibold">Kritik Açık</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {criticalOpenCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setStatusFilter(statusFilter === 'open' ? 'all' : 'open')
                }
                aria-pressed={statusFilter === 'open'}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition',
                  statusFilter === 'open'
                    ? 'border-[#236b58] bg-[#236b58] text-white'
                    : 'border-[#d3e4db] bg-[#f4faf7] text-[#215948] hover:border-[#9ec8b5]',
                )}
              >
                <span className="text-[11px] font-semibold">Aktif Açık</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {openCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setStatusFilter(statusFilter === 'done' ? 'all' : 'done')
                }
                aria-pressed={statusFilter === 'done'}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition',
                  statusFilter === 'done'
                    ? 'border-[#2f7d4b] bg-[#2f7d4b] text-white'
                    : 'border-[#cde2d4] bg-[#f2f9f4] text-[#24633c] hover:border-[#9cc9ac]',
                )}
              >
                <span className="text-[11px] font-semibold">Kapatıldı</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {closedCount}
                </span>
              </button>
            </div>

            {/* Stacked Multi-Stage Workflow Progress */}
            <div className="min-w-0 lg:w-72">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#4e655e]">
                  Akış Dağılımı
                </span>
                <span className="font-bold tabular-nums text-[#205947]">
                  %{progressPercent} kapalı
                </span>
              </div>
              <div
                className="flex h-2 w-full overflow-hidden rounded-full bg-[#e6eeea]"
                aria-label={`Kapanış oranı yüzde ${progressPercent}`}
              >
                {donePct > 0 ? (
                  <div
                    className="h-full bg-[#2f7d4b] transition-all"
                    style={{ width: `${donePct}%` }}
                  />
                ) : null}
                {reviewPct > 0 ? (
                  <div
                    className="h-full bg-[#d39a3c] transition-all"
                    style={{ width: `${reviewPct}%` }}
                  />
                ) : null}
                {inProgressPct > 0 ? (
                  <div
                    className="h-full bg-[#236b58] transition-all"
                    style={{ width: `${inProgressPct}%` }}
                  />
                ) : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#556d65]">
                <span>Yapılacak: {stageCounts.todo}</span>
                <span className="font-semibold text-[#236b58]">
                  Devam: {stageCounts.in_progress}
                </span>
                <span className="font-semibold text-[#946317]">
                  Teyit: {stageCounts.review}
                </span>
                <span className="font-semibold text-[#2a6e43]">
                  Bitti: {stageCounts.done}
                </span>
              </div>
            </div>
          </div>

          {/* 5 Discipline Filter Pills */}
          <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto border-t border-[#eef3f0] pt-3 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setDisciplineFilter('all')}
              aria-pressed={disciplineFilter === 'all'}
              className={cn(
                'inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0',
                disciplineFilter === 'all'
                  ? 'border-[#1d3b34] bg-[#1d3b34] text-white'
                  : 'border-[#dce6e1] bg-[#fbfdfb] text-[#496159] hover:border-[#a7cbb9]',
              )}
            >
              Tüm Disiplinler ({totalCount})
            </button>
            {ISSUE_DISCIPLINES.map((discipline) => {
              const meta = ISSUE_DISCIPLINE_META[discipline];
              const stat = disciplineStats.get(discipline) ?? {
                total: 0,
                done: 0,
                critical: 0,
              };
              const active = disciplineFilter === discipline;
              return (
                <button
                  key={discipline}
                  type="button"
                  onClick={() => setDisciplineFilter(discipline)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition sm:min-h-0',
                    active
                      ? 'border-[#236b58] bg-[#edf7f2] font-bold text-[#1d5444] shadow-xs'
                      : 'border-[#dce6e1] bg-white text-[#496159] hover:border-[#a7cbb9]',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.dot }}
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="tabular-nums text-[10px] text-[#5c726b]">
                    {stat.done}/{stat.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Floor + View Mode Switcher */}
          <div className="grid gap-2.5 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#647a73]" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setListLimit(40);
                }}
                placeholder="Kod, konu, saha notu veya sorumlu ara…"
                aria-label="Saha konularında ara"
                className="h-10 w-full rounded-lg border border-[#d6e1dc] bg-[#fafcfb] pl-8 pr-2.5 text-xs text-[#243a36] outline-none focus:border-[#4b8571] focus:bg-white sm:h-9"
              />
            </div>

            <div className="flex items-center gap-2 md:col-span-3">
              <select
                value={floorFilter}
                onChange={(event) =>
                  setFloorFilter(event.target.value as IssueFloor | 'all')
                }
                aria-label="Kat filtresi"
                className="h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs font-medium text-[#243a36] outline-none focus:border-[#4b8571] sm:h-9"
              >
                <option value="all">Tüm Katlar</option>
                {ISSUE_FLOORS.map((floor) => (
                  <option key={floor} value={floor}>
                    {floor}
                  </option>
                ))}
              </select>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex h-10 shrink-0 items-center rounded-lg border border-[#dce6e1] bg-[#f6f9f7] px-2.5 text-[11px] font-bold text-[#4a625a] hover:bg-[#eaf2ee] sm:h-9"
                >
                  Temizle
                </button>
              ) : null}
            </div>

            <div className="flex items-center justify-end md:col-span-4">
              <fieldset
                aria-label="Kanban görünüm modu"
                className="m-0 grid w-full grid-cols-3 gap-1 rounded-xl border border-[#e3ece7] bg-[#f3f6f4] p-1 md:w-auto"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('columns')}
                  aria-pressed={viewMode === 'columns'}
                  className={cn(
                    'inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition sm:min-h-0 sm:text-[10px]',
                    viewMode === 'columns'
                      ? 'bg-white text-[#1f5c4a] shadow-xs'
                      : 'text-[#556d65] hover:text-[#23453b]',
                  )}
                >
                  <Columns3 className="h-3.5 w-3.5" /> Pano
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('swimlanes')}
                  aria-pressed={viewMode === 'swimlanes'}
                  className={cn(
                    'inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition sm:min-h-0 sm:text-[10px]',
                    viewMode === 'swimlanes'
                      ? 'bg-white text-[#1f5c4a] shadow-xs'
                      : 'text-[#556d65] hover:text-[#23453b]',
                  )}
                >
                  <Rows3 className="h-3.5 w-3.5" /> Şeritler
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  className={cn(
                    'inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition sm:min-h-0 sm:text-[10px]',
                    viewMode === 'list'
                      ? 'bg-white text-[#1f5c4a] shadow-xs'
                      : 'text-[#556d65] hover:text-[#23453b]',
                  )}
                >
                  <List className="h-3.5 w-3.5" /> Liste
                </button>
              </fieldset>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active View Body */}
      {filtered.length === 0 ? (
        <Card className="border border-dashed border-[#d4e1db] bg-white shadow-none">
          <CardContent className="space-y-2 p-8 text-center">
            <p className="text-sm font-semibold text-[#2d453f]">
              Seçili filtrelere uyan saha konusu bulunamadı.
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetAllFilters}
                className="border-[#cfe0d7] text-[#236b58]"
              >
                Tüm filtreleri temizle
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : viewMode === 'columns' ? (
        /* 4-COLUMN KANBAN BOARD: Mobile Stage Tabs + Desktop 4-Column Board */
        <div className="space-y-3">
          {/* Mobile Stage Selector Tabs (< lg) */}
          <div
            className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#e0eae5] bg-white p-1.5 lg:hidden"
            role="tablist"
            aria-label="Kanban aşamaları"
          >
            {KANBAN_STAGES.map((stage) => {
              const active = activeMobileStage === stage.id;
              const vis = STAGE_VISUALS[stage.id];
              const count = filteredStageCounts[stage.id];
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileStageTab(stage.id)}
                  className={cn(
                    'flex min-h-[42px] flex-col items-center justify-center rounded-lg px-1 py-1 text-center transition',
                    active
                      ? 'bg-[#1d3b34] text-white shadow-xs'
                      : 'bg-[#f6f9f7] text-[#4c645c]',
                  )}
                >
                  <span className="truncate text-[10px] font-bold">
                    {stage.shortLabel}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 rounded-full px-1.5 text-[10px] font-extrabold tabular-nums',
                      active
                        ? 'bg-white/20 text-white'
                        : `${vis.pillBg} ${vis.pillText}`,
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 4-Column Grid on Desktop / Active Column on Mobile */}
          <div className="grid gap-3.5 lg:grid-cols-4 lg:items-start">
            {KANBAN_STAGES.map((column) => {
              const colItems = filtered.filter(
                (entry) => entry.stage === column.id,
              );
              const vis = STAGE_VISUALS[column.id];
              const StageIcon = vis.icon;
              const isDropTarget = dragOverStage === column.id && !readOnly;
              const visibleLimit = columnLimits[column.id] ?? 20;
              const visibleInMobile = activeMobileStage === column.id;

              return (
                <div
                  key={column.id}
                  onDragOver={(event) => {
                    if (!readOnly) {
                      event.preventDefault();
                      if (dragOverStage !== column.id) {
                        setDragOverStage(column.id);
                      }
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === column.id) {
                      setDragOverStage(null);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragOverStage(null);
                    if (!readOnly && draggedCode) {
                      moveToStage(draggedCode, column.id);
                      setDraggedCode('');
                    }
                  }}
                  className={cn(
                    'flex flex-col overflow-hidden rounded-2xl border transition',
                    vis.columnBg,
                    isDropTarget
                      ? 'border-2 border-dashed border-[#236b58] bg-[#eaf6f0] ring-2 ring-[#236b58]/15'
                      : vis.columnBorder,
                    !visibleInMobile && 'hidden lg:flex',
                  )}
                >
                  {/* Top Stage Hairline Bar */}
                  <div className={cn('h-1 w-full', vis.accentBar)} />

                  {/* Column Header */}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <StageIcon
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: vis.dot }}
                      />
                      <h3
                        className={cn(
                          'truncate text-xs font-extrabold tracking-[-0.01em]',
                          vis.headerText,
                        )}
                      >
                        {column.label}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums',
                          vis.pillBg,
                          vis.pillText,
                        )}
                      >
                        {colItems.length}
                      </span>
                      {!readOnly && column.id === 'todo' ? (
                        <button
                          type="button"
                          onClick={() => setFormOpen(true)}
                          aria-label="Yapılacaklara yeni konu ekle"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white text-[#2d584b] shadow-xs hover:bg-[#edf6f1]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Scrollable Column Card Stack */}
                  <div className="space-y-2.5 px-2.5 pb-3 lg:max-h-[68vh] lg:overflow-y-auto">
                    {colItems.slice(0, visibleLimit).map((entry) => (
                      <div
                        key={entry.item.code}
                        draggable={!readOnly}
                        onDragStart={() => setDraggedCode(entry.item.code)}
                        onDragEnd={() => {
                          setDraggedCode('');
                          setDragOverStage(null);
                        }}
                        className={cn(
                          draggedCode === entry.item.code && 'opacity-45',
                        )}
                      >
                        <KanbanIssueCard
                          entry={entry}
                          photos={
                            resolveAllIssuePhotos(
                              entry,
                              rooms,
                              photoByFileId,
                              linkedPinPhotosByCode,
                              uploadedPhotoThumbs,
                            ).allPhotos
                          }
                          selected={selectedCode === entry.item.code}
                          readOnly={readOnly}
                          compact
                          draggable={!readOnly}
                          onOpen={() => setSelectedCode(entry.item.code)}
                          onStepStage={(dir) => stepStage(entry, dir)}
                        />
                      </div>
                    ))}

                    {colItems.length > visibleLimit ? (
                      <button
                        type="button"
                        onClick={() =>
                          setColumnLimits((prev) => ({
                            ...prev,
                            [column.id]: visibleLimit + 20,
                          }))
                        }
                        className="w-full rounded-xl border border-dashed border-[#c9dcd3] bg-white/80 py-2 text-[11px] font-bold text-[#2b6351] hover:bg-white"
                      >
                        +{colItems.length - visibleLimit} konu daha göster
                      </button>
                    ) : null}

                    {!colItems.length ? (
                      <div className="rounded-xl border border-dashed border-[#d4e0da] bg-white/65 px-3 py-8 text-center">
                        <p className="text-[11px] font-semibold text-[#5c726b]">
                          {isDropTarget
                            ? 'Kartı buraya bırakın'
                            : 'Bu aşamada konu yok'}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'swimlanes' ? (
        /* 5-DISCIPLINE SWIMLANES */
        <div className="space-y-4">
          {activeDisciplines.map((discipline) => {
            const laneItems = filtered.filter(
              (entry) => entry.disciplineKey === discipline,
            );
            if (!laneItems.length && disciplineFilter === 'all') return null;
            const meta = ISSUE_DISCIPLINE_META[discipline];
            const laneDone = laneItems.filter(
              (entry) => entry.stage === 'done',
            ).length;
            const laneCritical = laneItems.filter(
              (entry) =>
                entry.priority === 'Kritik' &&
                entry.stage !== 'done' &&
                entry.stage !== 'excluded',
            ).length;
            return (
              <Card
                key={discipline}
                className="overflow-hidden border border-[#e3ece7] bg-white shadow-[0_6px_24px_rgba(36,61,54,.04)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf2ef] bg-[#fafcfb] px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meta.dot }}
                    />
                    <h3 className="text-sm font-bold text-[#203230]">
                      {discipline}
                    </h3>
                    <span className="rounded-full bg-[#eaf2ee] px-2 py-0.5 text-[10px] font-bold text-[#2c5d4d]">
                      {laneItems.length} konu
                    </span>
                    {laneCritical > 0 ? (
                      <span className="rounded-full bg-[#fff0eb] px-2 py-0.5 text-[10px] font-bold text-[#a43825]">
                        {laneCritical} kritik
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold text-[#556d65]">
                      Kapalı: {laneDone}/{laneItems.length}
                    </span>
                    {!readOnly ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFormDiscipline(discipline);
                          setFormOpen(true);
                        }}
                        className="h-8 border-[#d2ddda] bg-white px-2.5 text-[11px] font-semibold text-[#2d584b]"
                      >
                        <Plus className="h-3.5 w-3.5" /> Ekle
                      </Button>
                    ) : null}
                  </div>
                </div>
                <CardContent className="grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-3">
                  {laneItems.slice(0, 30).map((entry) => (
                    <KanbanIssueCard
                      key={entry.item.code}
                      entry={entry}
                      photos={
                        resolveAllIssuePhotos(
                          entry,
                          rooms,
                          photoByFileId,
                          linkedPinPhotosByCode,
                          uploadedPhotoThumbs,
                        ).allPhotos
                      }
                      selected={selectedCode === entry.item.code}
                      readOnly={readOnly}
                      showStagePill
                      onOpen={() => setSelectedCode(entry.item.code)}
                      onStepStage={(dir) => stepStage(entry, dir)}
                    />
                  ))}
                  {laneItems.length > 30 ? (
                    <p className="text-center text-xs text-[#5c726b] md:col-span-2 lg:col-span-3">
                      Bu şeritte {laneItems.length} konu var; kat veya arama
                      filtresiyle daraltabilirsiniz.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* CLEAN COMPACT LIST VIEW */
        <Card className="overflow-hidden border border-[#e3ece7] bg-white shadow-[0_6px_24px_rgba(36,61,54,.04)]">
          <div className="divide-y divide-[#eef3f0]">
            {filtered.slice(0, listLimit).map((entry) => {
              const meta = ISSUE_DISCIPLINE_META[entry.disciplineKey];
              const isSelected = selectedCode === entry.item.code;
              const noteEntries = parseIssueNoteEntries(entry.item.decision);
              const issuePhotos = resolveAllIssuePhotos(
                entry,
                rooms,
                photoByFileId,
                linkedPinPhotosByCode,
                uploadedPhotoThumbs,
              ).allPhotos;
              return (
                <div
                  key={entry.item.code}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 transition hover:bg-[#f6fbf8]',
                    isSelected && 'bg-[#eef7f2]',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCode(entry.item.code)}
                    aria-label={`${entry.item.code} ${entry.item.subject} detayını aç`}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: priorityAccentColor(entry.priority),
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-extrabold text-[#8e5d18]">
                          {entry.item.code}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                            color: meta.color,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: meta.dot }}
                          />
                          {meta.shortLabel}
                        </span>
                        <span className="text-[10px] font-medium text-[#556d65]">
                          {entry.floor}
                        </span>
                        {entry.priority === 'Kritik' ||
                        entry.priority === 'Yüksek' ? (
                          <span
                            className={cn(
                              'rounded-full border px-1.5 py-0.5 text-[9px] font-bold',
                              priorityPillClass(entry.priority),
                            )}
                          >
                            {entry.priority}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cn(
                          'mt-1 text-xs font-bold leading-5 text-[#203230] sm:text-[13px]',
                          entry.stage === 'done' && 'line-through opacity-65',
                        )}
                      >
                        {entry.item.subject}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#556d65]">
                        <span>{entry.item.owner || 'Atanacak'}</span>
                        {entry.item.dueDate ? (
                          <span>Termin: {formatDate(entry.item.dueDate)}</span>
                        ) : null}
                        {noteEntries.length > 0 ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#2b6351]">
                            <MessageSquare className="h-2.5 w-2.5" />
                            {noteEntries.length} not
                          </span>
                        ) : null}
                        {issuePhotos.length > 0 ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#1f5c4a]">
                            <Camera className="h-2.5 w-2.5" />
                            {issuePhotos.length} foto
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    {issuePhotos.length > 0 ? (
                      <DrivePhotoTile
                        photo={issuePhotos[0]}
                        variant="list-thumb"
                        thumbWidth={160}
                        extraCount={
                          issuePhotos.length > 1 ? issuePhotos.length - 1 : 0
                        }
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setSelectedCode(entry.item.code)}
                      aria-label={`${entry.item.code} detayını aç`}
                      className="flex shrink-0 items-center gap-2 rounded-lg py-1 pl-1"
                    >
                      <StatusPill label={kanbanStageLabel(entry.stage)} />
                      <ChevronRight className="h-4 w-4 text-[#7c9089]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {filtered.length > listLimit ? (
            <div className="flex justify-center border-t border-[#eef3f0] p-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setListLimit((n) => n + 40)}
                className="h-9 border-[#cfe0d7] bg-white text-xs font-bold text-[#236b58]"
              >
                Daha fazla göster ({filtered.length - listLimit} konu daha)
              </Button>
            </div>
          ) : null}
        </Card>
      )}

      {/* Slide-Over Detail & Intervention Drawer */}
      <IssueDetailDrawer
        key={selectedEntry?.item.code ?? 'closed'}
        entry={selectedEntry}
        rooms={rooms}
        photoByFileId={photoByFileId}
        uploadedPhotoThumbs={uploadedPhotoThumbs}
        extraLinkedPhotos={
          selectedEntry
            ? resolveAllIssuePhotos(
                selectedEntry,
                rooms,
                photoByFileId,
                linkedPinPhotosByCode,
                uploadedPhotoThumbs,
              ).extraLinkedPhotos
            : []
        }
        onCachePhotoThumb={handleCachePhotoThumb}
        assigneeOptions={assigneeOptions}
        readOnly={readOnly}
        actorLabel={actorLabel}
        canPrev={selectedIndexInFiltered > 0}
        canNext={
          selectedIndexInFiltered >= 0 &&
          selectedIndexInFiltered < filtered.length - 1
        }
        onPrev={() => {
          if (selectedIndexInFiltered > 0) {
            setSelectedCode(filtered[selectedIndexInFiltered - 1].item.code);
          }
        }}
        onNext={() => {
          if (
            selectedIndexInFiltered >= 0 &&
            selectedIndexInFiltered < filtered.length - 1
          ) {
            setSelectedCode(filtered[selectedIndexInFiltered + 1].item.code);
          }
        }}
        onOpenRoom={onOpenRoom}
        onClose={() => {
          setSelectedCode('');
          onInitialSelectedHandled?.();
        }}
        onUpdate={(patch) =>
          selectedEntry
            ? onUpdateConfirmation(selectedEntry.item.code, patch)
            : undefined
        }
      />
    </div>
  );
}

function KanbanIssueCard({
  entry,
  photos = [],
  selected,
  readOnly,
  compact = false,
  draggable = false,
  showStagePill = false,
  onOpen,
  onStepStage,
}: {
  entry: EnrichedIssue;
  photos?: KanbanPhotoItem[];
  selected: boolean;
  readOnly: boolean;
  compact?: boolean;
  draggable?: boolean;
  showStagePill?: boolean;
  onOpen: () => void;
  onStepStage: (direction: -1 | 1) => void;
}) {
  const { item, disciplineKey, floor, priority, stage } = entry;
  const meta = ISSUE_DISCIPLINE_META[disciplineKey];
  const stageIdx = STAGE_ORDER.indexOf(stage === 'excluded' ? 'todo' : stage);
  const accentColor = priorityAccentColor(priority);
  const noteEntries = parseIssueNoteEntries(item.decision);
  const latestSnippet = getLatestIssueNoteSnippet(item.decision);

  return (
    <article
      className={cn(
        'group relative overflow-hidden rounded-xl border bg-white transition',
        selected
          ? 'border-[#236b58] ring-2 ring-[#236b58]/15'
          : stage === 'done'
            ? 'border-[#dbe7e0] bg-[#fcfefd]'
            : 'border-[#e3ece7] shadow-[0_2px_10px_rgba(24,53,46,.04)] hover:border-[#adc9bc] hover:shadow-[0_6px_18px_rgba(24,53,46,.08)]',
      )}
    >
      {/* Clean 3px Left Priority Rail */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ backgroundColor: accentColor }}
      />

      {/* Clickable Main Body -> Opens Slide-Over Detail Drawer */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${item.code} ${item.subject} kartını aç`}
        className={cn(
          'block w-full pl-3.5 pr-3 text-left',
          photos.length > 0 ? 'pb-2 pt-3' : 'py-3',
        )}
      >
        {/* Top Row: Single-Line Code + Priority/Stage Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {draggable ? (
              <GripVertical
                aria-hidden="true"
                className="hidden h-3.5 w-3.5 shrink-0 text-[#9db0a9] group-hover:text-[#4e6b61] lg:block"
              />
            ) : null}
            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-extrabold tracking-[-0.02em] text-[#8d5c16]">
              {item.code}
            </span>
          </div>

          {priority === 'Kritik' ? (
            <span className="shrink-0 whitespace-nowrap rounded-full border border-[#efc4b8] bg-[#fff1ed] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.04em] text-[#9e3322]">
              Kritik
            </span>
          ) : showStagePill ? (
            <StatusPill label={kanbanStageLabel(stage)} />
          ) : null}
        </div>

        {/* Full Readable Discipline Pill (Zero Truncation) */}
        <div className="mt-1.5">
          <span
            className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: meta.bg,
              borderColor: meta.border,
              color: meta.color,
            }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: meta.dot }}
            />
            <span className="truncate">{meta.shortLabel}</span>
          </span>
        </div>

        {/* Title — the focal point of the card */}
        <h4
          className={cn(
            'mt-2 font-bold leading-snug text-[#1f3430]',
            compact ? 'line-clamp-3 text-[12.5px]' : 'text-[13px]',
            stage === 'done' && 'line-through opacity-65',
          )}
        >
          {item.subject}
        </h4>

        {/* Subtle Single-Line Note Snippet (strips leading timestamp and Drive URLs) */}
        {latestSnippet ? (
          <p className="mt-2 line-clamp-1 border-l-2 border-[#d4e4dc] pl-2 text-[11px] text-[#4c655d]">
            {latestSnippet}
          </p>
        ) : null}

        {/* Calm Metadata Row */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-[#556d65]">
          <span className="inline-flex items-center gap-1 font-semibold text-[#3f5951]">
            <MapPin className="h-2.5 w-2.5 shrink-0 text-[#6c867d]" />
            {floor}
          </span>
          {(() => {
            const punchLink = parsePunchLinkFromConfirmation(item);
            return punchLink ? (
              <span
                title={`Mahal eksik listesiyle çift yönlü bağlı (${punchLink.roomCode})`}
                className="inline-flex items-center gap-1 rounded-full border border-[#b9decb] bg-[#eef8f2] px-1.5 py-0.2 font-mono text-[9px] font-bold text-[#1f5c4a]"
              >
                <ArrowLeftRight className="h-2.5 w-2.5 shrink-0" />
                {punchLink.roomCode}
              </span>
            ) : null;
          })()}
          {item.dueDate ? (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-2.5 w-2.5 shrink-0 text-[#6c867d]" />
              {formatDate(item.dueDate)}
            </span>
          ) : null}
          {noteEntries.length > 0 ? (
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#266350]">
              <MessageSquare className="h-2.5 w-2.5 shrink-0" />
              {noteEntries.length}
            </span>
          ) : null}
          {photos.length > 0 ? (
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#1f5c4a]">
              <Camera className="h-2.5 w-2.5 shrink-0" />
              {photos.length}
            </span>
          ) : null}
          {item.closingDocument ? (
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#2b6b56]">
              <FileCheck2 className="h-2.5 w-2.5 shrink-0" />
              Kanıt
            </span>
          ) : null}
        </div>
      </button>

      {/* Clickable Drive Photo Preview Strip (sibling of card <button> for valid HTML/a11y) */}
      {photos.length === 1 ? (
        <div className="pb-2.5 pl-3.5 pr-3">
          <DrivePhotoTile
            photo={photos[0]}
            variant="card-single"
            thumbWidth={480}
          />
        </div>
      ) : photos.length > 1 ? (
        <div className="grid grid-cols-2 gap-1.5 pb-2.5 pl-3.5 pr-3">
          {photos.slice(0, 2).map((photo, idx) => (
            <DrivePhotoTile
              key={photo.key}
              photo={photo}
              variant="card-grid"
              thumbWidth={360}
              extraCount={
                idx === 1 && photos.length > 2 ? photos.length - 2 : 0
              }
            />
          ))}
        </div>
      ) : null}

      {/* Slim Footer: Owner + Instant 1-Tap Stage Step */}
      <div className="flex items-center justify-between gap-2 border-t border-[#f0f4f2] bg-[#fafcfb] py-1.5 pl-3.5 pr-2.5">
        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-medium text-[#4c645c]">
          <User className="h-3 w-3 shrink-0 text-[#728981]" />
          <span className="truncate">{item.owner || 'Atanacak'}</span>
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {!readOnly ? (
            <>
              <button
                type="button"
                disabled={stageIdx <= 0}
                onClick={() => onStepStage(-1)}
                aria-label={`${item.code} önceki aşamaya al`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#dce6e1] bg-white text-[#415d54] transition hover:border-[#a7cbb9] hover:bg-[#eef7f2] disabled:opacity-30"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={stageIdx >= STAGE_ORDER.length - 1}
                onClick={() => onStepStage(1)}
                aria-label={`${item.code} sonraki aşamaya taşı`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#dce6e1] bg-white text-[#415d54] transition hover:border-[#a7cbb9] hover:bg-[#eef7f2] disabled:opacity-30"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10px] font-bold text-[#236b58] transition hover:bg-[#e8f4ee]"
          >
            Detay
          </button>
        </div>
      </div>
    </article>
  );
}

function IssueDetailDrawer({
  entry,
  rooms = [],
  photoByFileId,
  uploadedPhotoThumbs,
  extraLinkedPhotos = [],
  onCachePhotoThumb,
  assigneeOptions = [],
  readOnly,
  actorLabel,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onOpenRoom,
  onClose,
  onUpdate,
}: {
  entry: EnrichedIssue | null;
  rooms?: RoomHandover[];
  photoByFileId: Map<string, FieldPhotoAttachment>;
  uploadedPhotoThumbs: Record<string, string>;
  extraLinkedPhotos?: KanbanPhotoItem[];
  onCachePhotoThumb: (fileId: string, thumbDataUrl: string) => void;
  assigneeOptions?: readonly AssigneeOption[];
  readOnly: boolean;
  actorLabel: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenRoom?: (roomCode: string) => void;
  onClose: () => void;
  onUpdate: (patch: LiveConfirmationPatch) => Promise<void> | void;
}) {
  const open = Boolean(entry);
  const [noteInput, setNoteInput] = useState('');
  const [closingDocInput, setClosingDocInput] = useState(
    entry?.item.closingDocument ?? '',
  );
  const [closingNoteInput, setClosingNoteInput] = useState('');
  const [editOwner, setEditOwner] = useState(entry?.item.owner ?? '');
  const [editDueDate, setEditDueDate] = useState(entry?.item.dueDate ?? '');
  const [editFloor, setEditFloor] = useState<IssueFloor>(
    entry?.floor ?? 'Zemin Kat',
  );
  const [editPriority, setEditPriority] = useState<IssuePriority>(
    entry?.priority ?? 'Normal',
  );
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const driveConfigured = isDriveBridgeConfigured();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  async function saveQuickNote(event: SyntheticEvent) {
    event.preventDefault();
    if (!entry || readOnly || !noteInput.trim()) return;
    setBusy(true);
    try {
      const nextDecision = appendIssueNote(
        entry.item.decision,
        noteInput,
        actorLabel,
      );
      await onUpdate({ decision: nextDecision });
      setNoteInput('');
    } finally {
      setBusy(false);
    }
  }

  async function handleKanbanPhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !entry || readOnly) return;
    if (!driveConfigured) {
      setPhotoError(
        'Kanban fotoğraf yüklemesi için Google Drive köprüsü bağlantısı bekleniyor.',
      );
      return;
    }
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const [thumbDataUrl, archiveDataUrl] = await Promise.all([
        compressImageFileToDataUrl(file, {
          maxDimension: 480,
          quality: 0.7,
        }),
        compressImageFileToDataUrl(file, {
          maxDimension: 1600,
          quality: 0.84,
        }),
      ]);
      const uploaded = await uploadDataUrlToDrive(archiveDataUrl, {
        category: 'kanban',
        entityCode: entry.item.code,
        discipline: entry.disciplineKey,
        actor: actorLabel || 'Saha Ekibi',
        caption: `${entry.item.code} · ${noteInput.trim() || file.name}`,
      });
      onCachePhotoThumb(uploaded.fileId, thumbDataUrl);
      const noteText = noteInput.trim()
        ? `${noteInput.trim()} · Fotoğraf (Drive): ${uploaded.webViewLink}`
        : `Saha fotoğrafı eklendi (${uploaded.fileName || file.name}) · ${uploaded.webViewLink}`;
      const nextDecision = appendIssueNote(
        entry.item.decision,
        noteText,
        actorLabel,
      );
      await onUpdate({ decision: nextDecision });
      setNoteInput('');
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : 'Fotoğraf Drive’a yüklenemedi.',
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  async function changeStage(nextStage: KanbanStageId) {
    if (!entry || readOnly || nextStage === entry.stage) return;
    setBusy(true);
    try {
      const updated = transitionIssueStage(entry.item, nextStage);
      await onUpdate({ status: updated.status, source: updated.source });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMeta() {
    if (!entry || readOnly) return;
    setBusy(true);
    try {
      await onUpdate({
        owner: editOwner.trim(),
        dueDate: editDueDate.trim() || null,
        source: serializeIssueSource({
          floor: editFloor,
          priority: editPriority,
          stage: entry.stage,
          origin: entry.origin,
        }),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseOrReopen() {
    if (!entry || readOnly) return;
    setBusy(true);
    try {
      if (entry.stage === 'done') {
        const updated = transitionIssueStage(entry.item, 'in_progress');
        const nextDecision = appendIssueNote(
          entry.item.decision,
          closingNoteInput.trim() || 'Konu sahada yeniden açıldı.',
          actorLabel,
        );
        await onUpdate({
          status: updated.status,
          source: updated.source,
          decision: nextDecision,
        });
        setClosingNoteInput('');
      } else {
        const updated = transitionIssueStage(entry.item, 'done');
        const nextDecision = appendIssueNote(
          entry.item.decision,
          closingNoteInput.trim() || 'Saha kontrolü sonrası konu kapatıldı.',
          actorLabel,
        );
        await onUpdate({
          status: updated.status,
          source: updated.source,
          decision: nextDecision,
          closingDocument: closingDocInput.trim(),
        });
        setClosingNoteInput('');
      }
    } finally {
      setBusy(false);
    }
  }

  const meta = entry ? ISSUE_DISCIPLINE_META[entry.disciplineKey] : null;
  const relatedRooms: RoomHandover[] = (() => {
    if (!entry || !rooms.length) return [];
    const text = [
      entry.item.subject,
      entry.item.decision,
      entry.item.source,
      entry.item.closingDocument,
    ]
      .join(' ')
      .toLocaleLowerCase('tr-TR');

    const explicitMatches =
      text
        .match(/\b(?:[a-z]{2,5}\/\d{2,4}\/\d{2,4}|(?:m|oda)-\d{2,4})\b/gi)
        ?.map((c) => c.toUpperCase()) ?? [];
    const explicitSet = new Set(explicitMatches);

    const floorHints: Record<string, string[]> = {
      'Bodrum Kat': ['-01', 'bodrum'],
      'Zemin Kat': ['00', 'zemin'],
      '1. Kat': ['+01', '01', '1. kat', '1.kat'],
      '2. Kat': ['+02', '02', '2. kat', '2.kat'],
      'Ofis / Çatı': ['çatı', 'ofis', '+03', '03'],
    };
    const hints = floorHints[entry.floor] ?? [];
    const keywords = [
      'üretim',
      'pişirme',
      'soğuk',
      'wc',
      'depo',
      'mekanik',
      'teknik',
      'ofis',
      'koridor',
      'paketleme',
      'mutfak',
      'asansör',
      'cam',
      'platform',
      'kazan',
      'jeneratör',
      'trafo',
      'elektrik',
    ].filter((kw) => text.includes(kw));

    const scored = rooms
      .map((room) => {
        let score = 0;
        if (explicitSet.has(room.code.toUpperCase())) score += 100;
        const roomFloorLower = room.floor.toLocaleLowerCase('tr-TR');
        const roomNameLower = room.name.toLocaleLowerCase('tr-TR');
        if (hints.some((h) => roomFloorLower.includes(h))) score += 10;
        for (const kw of keywords) {
          if (roomNameLower.includes(kw)) score += 25;
        }
        return { room, score };
      })
      .filter((item) => item.score >= 10)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, 4).map((item) => item.room);
  })();

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        aria-label="Konu detay çekmecesini kapat"
        tabIndex={open ? 0 : -1}
        className={cn(
          'fixed inset-0 z-[70] bg-[#12211d]/40 backdrop-blur-[1px] transition-opacity duration-200',
          open
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        aria-label="Saha konusu detay ve müdahale paneli"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'fixed right-0 top-0 z-[85] flex h-[100dvh] w-full max-w-[500px] flex-col border-l border-[#dce7e1] bg-white shadow-[-20px_0_60px_rgba(18,38,32,.18)] transition-transform duration-200',
          open
            ? 'visible pointer-events-auto translate-x-0'
            : 'invisible pointer-events-none translate-x-[102%]',
        )}
      >
        {entry && meta ? (
          <>
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#e6eeea] bg-[#fafcfb] px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded-md bg-[#fff3dd] px-2 py-0.5 font-mono text-xs font-extrabold text-[#8d5c16]">
                  {entry.item.code}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: meta.color,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.dot }}
                  />
                  {meta.shortLabel}
                </span>
                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                    priorityPillClass(entry.priority),
                  )}
                >
                  {entry.priority}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={onPrev}
                  aria-label="Önceki konu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe5e0] bg-white text-[#355249] hover:bg-[#f2f7f4] disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={onNext}
                  aria-label="Sonraki konu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe5e0] bg-white text-[#355249] hover:bg-[#f2f7f4] disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Paneli kapat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe5e0] bg-white text-[#355249] hover:bg-[#f2f7f4]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Subject & Summary */}
              <div>
                <h3 className="text-[16px] font-bold leading-6 text-[#1d332f]">
                  {entry.item.subject}
                </h3>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#4f655e]">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-[#5c7c71]" />
                    {entry.floor}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-[#5c7c71]" />
                    {entry.item.owner || 'Atanacak'}
                  </span>
                  {entry.item.dueDate ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#5c7c71]" />
                      Termin: {formatDate(entry.item.dueDate)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] text-[#5c726b]">
                  Kaynak: {entry.origin}
                  {entry.item.closingDocument
                    ? ` · Kapanış Kanıtı: ${entry.item.closingDocument}`
                    : ''}
                </p>

                {(() => {
                  const linkedPunch = findLinkedPunchForConfirmation(
                    entry.item,
                    rooms,
                  );
                  if (!linkedPunch) return null;
                  return (
                    <div className="mt-3 rounded-xl border border-[#b9decb] bg-[#ebf8f1] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#1f5c4a]">
                          <ArrowLeftRight className="h-3 w-3 shrink-0" />
                          Mahal Eksik Kartıyla Çift Yönlü Senkronize
                        </p>
                        <StatusPill label={linkedPunch.punch.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#355a4e]">
                        <span className="font-mono font-bold">
                          {linkedPunch.room.code}
                        </span>{' '}
                        · {linkedPunch.room.name} (Faz {linkedPunch.punch.phase}
                        ) — bu kart kapatılıp açıldığında mahal eksik kaydı da
                        otomatik güncellenir.
                      </p>
                      {onOpenRoom ? (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenRoom(linkedPunch.room.code);
                            onClose();
                          }}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#a9d2be] bg-white px-2.5 py-1 text-[10px] font-bold text-[#1f5947] transition hover:border-[#236b58] hover:bg-[#f2faf6]"
                        >
                          Mahal Eksik Kartını Aç
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        </button>
                      ) : null}
                    </div>
                  );
                })()}

                {onOpenRoom && relatedRooms.length > 0 ? (
                  <div className="mt-3 rounded-xl border border-[#d6e6de] bg-[#f4faf7] p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#28604e]">
                      İlişkili Mahal Kartlarına Geç
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {relatedRooms.map((room) => (
                        <button
                          key={room.code}
                          type="button"
                          onClick={() => {
                            onOpenRoom(room.code);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#bdd9cb] bg-white px-2 py-1 text-[10px] font-bold text-[#1f5947] transition hover:border-[#236b58] hover:bg-[#eaf6f0]"
                        >
                          <span className="font-mono">{room.code}</span>
                          <span className="max-w-[130px] truncate font-medium text-[#47645b]">
                            {room.name}
                          </span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Visual Stage Stepper */}
              <div className="space-y-2 rounded-xl border border-[#e3ece7] bg-[#f8fbf9] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                    İş Akışı Aşaması
                  </span>
                  <StatusPill label={kanbanStageLabel(entry.stage)} />
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {KANBAN_STAGES.map((opt) => {
                    const active = entry.stage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={readOnly || busy}
                        onClick={() => void changeStage(opt.id)}
                        className={cn(
                          'min-h-[36px] rounded-lg border px-2 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-60',
                          active
                            ? 'border-[#236b58] bg-[#236b58] text-white shadow-xs'
                            : 'border-[#dce5e1] bg-white text-[#415952] hover:border-[#9ebcb0]',
                        )}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bağlı Saha Fotoğrafları (Pafta İğnesi / Mahal Punch) */}
              {extraLinkedPhotos.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1f5c4a]">
                      <Camera className="h-3.5 w-3.5" />
                      Bağlı Saha Fotoğrafları ({extraLinkedPhotos.length})
                    </p>
                  </div>
                  {extraLinkedPhotos.length === 1 ? (
                    <DrivePhotoTile
                      photo={extraLinkedPhotos[0]}
                      variant="drawer-single"
                      thumbWidth={800}
                    />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {extraLinkedPhotos.map((photo) => (
                        <DrivePhotoTile
                          key={photo.key}
                          photo={photo}
                          variant="drawer-grid"
                          thumbWidth={480}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Saha Not Geçmişi */}
              {(() => {
                const noteEntries = parseIssueNoteEntries(entry.item.decision);
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                        Saha Not Geçmişi ({noteEntries.length})
                      </p>
                      <Sparkles className="h-3.5 w-3.5 text-[#6c8f82]" />
                    </div>
                    {noteEntries.length > 0 ? (
                      <ol className="space-y-2 border-l-2 border-[#d4e4dc] pl-3">
                        {noteEntries.map((noteEntry, idx) => {
                          const enrichedPhotos = noteEntry.photos.map((ref) =>
                            enrichDrivePhotoRef(
                              ref,
                              photoByFileId,
                              uploadedPhotoThumbs,
                            ),
                          );
                          return (
                            <li
                              key={`${entry.item.code}-note-${idx}`}
                              className="space-y-2 rounded-xl border border-[#e5ede9] bg-[#fbfdfb] px-3 py-2.5 text-xs leading-5 text-[#263d38]"
                            >
                              {noteEntry.displayText ? (
                                <p className="break-words">
                                  {noteEntry.displayText}
                                </p>
                              ) : null}
                              {enrichedPhotos.length === 1 ? (
                                <DrivePhotoTile
                                  photo={enrichedPhotos[0]}
                                  variant="drawer-single"
                                  thumbWidth={800}
                                />
                              ) : enrichedPhotos.length > 1 ? (
                                <div className="grid grid-cols-2 gap-2">
                                  {enrichedPhotos.map((photo) => (
                                    <DrivePhotoTile
                                      key={photo.key}
                                      photo={photo}
                                      variant="drawer-grid"
                                      thumbWidth={480}
                                    />
                                  ))}
                                </div>
                              ) : null}
                              {noteEntry.folderLinks.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {noteEntry.folderLinks.map((folderUrl) => (
                                    <a
                                      key={folderUrl}
                                      href={folderUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-md border border-[#c8dfd3] bg-[#eef8f3] px-2 py-0.5 text-[11px] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
                                    >
                                      <FolderOpen className="h-3 w-3" /> Drive
                                      Klasörünü Aç
                                    </a>
                                  ))}
                                </div>
                              ) : null}
                            </li>
                          );
                        })}
                      </ol>
                    ) : (
                      <p className="rounded-xl border border-dashed border-[#d8e4de] bg-[#fbfdfb] px-3.5 py-3 text-xs text-[#5d736c]">
                        Henüz saha notu eklenmemiş.
                      </p>
                    )}

                    {!readOnly ? (
                      <form
                        onSubmit={(event) => void saveQuickNote(event)}
                        className="space-y-2 pt-1"
                      >
                        <label className="block text-[11px] font-bold text-[#355048]">
                          Hızlı saha notu ekle
                          <textarea
                            rows={3}
                            disabled={busy || photoBusy}
                            value={noteInput}
                            onChange={(event) =>
                              setNoteInput(event.target.value)
                            }
                            placeholder="Örn. Ekip sahaya girdi, gider eğimi lazerle doğrulandı…"
                            className="mt-1 w-full rounded-xl border border-[#d6e1dc] bg-white p-2.5 text-xs text-[#243a36] outline-none focus:border-[#4b8571]"
                          />
                        </label>
                        {photoError ? (
                          <p
                            role="alert"
                            className="text-[11px] font-semibold text-red-700"
                          >
                            {photoError}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={busy || photoBusy || !noteInput.trim()}
                            className="h-9 bg-[#236b58] text-white hover:bg-[#1d594a]"
                          >
                            <Send className="h-3.5 w-3.5" /> Notu Kaydet
                          </Button>
                          <label
                            htmlFor={`kanban-photo-${entry.item.code}`}
                            className={cn(
                              'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#c9ddd3] bg-[#f4faf6] px-3 text-xs font-semibold text-[#236b58] transition hover:bg-[#e7f3ec]',
                              (busy || photoBusy) &&
                                'pointer-events-none opacity-60',
                            )}
                          >
                            <Camera className="h-3.5 w-3.5" />
                            {photoBusy
                              ? 'Drive’a Yükleniyor…'
                              : 'Fotoğraf Ekle (Drive)'}
                            <input
                              id={`kanban-photo-${entry.item.code}`}
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="sr-only"
                              onChange={(event) =>
                                void handleKanbanPhotoUpload(event)
                              }
                            />
                          </label>
                        </div>
                      </form>
                    ) : (
                      <p className="rounded-xl border border-[#efd19d] bg-[#fff8e8] px-3 py-2 text-[11px] font-medium text-[#875814]">
                        Not eklemek, aşama değiştirmek veya konuyu kapatmak için
                        Google düzenleyici girişi gerekir.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Meta Quick Edit & Close/Reopen (Editors only) */}
              {!readOnly ? (
                <>
                  <div className="space-y-3 rounded-xl border border-[#e3ece7] bg-[#fafcfb] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                      Sorumlu, Termin & Sınıflandırma
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label
                        htmlFor="kanban-drawer-owner"
                        className="block text-[11px] font-semibold text-[#4c655d]"
                      >
                        Sorumlu
                        <AssigneeSelect
                          id="kanban-drawer-owner"
                          disabled={busy}
                          value={editOwner}
                          onChange={setEditOwner}
                          options={assigneeOptions}
                          placeholder="Mevcut kişilerden seçin…"
                          customPlaceholder="Kişi veya ekip adı yazın…"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#4c655d]">
                        Termin
                        <input
                          type="date"
                          disabled={busy}
                          value={editDueDate}
                          onChange={(event) =>
                            setEditDueDate(event.target.value)
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#4c655d]">
                        Kat
                        <select
                          disabled={busy}
                          value={editFloor}
                          onChange={(event) =>
                            setEditFloor(event.target.value as IssueFloor)
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                        >
                          {ISSUE_FLOORS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-[11px] font-semibold text-[#4c655d]">
                        Öncelik
                        <select
                          disabled={busy}
                          value={editPriority}
                          onChange={(event) =>
                            setEditPriority(event.target.value as IssuePriority)
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                        >
                          {ISSUE_PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleSaveMeta()}
                      className="h-9 border-[#cfe0d7] bg-white text-xs text-[#236b58]"
                    >
                      Bilgileri Güncelle
                    </Button>
                  </div>

                  {/* Close / Reopen Section */}
                  <div className="space-y-2.5 rounded-xl border border-[#d9e7df] bg-[#f4faf6] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#285c49]">
                      {entry.stage === 'done'
                        ? 'Konu Kapatıldı · Yeniden Aç'
                        : 'Konuyu Kapat & Kapanış Kanıtı'}
                    </p>
                    <input
                      type="text"
                      disabled={busy}
                      value={closingNoteInput}
                      onChange={(event) =>
                        setClosingNoteInput(event.target.value)
                      }
                      placeholder={
                        entry.stage === 'done'
                          ? 'Yeniden açma nedeni…'
                          : 'Kapanış özeti / karar notu…'
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                    />
                    {entry.stage !== 'done' ? (
                      <input
                        type="text"
                        disabled={busy}
                        value={closingDocInput}
                        onChange={(event) =>
                          setClosingDocInput(event.target.value)
                        }
                        placeholder="Kapanış tutanağı / belge kodu"
                        className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                      />
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleCloseOrReopen()}
                      className={cn(
                        'h-9 w-full text-white',
                        entry.stage === 'done'
                          ? 'bg-[#b45309] hover:bg-[#92400e]'
                          : 'bg-[#2f7d4b] hover:bg-[#25663d]',
                      )}
                    >
                      {entry.stage === 'done' ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> Konuyu Yeniden
                          Aç
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Konuyu Kapat
                        </>
                      )}
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </aside>
    </>
  );
}
