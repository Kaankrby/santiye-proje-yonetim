'use client';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  Database,
  Download,
  ExternalLink,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';

import {
  PhotoLightbox,
  PhotoThumbnailStrip,
  RoomApprovalsPanel,
} from '@/components/room-approvals-panel';
import { RoomQrModal } from '@/components/room-qr-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AssigneeSelect } from '@/components/assignee-select';
import {
  ProgressBar,
  SectionTitle,
  StatusPill,
} from '@/components/workspace-primitives';
import type { AssigneeOption } from '@/lib/assignees';
import {
  DRIVE_ROOMS_ROOT_FOLDER_URL,
  buildRoomDriveFloorFolder,
  buildRoomDriveFolderName,
  collectRoomPhotoStats,
} from '@/lib/drive-folders';
import {
  isDriveBridgeConfigured,
  prepareFieldPhotoAttachment,
  retryPhotoDriveUpload,
} from '@/lib/drive-upload';
import { kanbanStageLabel, parseIssueMeta } from '@/lib/field-issues';
import { formatDate } from '@/lib/format';
import { MAX_PHOTOS_PER_ENTRY } from '@/lib/photo-utils';
import type { ConfirmationImport } from '@/lib/plan-import';
import {
  findLinkedConfirmationForPunch,
  findUnsyncedOpenRoomPunches,
} from '@/lib/punch-kanban-sync';
import {
  CHECK_STATUSES,
  HANDOVER_DECISIONS,
  REQUIRED_DISTINCT_APPROVERS,
  ROOM_FLOOR_KEYS,
  ROOM_FLOOR_LABELS,
  ROOM_PHASES,
  ROOM_PROFILES,
  ROOM_PROFILE_META,
  analyzeRoomApprovals,
  analyzeStageApprovals,
  canActorFastTrackHandover,
  canApproveHandover,
  computeRoomProgress,
  createDefaultRoomHandover,
  defaultRoomSpecs,
  getPhaseStats,
  getStageDisciplineApprovals,
  inferFloorKey,
  inferProfileFromRegime,
  nextRoomCode,
  parseRoomCatalogManifest,
  resolveRoomByCode,
  serializeRoomCatalogManifest,
  sortRoomsByFloorAndCode,
  type CheckStatus,
  type FieldPhotoAttachment,
  type HandoverDecision,
  type PhaseHandover,
  type PunchItem,
  type RoomCheckItem,
  type RoomFloorKey,
  type RoomHandover,
  type RoomPhaseNumber,
  type RoomProfile,
  type RoomSpecs,
} from '@/lib/room-handover';
import { mergeRoomHandoverConflict } from '@/lib/state-merge';
import { cn } from '@/lib/utils';

function todayIsoDate(): string {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveSpecs(room: RoomHandover): RoomSpecs {
  if (room.specs) return room.specs;
  return defaultRoomSpecs(inferProfileFromRegime(room.regime), room.floor);
}

const FLOOR_PRESETS = [
  'Bodrum Kat (-01 FFL · -3,99 m)',
  'Zemin Kat (00 FFL · ±0,00 m)',
  '1. Kat (01 FFL · +3,62 m)',
  '2. Kat (02 FFL · +7,29 m)',
  '3. Kat / Çatı (03 FFL · +11,085 m)',
] as const;

type PendingCatalogImport = {
  fileName: string;
  rooms: RoomHandover[];
  newCount: number;
  updatedCount: number;
  errors: string[];
  warnings: string[];
};

export function RoomHandoverView({
  rooms,
  catalogRooms = [],
  confirmations = [],
  assigneeOptions = [],
  projectName,
  actorLabel,
  actorEmail = '',
  initialRoomCode = '',
  isLive,
  canEdit,
  canFastTrack,
  roomTableReady,
  onCreateRoom,
  onSeedCatalogRooms,
  onImportRoomCatalog,
  onOpenBimImport,
  onUpdateRoom,
  onOpenKanbanIssue,
  onCreateKanbanFromPunch,
  onSyncPunchUpdateToKanban,
  onBulkSyncOpenPunchesToKanban,
}: {
  rooms: RoomHandover[];
  catalogRooms?: RoomHandover[];
  confirmations?: ConfirmationImport[];
  assigneeOptions?: readonly AssigneeOption[];
  projectName: string;
  actorLabel: string;
  actorEmail?: string;
  initialRoomCode?: string;
  isLive: boolean;
  canEdit: boolean;
  canFastTrack?: boolean;
  roomTableReady: boolean;
  onCreateRoom: (room: RoomHandover) => Promise<void>;
  onSeedCatalogRooms?: (
    rooms: RoomHandover[],
  ) => Promise<{ inserted: number; skipped: number }>;
  onImportRoomCatalog?: (
    rooms: RoomHandover[],
  ) => Promise<{ created: number; updated: number }>;
  onOpenBimImport?: () => void;
  onUpdateRoom: (room: RoomHandover) => void;
  onOpenKanbanIssue?: (code: string) => void;
  onCreateKanbanFromPunch?: (
    room: RoomHandover,
    punch: PunchItem,
  ) => Promise<string | undefined>;
  onSyncPunchUpdateToKanban?: (
    room: RoomHandover,
    punch: PunchItem,
    patch: Partial<
      Pick<PunchItem, 'status' | 'closingNote' | 'notes' | 'photos'>
    >,
  ) => Promise<void> | void;
  onBulkSyncOpenPunchesToKanban?: () => Promise<{
    created: number;
    updatedRooms: number;
  }>;
}) {
  const [selectedCode, setSelectedCode] = useState<string>(initialRoomCode);
  const [qrModalRooms, setQrModalRooms] = useState<RoomHandover[]>([]);
  const [qrModalTitle, setQrModalTitle] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<RoomPhaseNumber | 'all'>(
    'all',
  );
  const [floorFilter, setFloorFilter] = useState<RoomFloorKey | 'all' | 'auto'>(
    () => (initialRoomCode.trim() ? 'auto' : 'all'),
  );
  const [profileFilter, setProfileFilter] = useState<RoomProfile | 'all'>(
    'all',
  );
  const [conflictsOnly, setConflictsOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newRoomOpen, setNewRoomOpen] = useState(false);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedError, setSeedError] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<FieldPhotoAttachment | null>(
    null,
  );
  const [photoBusyKey, setPhotoBusyKey] = useState<string | null>(null);
  const [driveSyncBusy, setDriveSyncBusy] = useState(false);
  const [driveSyncNotice, setDriveSyncNotice] = useState('');
  const [photoUploadError, setPhotoUploadError] = useState('');

  // Room Catalog JSON Export / Import state
  const catalogFileInputRef = useRef<HTMLInputElement | null>(null);
  const scrolledDeepLinkRef = useRef(false);
  const [pendingCatalogImport, setPendingCatalogImport] =
    useState<PendingCatalogImport | null>(null);
  const [catalogImportBusy, setCatalogImportBusy] = useState(false);
  const [catalogImportError, setCatalogImportError] = useState('');
  const [catalogNotice, setCatalogNotice] = useState('');

  // Inline technical specifications editor state
  const [editingSpecsRoomCode, setEditingSpecsRoomCode] = useState<
    string | null
  >(null);
  const [specsDraft, setSpecsDraft] = useState<RoomSpecs | null>(null);
  const [specsSavedNotice, setSpecsSavedNotice] = useState<{
    code: string;
    text: string;
  } | null>(null);

  // New room form state
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomFloor, setRoomFloor] = useState<string>(FLOOR_PRESETS[1]);
  const [roomArea, setRoomArea] = useState('');
  const [roomProfile, setRoomProfile] = useState<RoomProfile>('wet-production');
  const [roomRecordNo, setRoomRecordNo] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  // Punch list quick-add form state
  const [punchPhase, setPunchPhase] = useState<RoomPhaseNumber>(2);
  const [punchDescription, setPunchDescription] = useState('');
  const [punchOwner, setPunchOwner] = useState('');
  const [punchDueDate, setPunchDueDate] = useState('');
  const [punchSyncToKanban, setPunchSyncToKanban] = useState(true);
  const [punchSubmitBusy, setPunchSubmitBusy] = useState(false);
  const [punchSyncBusyId, setPunchSyncBusyId] = useState<string | null>(null);
  const [bulkPunchSyncBusy, setBulkPunchSyncBusy] = useState(false);
  const [punchSyncNotice, setPunchSyncNotice] = useState('');
  const [punchError, setPunchError] = useState('');
  const [punchNoteDrafts, setPunchNoteDrafts] = useState<
    Record<string, string>
  >({});

  const readOnly = isLive && (!canEdit || !roomTableReady);
  const canImportCatalog = canEdit && roomTableReady;
  const canEditSpecs = canEdit && (!isLive || roomTableReady);
  const unsyncedOpenPunches = findUnsyncedOpenRoomPunches(rooms, confirmations);
  const effectiveCanFastTrack =
    !readOnly &&
    (canFastTrack ??
      canActorFastTrackHandover({
        isLive,
        canEdit,
        actorEmail,
      }));

  const existingCodes = new Set(
    rooms.map((room) => room.code.trim().toUpperCase()),
  );
  const missingCatalogRooms = catalogRooms.filter(
    (room) => !existingCodes.has(room.code.trim().toUpperCase()),
  );

  const floorCounts = new Map<string, number>();
  const profileCounts = new Map<string, number>();
  const roomApprovalMap = new Map<
    string,
    ReturnType<typeof analyzeRoomApprovals>
  >();
  let roomsWithConflictsCount = 0;

  for (const room of rooms) {
    const specs = resolveSpecs(room);
    const fk = specs.floorKey || inferFloorKey(room.floor);
    if (fk) floorCounts.set(fk, (floorCounts.get(fk) ?? 0) + 1);
    profileCounts.set(
      specs.profile,
      (profileCounts.get(specs.profile) ?? 0) + 1,
    );
    const approvalSummary = analyzeRoomApprovals(room);
    roomApprovalMap.set(room.code, approvalSummary);
    if (approvalSummary.hasConflict) {
      roomsWithConflictsCount += 1;
    }
  }

  const trimmedInitialRoomCode = initialRoomCode.trim();
  const initialMatchedRoom = trimmedInitialRoomCode
    ? resolveRoomByCode(rooms, trimmedInitialRoomCode)
    : null;
  const initialMatchedFloorKey: RoomFloorKey = initialMatchedRoom
    ? resolveSpecs(initialMatchedRoom).floorKey ||
      inferFloorKey(initialMatchedRoom.floor)
    : '';
  const effectiveFloorFilter: RoomFloorKey | 'all' =
    floorFilter === 'auto' ? initialMatchedFloorKey || 'all' : floorFilter;
  const deepLinkMissing = Boolean(
    trimmedInitialRoomCode && rooms.length > 0 && !initialMatchedRoom,
  );

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr-TR');
  const filteredRooms = rooms.filter((room) => {
    const specs = resolveSpecs(room);
    const fk = specs.floorKey || inferFloorKey(room.floor);
    if (effectiveFloorFilter !== 'all' && fk !== effectiveFloorFilter)
      return false;
    if (profileFilter !== 'all' && specs.profile !== profileFilter) {
      return false;
    }
    if (conflictsOnly && !roomApprovalMap.get(room.code)?.hasConflict) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      room.code,
      room.name,
      room.floor,
      room.regime,
      ROOM_PROFILE_META[specs.profile].label,
      specs.floorFinish,
      specs.wallFinish,
      specs.climateTarget,
      specs.mepSummary,
      specs.fireClass,
    ]
      .join(' ')
      .toLocaleLowerCase('tr-TR');
    return haystack.includes(normalizedQuery);
  });

  const activeRoom =
    resolveRoomByCode(filteredRooms, selectedCode) ??
    resolveRoomByCode(rooms, selectedCode) ??
    filteredRooms[0] ??
    rooms[0] ??
    null;

  useEffect(() => {
    if (
      !trimmedInitialRoomCode ||
      !initialMatchedRoom ||
      scrolledDeepLinkRef.current
    ) {
      return;
    }
    scrolledDeepLinkRef.current = true;
    const frameId = requestAnimationFrame(() => {
      document
        .getElementById('printable-handover-sheet')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [trimmedInitialRoomCode, initialMatchedRoom]);

  const activeSpecs = activeRoom ? resolveSpecs(activeRoom) : null;
  const activeProgress = activeRoom ? computeRoomProgress(activeRoom) : null;
  const activePhotoStats = activeRoom
    ? collectRoomPhotoStats(activeRoom)
    : null;
  const isEditingSpecs = Boolean(
    canEditSpecs &&
    activeRoom &&
    specsDraft &&
    editingSpecsRoomCode === activeRoom.code,
  );
  const visiblePhases =
    phaseFilter === 'all'
      ? ROOM_PHASES
      : ROOM_PHASES.filter((phase) => phase.number === phaseFilter);

  function openNewRoomForm() {
    setRoomCode(nextRoomCode(rooms));
    setRoomName('');
    setRoomArea('');
    setRoomRecordNo('');
    setCreateError('');
    setNewRoomOpen((current) => !current);
  }

  async function handleSeedCatalog() {
    if (!onSeedCatalogRooms || !missingCatalogRooms.length || seedBusy) return;
    setSeedBusy(true);
    setSeedError('');
    try {
      await onSeedCatalogRooms(missingCatalogRooms);
    } catch (cause) {
      setSeedError(
        cause instanceof Error
          ? cause.message
          : 'Örnek mahal paketi aktarılamadı.',
      );
    } finally {
      setSeedBusy(false);
    }
  }

  function handleExportRoomCatalog() {
    if (rooms.length === 0) return;
    const jsonContent = serializeRoomCatalogManifest(rooms);
    const blob = new Blob([jsonContent], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mahal-katalogu-${todayIsoDate()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setCatalogImportError('');
    setCatalogNotice(
      `${rooms.length} mahal teknik özellikleriyle (specs) birlikte JSON olarak dışa aktarıldı.`,
    );
  }

  async function handleCatalogFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canImportCatalog) return;
    setCatalogImportError('');
    setCatalogNotice('');
    try {
      const rawText = await file.text();
      const parsed = parseRoomCatalogManifest(rawText);
      let newCount = 0;
      let updatedCount = 0;
      for (const room of parsed.rooms) {
        if (existingCodes.has(room.code.trim().toUpperCase())) {
          updatedCount += 1;
        } else {
          newCount += 1;
        }
      }
      setPendingCatalogImport({
        fileName: file.name,
        rooms: parsed.rooms,
        newCount,
        updatedCount,
        errors: parsed.errors,
        warnings: parsed.warnings,
      });
    } catch (cause) {
      setPendingCatalogImport(null);
      setCatalogImportError(
        cause instanceof Error ? cause.message : 'JSON kataloğu okunamadı.',
      );
    }
  }

  async function handleConfirmCatalogImport() {
    if (
      !pendingCatalogImport ||
      pendingCatalogImport.rooms.length === 0 ||
      !canImportCatalog ||
      catalogImportBusy
    ) {
      return;
    }
    setCatalogImportBusy(true);
    setCatalogImportError('');
    setCatalogNotice('');
    try {
      let created = 0;
      let updated = 0;
      if (onImportRoomCatalog) {
        const result = await onImportRoomCatalog(pendingCatalogImport.rooms);
        created = result.created;
        updated = result.updated;
      } else {
        const existingByCode = new Map(
          rooms.map((room) => [room.code.trim().toUpperCase(), room]),
        );
        for (const incoming of pendingCatalogImport.rooms) {
          const existing = existingByCode.get(
            incoming.code.trim().toUpperCase(),
          );
          if (existing) {
            onUpdateRoom(
              mergeRoomHandoverConflict(existing, {
                ...incoming,
                code: existing.code,
                recordNo: existing.recordNo?.trim() || incoming.recordNo,
              }),
            );
            updated += 1;
          } else {
            await onCreateRoom(incoming);
            created += 1;
          }
        }
      }
      if (!selectedCode && pendingCatalogImport.rooms[0]) {
        setSelectedCode(pendingCatalogImport.rooms[0].code);
      }
      setPendingCatalogImport(null);
      setCatalogNotice(
        `Katalog içe aktarıldı: ${created} yeni mahal eklendi, ${updated} mevcut mahal güncellendi. Mevcut kontrol listeleri, onaylar ve eksikler korundu.`,
      );
    } catch (cause) {
      setCatalogImportError(
        cause instanceof Error
          ? cause.message
          : 'Mahal kataloğu içe aktarılamadı.',
      );
    } finally {
      setCatalogImportBusy(false);
    }
  }

  function handleToggleEditSpecs() {
    if (!activeRoom || !activeSpecs || !canEditSpecs) return;
    if (editingSpecsRoomCode === activeRoom.code) {
      setEditingSpecsRoomCode(null);
      setSpecsDraft(null);
      return;
    }
    setSpecsDraft({ ...activeSpecs });
    setEditingSpecsRoomCode(activeRoom.code);
    setSpecsSavedNotice(null);
  }

  function handleApplyProfileDefaultsToDraft() {
    if (!activeRoom || !specsDraft) return;
    setSpecsDraft(defaultRoomSpecs(specsDraft.profile, activeRoom.floor));
  }

  function handleSaveSpecsSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeRoom || !activeSpecs || !specsDraft || !canEditSpecs) return;
    const fallback = defaultRoomSpecs(specsDraft.profile, activeRoom.floor);
    const nextSpecs: RoomSpecs = {
      profile: specsDraft.profile,
      floorKey: specsDraft.floorKey || inferFloorKey(activeRoom.floor),
      floorFinish: specsDraft.floorFinish.trim() || fallback.floorFinish,
      wallFinish: specsDraft.wallFinish.trim() || fallback.wallFinish,
      ceilingFinish: specsDraft.ceilingFinish.trim() || fallback.ceilingFinish,
      climateTarget: specsDraft.climateTarget.trim() || fallback.climateTarget,
      humidityTarget:
        specsDraft.humidityTarget.trim() || fallback.humidityTarget,
      beamClearHeight:
        specsDraft.beamClearHeight.trim() || fallback.beamClearHeight,
      mepSummary: specsDraft.mepSummary.trim() || fallback.mepSummary,
      fireClass: specsDraft.fireClass.trim() || fallback.fireClass,
    };
    const nextRegime =
      nextSpecs.profile !== activeSpecs.profile
        ? ROOM_PROFILE_META[nextSpecs.profile].regime
        : activeRoom.regime;
    onUpdateRoom({
      ...activeRoom,
      regime: nextRegime,
      specs: nextSpecs,
      updatedAt: new Date().toISOString(),
    });
    setEditingSpecsRoomCode(null);
    setSpecsDraft(null);
    setSpecsSavedNotice({
      code: activeRoom.code,
      text: `${activeRoom.code} teknik özellikleri güncellendi.`,
    });
  }

  async function handleCreateRoomSubmit(
    event: SyntheticEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (readOnly) return;
    const cleanCode = roomCode.trim();
    const cleanName = roomName.trim();
    if (!cleanCode || !cleanName) {
      setCreateError('Mahal kodu ve mahal adı zorunludur.');
      return;
    }
    const duplicate = rooms.some(
      (item) =>
        item.code.trim().toLocaleUpperCase('tr-TR') ===
        cleanCode.toLocaleUpperCase('tr-TR'),
    );
    if (duplicate) {
      setCreateError(`${cleanCode} mahal kodu zaten kayıtlı.`);
      return;
    }
    const parsedArea = roomArea.trim()
      ? Number(roomArea.replace(',', '.'))
      : null;
    if (
      parsedArea !== null &&
      (!Number.isFinite(parsedArea) || parsedArea <= 0)
    ) {
      setCreateError('Alan (m²) geçerli bir pozitif sayı olmalıdır.');
      return;
    }

    const profileMeta = ROOM_PROFILE_META[roomProfile];
    const newRoom = createDefaultRoomHandover({
      code: cleanCode,
      name: cleanName,
      floor: roomFloor.trim(),
      areaSqm: parsedArea,
      regime: profileMeta.regime,
      profile: roomProfile,
      recordNo: roomRecordNo.trim() || undefined,
    });

    setCreateBusy(true);
    setCreateError('');
    try {
      await onCreateRoom(newRoom);
      setSelectedCode(newRoom.code);
      setNewRoomOpen(false);
    } catch (cause) {
      setCreateError(
        cause instanceof Error ? cause.message : 'Mahal kaydı oluşturulamadı.',
      );
    } finally {
      setCreateBusy(false);
    }
  }

  function updateCheckItem(
    itemCode: string,
    patch: Partial<Pick<RoomCheckItem, 'status' | 'note' | 'photos'>>,
  ) {
    if (!activeRoom || readOnly) return;
    const today = todayIsoDate();
    const nextRoom: RoomHandover = {
      ...activeRoom,
      checklist: activeRoom.checklist.map((item) =>
        item.code === itemCode
          ? {
              ...item,
              ...patch,
              checkedBy:
                patch.status !== undefined
                  ? patch.status === 'Bekliyor'
                    ? ''
                    : actorLabel
                  : item.checkedBy,
              checkedAt:
                patch.status !== undefined
                  ? patch.status === 'Bekliyor'
                    ? null
                    : today
                  : item.checkedAt,
            }
          : item,
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpdateRoom(nextRoom);
  }

  async function handleCheckPhotoUpload(
    item: RoomCheckItem,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || !activeRoom || readOnly) return;
    const existing = Array.isArray(item.photos) ? item.photos : [];
    const slots = MAX_PHOTOS_PER_ENTRY - existing.length;
    if (slots <= 0) {
      setPhotoUploadError(
        `Her kontrol maddesine en fazla ${MAX_PHOTOS_PER_ENTRY} fotoğraf eklenebilir.`,
      );
      return;
    }
    const specs = resolveSpecs(activeRoom);
    const floorFolder = buildRoomDriveFloorFolder(
      specs.floorKey,
      activeRoom.floor,
    );
    const entityCode = buildRoomDriveFolderName(
      activeRoom.code,
      activeRoom.name,
    );
    setPhotoUploadError('');
    setDriveSyncNotice('');
    setPhotoBusyKey(`chk-${item.code}`);
    try {
      const added: FieldPhotoAttachment[] = [];
      for (const file of files.slice(0, slots)) {
        const attachment = await prepareFieldPhotoAttachment(
          file,
          {
            category: 'rooms',
            entityCode,
            floorFolder,
            roomName: activeRoom.name,
            discipline: `Kontrol-${item.code}`,
            actor: actorLabel || 'Proje Ekibi',
            caption: `${activeRoom.code} · Kontrol ${item.code} · ${file.name}`,
          },
          'chk-photo',
        );
        added.push(attachment);
      }
      updateCheckItem(item.code, {
        photos: [...existing, ...added].slice(0, MAX_PHOTOS_PER_ENTRY),
      });
      const failed = added.find((photo) => photo.driveStatus === 'failed');
      if (failed) {
        setPhotoUploadError(
          `Fotoğraf mahale kaydedildi ancak Google Drive'a gönderilemedi: ${failed.driveError || 'Köprü bağlantısını kontrol edin.'}`,
        );
      } else if (
        added.length > 0 &&
        added.every((photo) => photo.driveStatus === 'synced')
      ) {
        setDriveSyncNotice(
          `${added.length} fotoğraf Google Drive (${floorFolder}/${entityCode}) klasörüne kaydedildi.`,
        );
      }
    } catch (error) {
      setPhotoUploadError(
        error instanceof Error ? error.message : 'Fotoğraf eklenemedi.',
      );
    } finally {
      setPhotoBusyKey(null);
    }
  }

  function updateHandoverStage(
    stageCode: PhaseHandover['code'],
    patch: Partial<PhaseHandover>,
  ) {
    if (!activeRoom || readOnly) return;
    const targetStage = activeRoom.handovers.find(
      (stage) => stage.code === stageCode,
    );
    if (!targetStage) return;

    const today = todayIsoDate();
    const currentActorName = actorLabel.trim() || 'Proje Ekibi';
    const currentActorEmail = actorEmail.trim();
    const candidateStage: PhaseHandover = {
      ...targetStage,
      ...patch,
    };
    const candidateAnalysis = analyzeStageApprovals(candidateStage);

    let finalPatch: Partial<PhaseHandover> = { ...patch };

    if (patch.decision === 'Uygun' || patch.decision === 'Kesin Teslim') {
      const gate = canApproveHandover(activeRoom, candidateStage, {
        requireQuorum: true,
        allowPmFastTrack:
          effectiveCanFastTrack || Boolean(candidateStage.pmFastTrack),
      });
      if (!gate.allowed) return;

      if (
        effectiveCanFastTrack &&
        candidateAnalysis.distinctApproverCount < REQUIRED_DISTINCT_APPROVERS &&
        !candidateStage.pmFastTrack
      ) {
        const nowIso = new Date().toISOString();
        finalPatch = {
          ...finalPatch,
          pmFastTrack: true,
          pmFastTrackBy: currentActorName,
          pmFastTrackEmail: currentActorEmail,
          pmFastTrackAt: nowIso,
          pmFastTrackNote:
            finalPatch.pmFastTrackNote ||
            'Proje Yöneticisi yetkisiyle 3/3 onay beklenmeden faz geçişi verildi.',
          approver:
            finalPatch.approver !== undefined
              ? finalPatch.approver
              : targetStage.approver || `${currentActorName} (PY Hızlı Onay)`,
        };
      }
    } else if (
      patch.pmFastTrack === undefined &&
      targetStage.pmFastTrack &&
      (patch.decision === 'Bekliyor' || patch.decision === 'Eksikli')
    ) {
      finalPatch = {
        ...finalPatch,
        pmFastTrack: false,
        pmFastTrackBy: '',
        pmFastTrackEmail: '',
        pmFastTrackAt: null,
        pmFastTrackNote: '',
      };
    }

    const nextRoom: RoomHandover = {
      ...activeRoom,
      handovers: activeRoom.handovers.map((stage) =>
        stage.code === stageCode
          ? {
              ...stage,
              ...finalPatch,
              checkDate:
                finalPatch.checkDate !== undefined
                  ? finalPatch.checkDate
                  : finalPatch.decision &&
                      finalPatch.decision !== 'Bekliyor' &&
                      !stage.checkDate
                    ? today
                    : stage.checkDate,
              approver:
                finalPatch.approver !== undefined
                  ? finalPatch.approver
                  : finalPatch.decision &&
                      finalPatch.decision !== 'Bekliyor' &&
                      !stage.approver
                    ? actorLabel
                    : stage.approver,
            }
          : stage,
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpdateRoom(nextRoom);
  }

  function handleQuickFastTrackStage(stage: PhaseHandover) {
    if (!activeRoom || readOnly || !effectiveCanFastTrack) return;
    const gate = canApproveHandover(activeRoom, stage, {
      requireQuorum: true,
      allowPmFastTrack: true,
    });
    if (!gate.allowed) return;
    const nowIso = new Date().toISOString();
    const currentActorName = actorLabel.trim() || 'Proje Ekibi';
    const currentActorEmail = actorEmail.trim();
    const entries = getStageDisciplineApprovals(stage);
    const nextEntries = entries.map((entry) =>
      entry.role === 'project_manager' && entry.decision === 'Bekliyor'
        ? {
            ...entry,
            decision: 'Onaylandı' as const,
            approverName: currentActorName,
            approverEmail: currentActorEmail,
            updatedAt: nowIso,
            note:
              entry.note ||
              'Proje Yöneticisi hızlı faz geçiş onayı ile onaylandı.',
          }
        : entry,
    );
    updateHandoverStage(stage.code, {
      disciplineApprovals: nextEntries,
      pmFastTrack: true,
      pmFastTrackBy: currentActorName,
      pmFastTrackEmail: currentActorEmail,
      pmFastTrackAt: nowIso,
      pmFastTrackNote:
        'Proje Yöneticisi yetkisiyle 3/3 onay beklenmeden faz geçişi verildi.',
      decision: stage.code === '4-5' ? 'Kesin Teslim' : 'Uygun',
      checkDate: stage.checkDate || todayIsoDate(),
      approver: `${currentActorName} (PY Hızlı Onay)`,
    });
  }

  async function handleAddPunch(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeRoom || readOnly || punchSubmitBusy) return;
    const cleanDescription = punchDescription.trim();
    if (!cleanDescription) {
      setPunchError('Eksik / kusur açıklaması zorunludur.');
      return;
    }
    const basePunch: PunchItem = {
      id: `punch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      phase: punchPhase,
      description: cleanDescription,
      owner: punchOwner.trim() || 'İlgili taşeron',
      dueDate: punchDueDate.trim() || null,
      status: 'Açık',
      closingNote: '',
      createdAt: todayIsoDate(),
      photos: [],
    };
    setPunchError('');
    setPunchSyncNotice('');
    setPunchSubmitBusy(true);
    let linkedKanbanCode: string | undefined;
    let syncWarning = '';
    try {
      if (punchSyncToKanban && onCreateKanbanFromPunch) {
        try {
          const createdCode = await onCreateKanbanFromPunch(
            activeRoom,
            basePunch,
          );
          if (createdCode?.trim()) {
            linkedKanbanCode = createdCode.trim();
          }
        } catch (cause) {
          syncWarning =
            cause instanceof Error
              ? cause.message
              : 'Kanban kartı oluşturulamadı.';
        }
      }
      const newPunch: PunchItem = linkedKanbanCode
        ? { ...basePunch, linkedKanbanCode }
        : basePunch;
      onUpdateRoom({
        ...activeRoom,
        punchList: [...activeRoom.punchList, newPunch],
        updatedAt: new Date().toISOString(),
      });
      setPunchDescription('');
      setPunchOwner('');
      setPunchDueDate('');
      if (linkedKanbanCode) {
        setPunchSyncNotice(
          `Eksik mahale eklendi ve Kanban’da ${linkedKanbanCode} kartıyla çift yönlü bağlandı.`,
        );
      } else if (syncWarning) {
        setPunchError(
          `Eksik mahale kaydedildi ancak Kanban’a aktarılamadı: ${syncWarning}`,
        );
      }
    } finally {
      setPunchSubmitBusy(false);
    }
  }

  function updatePunchItem(
    punchId: string,
    patch: Partial<
      Pick<
        PunchItem,
        'status' | 'closingNote' | 'notes' | 'photos' | 'linkedKanbanCode'
      >
    >,
    options?: { syncKanban?: boolean },
  ) {
    if (!activeRoom || readOnly) return;
    const targetPunch = activeRoom.punchList.find(
      (punch) => punch.id === punchId,
    );
    const updatedRoom: RoomHandover = {
      ...activeRoom,
      punchList: activeRoom.punchList.map((punch) =>
        punch.id === punchId ? { ...punch, ...patch } : punch,
      ),
      updatedAt: new Date().toISOString(),
    };
    onUpdateRoom(updatedRoom);

    const shouldSync =
      options?.syncKanban ??
      (patch.status !== undefined ||
        patch.notes !== undefined ||
        patch.photos !== undefined);
    if (shouldSync && targetPunch && onSyncPunchUpdateToKanban) {
      const mergedPunch: PunchItem = { ...targetPunch, ...patch };
      void onSyncPunchUpdateToKanban(updatedRoom, mergedPunch, {
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.closingNote !== undefined
          ? { closingNote: patch.closingNote }
          : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.photos !== undefined ? { photos: patch.photos } : {}),
      });
    }
  }

  function handleAddPunchNote(punch: PunchItem) {
    if (!activeRoom || readOnly) return;
    const cleanText = (punchNoteDrafts[punch.id] ?? '').trim();
    if (!cleanText) return;
    const dateLabel = new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());
    const actor = actorLabel?.trim() || 'Saha Ekibi';
    const entry = `[${dateLabel} · ${actor}]: ${cleanText}`;
    const nextNotes = [...(punch.notes ?? []), entry];
    updatePunchItem(
      punch.id,
      { notes: nextNotes },
      { syncKanban: true },
    );
    setPunchNoteDrafts((prev) => ({ ...prev, [punch.id]: '' }));
  }

  async function handlePushSinglePunchToKanban(punch: PunchItem) {
    if (
      !activeRoom ||
      readOnly ||
      !onCreateKanbanFromPunch ||
      punchSyncBusyId
    ) {
      return;
    }
    setPunchError('');
    setPunchSyncNotice('');
    setPunchSyncBusyId(punch.id);
    try {
      const createdCode = await onCreateKanbanFromPunch(activeRoom, punch);
      if (createdCode?.trim()) {
        updatePunchItem(
          punch.id,
          { linkedKanbanCode: createdCode.trim() },
          { syncKanban: false },
        );
        setPunchSyncNotice(
          `${activeRoom.code} eksiği Kanban’da ${createdCode.trim()} kartıyla bağlandı.`,
        );
      }
    } catch (cause) {
      setPunchError(
        cause instanceof Error
          ? cause.message
          : 'Eksik Kanban panosuna aktarılamadı.',
      );
    } finally {
      setPunchSyncBusyId(null);
    }
  }

  async function handleBulkSyncOpenPunches() {
    if (readOnly || !onBulkSyncOpenPunchesToKanban || bulkPunchSyncBusy) return;
    setPunchError('');
    setPunchSyncNotice('');
    setBulkPunchSyncBusy(true);
    try {
      const result = await onBulkSyncOpenPunchesToKanban();
      setPunchSyncNotice(
        result.created > 0
          ? `${result.created} açık mahal eksiği (${result.updatedRooms} mahal) Kanban panosuna aktarıldı ve çift yönlü bağlandı.`
          : 'Tüm açık mahal eksikleri zaten Kanban panosuyla senkronize.',
      );
    } catch (cause) {
      setPunchError(
        cause instanceof Error
          ? cause.message
          : 'Açık eksikler Kanban’a aktarılamadı.',
      );
    } finally {
      setBulkPunchSyncBusy(false);
    }
  }

  async function handlePunchPhotoUpload(
    punch: PunchItem,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || !activeRoom || readOnly) return;
    const existing = Array.isArray(punch.photos) ? punch.photos : [];
    const slots = MAX_PHOTOS_PER_ENTRY - existing.length;
    if (slots <= 0) {
      setPhotoUploadError(
        `Her eksik kaydına en fazla ${MAX_PHOTOS_PER_ENTRY} fotoğraf eklenebilir.`,
      );
      return;
    }
    const specs = resolveSpecs(activeRoom);
    const floorFolder = buildRoomDriveFloorFolder(
      specs.floorKey,
      activeRoom.floor,
    );
    const entityCode = buildRoomDriveFolderName(
      activeRoom.code,
      activeRoom.name,
    );
    setPhotoUploadError('');
    setDriveSyncNotice('');
    setPhotoBusyKey(`punch-${punch.id}`);
    try {
      const added: FieldPhotoAttachment[] = [];
      for (const file of files.slice(0, slots)) {
        const attachment = await prepareFieldPhotoAttachment(
          file,
          {
            category: 'rooms',
            entityCode,
            floorFolder,
            roomName: activeRoom.name,
            discipline: `Eksik-Faz${punch.phase}`,
            actor: actorLabel || 'Proje Ekibi',
            caption: `${activeRoom.code} · Faz ${punch.phase} Eksik · ${file.name}`,
          },
          'punch-photo',
        );
        added.push(attachment);
      }
      updatePunchItem(punch.id, {
        photos: [...existing, ...added].slice(0, MAX_PHOTOS_PER_ENTRY),
      });
      const failed = added.find((photo) => photo.driveStatus === 'failed');
      if (failed) {
        setPhotoUploadError(
          `Fotoğraf mahale kaydedildi ancak Google Drive'a gönderilemedi: ${failed.driveError || 'Köprü bağlantısını kontrol edin.'}`,
        );
      } else if (
        added.length > 0 &&
        added.every((photo) => photo.driveStatus === 'synced')
      ) {
        setDriveSyncNotice(
          `${added.length} fotoğraf Google Drive (${floorFolder}/${entityCode}) klasörüne kaydedildi.`,
        );
      }
    } catch (error) {
      setPhotoUploadError(
        error instanceof Error ? error.message : 'Fotoğraf eklenemedi.',
      );
    } finally {
      setPhotoBusyKey(null);
    }
  }

  async function handleSyncRoomPhotosToDrive() {
    if (!activeRoom || readOnly || driveSyncBusy) return;
    if (!isDriveBridgeConfigured()) {
      setPhotoUploadError('Google Drive köprüsü henüz yapılandırılmadı.');
      return;
    }

    const specs = resolveSpecs(activeRoom);
    const floorFolder = buildRoomDriveFloorFolder(
      specs.floorKey,
      activeRoom.floor,
    );
    const entityCode = buildRoomDriveFolderName(
      activeRoom.code,
      activeRoom.name,
    );

    setDriveSyncBusy(true);
    setPhotoUploadError('');
    setDriveSyncNotice('');

    let syncedCount = 0;
    let failedCount = 0;
    let firstError = '';

    async function syncPhoto(
      photo: FieldPhotoAttachment,
      discipline: string,
    ): Promise<FieldPhotoAttachment> {
      if (photo.driveStatus === 'synced' && photo.driveUrl) {
        return photo;
      }
      const retried = await retryPhotoDriveUpload(photo, {
        category: 'rooms',
        entityCode,
        floorFolder,
        roomName: activeRoom!.name,
        discipline,
        actor: photo.addedBy || actorLabel || 'Proje Ekibi',
        caption: photo.caption || `${activeRoom!.code} · ${discipline}`,
      });
      if (retried.driveStatus === 'synced' && retried.driveUrl) {
        syncedCount += 1;
      } else {
        failedCount += 1;
        if (!firstError && retried.driveError) {
          firstError = retried.driveError;
        }
      }
      return retried;
    }

    try {
      const nextChecklist: RoomCheckItem[] = [];
      for (const item of activeRoom.checklist) {
        if (!Array.isArray(item.photos) || item.photos.length === 0) {
          nextChecklist.push(item);
          continue;
        }
        const nextPhotos: FieldPhotoAttachment[] = [];
        for (const photo of item.photos) {
          nextPhotos.push(await syncPhoto(photo, `Kontrol-${item.code}`));
        }
        nextChecklist.push({ ...item, photos: nextPhotos });
      }

      const nextPunchList: PunchItem[] = [];
      for (const punch of activeRoom.punchList) {
        if (!Array.isArray(punch.photos) || punch.photos.length === 0) {
          nextPunchList.push(punch);
          continue;
        }
        const nextPhotos: FieldPhotoAttachment[] = [];
        for (const photo of punch.photos) {
          nextPhotos.push(await syncPhoto(photo, `Eksik-Faz${punch.phase}`));
        }
        nextPunchList.push({ ...punch, photos: nextPhotos });
      }

      const nextHandovers: PhaseHandover[] = [];
      for (const stage of activeRoom.handovers) {
        const nextApprovals = [];
        for (const entry of stage.disciplineApprovals ?? []) {
          if (!Array.isArray(entry.photos) || entry.photos.length === 0) {
            nextApprovals.push(entry);
            continue;
          }
          const nextPhotos: FieldPhotoAttachment[] = [];
          for (const photo of entry.photos) {
            nextPhotos.push(await syncPhoto(photo, `Onay-${entry.role}`));
          }
          nextApprovals.push({ ...entry, photos: nextPhotos });
        }

        const nextNotes = [];
        for (const note of stage.approvalNotes ?? []) {
          if (!Array.isArray(note.photos) || note.photos.length === 0) {
            nextNotes.push(note);
            continue;
          }
          const nextPhotos: FieldPhotoAttachment[] = [];
          for (const photo of note.photos) {
            nextPhotos.push(await syncPhoto(photo, `Not-${note.role}`));
          }
          nextNotes.push({ ...note, photos: nextPhotos });
        }

        nextHandovers.push({
          ...stage,
          disciplineApprovals: nextApprovals,
          approvalNotes: nextNotes,
        });
      }

      if (syncedCount > 0 || failedCount > 0) {
        onUpdateRoom({
          ...activeRoom,
          checklist: nextChecklist,
          punchList: nextPunchList,
          handovers: nextHandovers,
          updatedAt: new Date().toISOString(),
        });
      }

      if (syncedCount > 0 && failedCount === 0) {
        setDriveSyncNotice(
          `${syncedCount} fotoğraf Google Drive (${floorFolder}/${entityCode}) klasörüne aktarıldı.`,
        );
      } else if (failedCount > 0) {
        setPhotoUploadError(
          syncedCount > 0
            ? `${syncedCount} fotoğraf Drive'a aktarıldı, ${failedCount} fotoğraf başarısız oldu: ${firstError || 'Apps Script / ağ ayarını kontrol edin.'}`
            : `Fotoğraflar Drive'a aktarılamadı: ${firstError || 'Apps Script / ağ ayarını kontrol edin.'}`,
        );
      } else {
        setDriveSyncNotice('Bu mahalin tüm fotoğrafları Drive ile senkron.');
      }
    } finally {
      setDriveSyncBusy(false);
    }
  }

  function prefillPunchFromCheck(item: RoomCheckItem) {
    setPunchPhase(item.phase);
    setPunchDescription(
      `${item.code} – ${item.title}${item.note ? ` (${item.note})` : ''}`,
    );
    setPunchError('');
    const punchSection = document.getElementById('room-punch-list-form');
    punchSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Şantiye Kalite Kontrol (QA/QC)"
          title="Mahal Bazlı 5 Fazlı Kontrol Listesi & Devir-Teslim Tutanağı"
          detail="Hold-Point kilitli faz geçişleri, punch list takibi ve sahada PDF yazdırılabilir teslim tutanağı."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={rooms.length === 0}
            onClick={handleExportRoomCatalog}
            className="border-[#d2ddda] bg-white text-[#2f564b]"
          >
            <Download className="h-4 w-4" /> Katalog JSON Dışa Aktar
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!canImportCatalog || catalogImportBusy}
            onClick={() => catalogFileInputRef.current?.click()}
            className="border-[#d2ddda] bg-white text-[#2f564b]"
          >
            <Upload className="h-4 w-4" /> Katalog JSON İçe Aktar
          </Button>
          {canEdit && onOpenBimImport ? (
            <Button
              type="button"
              variant="outline"
              onClick={onOpenBimImport}
              className="border-[#b9dbc9] bg-[#eef8f3] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
            >
              <FileJson className="h-4 w-4" /> BIM Paketi İçe Aktar
            </Button>
          ) : null}
          <input
            ref={catalogFileInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Mahal kataloğu JSON dosyası seç"
            className="sr-only"
            onChange={(event) => void handleCatalogFileChange(event)}
          />
          {activeRoom ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="border-[#d2ddda] bg-white text-[#2f564b]"
                onClick={() => {
                  setQrModalTitle(`${activeRoom.code} · Kapı QR Etiketi`);
                  setQrModalRooms([activeRoom]);
                }}
              >
                <QrCode className="h-4 w-4" /> Kapı QR
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-[#d2ddda] bg-white text-[#2f564b]"
                onClick={() => {
                  const batch = sortRoomsByFloorAndCode(filteredRooms);
                  setQrModalTitle(
                    `Toplu Kapı QR Etiketleri (${batch.length} mahal)`,
                  );
                  setQrModalRooms(batch);
                }}
              >
                <QrCode className="h-4 w-4" /> Toplu QR ({filteredRooms.length}
                )
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-[#d2ddda] bg-white text-[#355b50]"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" /> Yazdır / PDF
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            disabled={readOnly}
            onClick={openNewRoomForm}
            className="bg-[#236b58] text-white hover:bg-[#1d594a]"
          >
            <Plus className="h-4 w-4" />{' '}
            {newRoomOpen ? 'Formu kapat' : 'Yeni mahal'}
          </Button>
        </div>
      </div>

      {catalogNotice ? (
        <output className="no-print flex items-center justify-between gap-3 rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2.5 text-xs font-semibold text-[#1f5c4a]">
          <span>{catalogNotice}</span>
          <button
            type="button"
            onClick={() => setCatalogNotice('')}
            aria-label="Bildirimi kapat"
            className="shrink-0 rounded-md p-1 text-[#2f6653] hover:bg-[#d8efe3]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </output>
      ) : null}

      {catalogImportError ? (
        <p
          role="alert"
          className="no-print flex items-center justify-between gap-3 rounded-xl border border-[#e8b4aa] bg-[#fff0ed] px-4 py-2.5 text-xs font-semibold text-[#9f3124]"
        >
          <span>{catalogImportError}</span>
          <button
            type="button"
            onClick={() => setCatalogImportError('')}
            aria-label="Hata mesajını kapat"
            className="shrink-0 rounded-md p-1 text-[#9f3124] hover:bg-[#fde2dc]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </p>
      ) : null}

      {pendingCatalogImport ? (
        <section
          aria-label="Mahal kataloğu içe aktarma önizlemesi"
          className="no-print space-y-3 rounded-xl border border-[#b9decb] bg-[#f2faf6] p-4 shadow-[0_6px_24px_rgba(36,61,54,.05)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-2 text-xs font-bold text-[#1f5c4a]">
                <Upload className="h-4 w-4 shrink-0" />
                Katalog İçe Aktarma Önizlemesi ·{' '}
                <span className="truncate font-mono text-[11px]">
                  {pendingCatalogImport.fileName}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded-full border border-[#b9decb] bg-white px-2.5 py-0.5 font-bold text-[#1f5c4a]">
                  +{pendingCatalogImport.newCount} yeni mahal
                </span>
                <span className="rounded-full border border-[#d6e4dd] bg-white px-2.5 py-0.5 font-bold text-[#3a6457]">
                  {pendingCatalogImport.updatedCount} güncellenecek mahal
                </span>
                <span className="text-[#4a6a60]">
                  (Toplam {pendingCatalogImport.rooms.length} geçerli kayıt)
                </span>
              </div>
              <p className="text-[11px] text-[#3f6257]">
                Mevcut mahallerin 5 fazlı kontrol listeleri, faz devir onayları,
                fotoğrafları ve Punch List kayıtları korunur; yalnızca mahal
                bilgileri ve teknik özellikleri (specs) kayıpsız birleştirilir.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={catalogImportBusy}
                onClick={() => setPendingCatalogImport(null)}
                className="border-[#cadad3] bg-white text-[#415f55]"
              >
                İptal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={
                  catalogImportBusy ||
                  pendingCatalogImport.rooms.length === 0 ||
                  !canImportCatalog
                }
                onClick={() => void handleConfirmCatalogImport()}
                className="bg-[#236b58] text-white hover:bg-[#1d594a]"
              >
                <Check className="h-3.5 w-3.5" />{' '}
                {catalogImportBusy
                  ? 'Aktarılıyor…'
                  : `${pendingCatalogImport.rooms.length} Mahali İçe Aktar`}
              </Button>
            </div>
          </div>

          {pendingCatalogImport.warnings.length > 0 ? (
            <div className="rounded-lg border border-[#efd19d] bg-[#fff8e8] px-3 py-2 text-[11px] text-[#8d5d16]">
              <p className="font-bold">
                Uyarılar ({pendingCatalogImport.warnings.length}):
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingCatalogImport.warnings.slice(0, 3).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
                {pendingCatalogImport.warnings.length > 3 ? (
                  <li>
                    …ve {pendingCatalogImport.warnings.length - 3} ek uyarı
                    daha.
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}

          {pendingCatalogImport.errors.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-[#e8b4aa] bg-[#fff0ed] px-3 py-2 text-[11px] text-[#9f3124]"
            >
              <p className="font-bold">
                Geçersiz / Atlanan Satırlar (
                {pendingCatalogImport.errors.length}
                ):
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingCatalogImport.errors.slice(0, 5).map((err) => (
                  <li key={err}>{err}</li>
                ))}
                {pendingCatalogImport.errors.length > 5 ? (
                  <li>
                    …ve {pendingCatalogImport.errors.length - 5} ek hata daha.
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {isLive && !canEdit ? (
        <output className="no-print flex items-center gap-2.5 rounded-xl border border-[#efd19d] bg-[#fff5df] px-4 py-3 text-xs text-[#9a681e]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Canlı mahal tutanaklarını görüntülemek, işaretlemek ve Supabase’e
            kaydetmek için düzenleyici Google hesabıyla giriş yapın.
            {rooms.length > 0
              ? ` Mevcut görünümde ${rooms.length} mahal listeleniyor.`
              : ''}
          </span>
        </output>
      ) : null}

      {isLive && canEdit && !roomTableReady ? (
        <output className="no-print flex items-center gap-2.5 rounded-xl border border-[#f0c9bd] bg-[#fff0eb] px-4 py-3 text-xs text-[#a4543d]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Canlı Supabase veritabanında <code>room_handovers</code> tablosu
            henüz kurulmamış. Kalıcı kayıt için Supabase SQL Editor’de güncel{' '}
            <code>supabase/schema.sql</code> dosyasını bir kez çalıştırın.
          </span>
        </output>
      ) : null}

      {isLive &&
      canEdit &&
      roomTableReady &&
      onSeedCatalogRooms &&
      catalogRooms.length > 0 &&
      missingCatalogRooms.length > 0 ? (
        <section
          aria-label="Örnek mahal paketini canlıya aktar"
          className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b9decb] bg-[#eef8f2] px-4 py-3.5"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-xs font-bold text-[#1f5c4a]">
              <Database className="h-4 w-4 shrink-0" />
              Örnek Proje Mahal Paketi Hazır ({catalogRooms.length} mahal · 5
              kat)
            </p>
            <p className="mt-0.5 text-[11px] text-[#456a5e]">
              Canlı Supabase tablosunda henüz bulunmayan{' '}
              <strong>{missingCatalogRooms.length} örnek mahal kartı</strong>{' '}
              (tüm standart katlar ve teknik profillerle) tek tıkla eklenir.
              Mevcut kayıtlar korunur.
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
            onClick={() => void handleSeedCatalog()}
            className="shrink-0 bg-[#236b58] text-white hover:bg-[#1d594a]"
          >
            <Database className="h-4 w-4" />{' '}
            {seedBusy
              ? 'Supabase’e aktarılıyor…'
              : `${missingCatalogRooms.length} Mahali Supabase’e Aktar`}
          </Button>
        </section>
      ) : null}

      {newRoomOpen ? (
        <section
          aria-label="Yeni mahal kaydı formu"
          className="no-print space-y-4 rounded-xl border border-[#cadfd4] bg-white p-5 shadow-[0_8px_30px_rgba(36,61,54,.05)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#263d38]">
                Yeni mahal kontrol kartı oluştur · {projectName}
              </h3>
              <p className="mt-0.5 text-xs text-[#71827b]">
                Seçilen teknik profile göre özelleştirilmiş 5 fazlı kontrol
                maddeleri ve 4 devir-teslim adımı otomatik eklenir.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={createBusy}
              onClick={() => setNewRoomOpen(false)}
            >
              Kapat
            </Button>
          </div>
          <form
            onSubmit={(event) => void handleCreateRoomSubmit(event)}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block text-xs font-semibold text-[#49665c]">
                Mahal kodu *
                <input
                  type="text"
                  required
                  disabled={createBusy}
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value)}
                  placeholder="PRJ/101/001"
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#49665c] sm:col-span-2">
                Mahal adı *
                <input
                  type="text"
                  required
                  disabled={createBusy}
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value)}
                  placeholder="Örn. Üretim Holü / Arşiv / -18°C Soğuk Depo"
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#49665c]">
                Teknik mahal profili
                <select
                  disabled={createBusy}
                  value={roomProfile}
                  onChange={(event) =>
                    setRoomProfile(event.target.value as RoomProfile)
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                >
                  {ROOM_PROFILES.map((profile) => (
                    <option key={profile} value={profile}>
                      {ROOM_PROFILE_META[profile].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-[#49665c]">
                Kat / Kot
                <select
                  disabled={createBusy}
                  value={roomFloor}
                  onChange={(event) => setRoomFloor(event.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                >
                  {FLOOR_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#49665c]">
                Mahal alanı (m²)
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={createBusy}
                  value={roomArea}
                  onChange={(event) => setRoomArea(event.target.value)}
                  placeholder="85.5"
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#49665c]">
                Tutanak no (opsiyonel)
                <input
                  type="text"
                  disabled={createBusy}
                  value={roomRecordNo}
                  onChange={(event) => setRoomRecordNo(event.target.value)}
                  placeholder="QA-101"
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                />
              </label>
            </div>
            <p className="rounded-lg bg-[#f6faf7] px-3 py-2 text-[11px] text-[#4b675d]">
              <strong>Varsayılan zemin:</strong>{' '}
              {ROOM_PROFILE_META[roomProfile].defaultFloorFinish}
            </p>
            {createError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {createError}
              </p>
            ) : null}
            <Button
              type="submit"
              disabled={createBusy}
              className="bg-[#236b58] text-white hover:bg-[#1d594a]"
            >
              {createBusy ? 'Oluşturuluyor…' : 'Mahal kartını oluştur'}
            </Button>
          </form>
        </section>
      ) : null}

      {/* Room Selector Bar */}
      <Card className="no-print border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
        <CardContent className="space-y-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#73817f]">
              Mahaller ({filteredRooms.length} / {rooms.length})
            </p>
            <div className="relative min-w-0 w-full flex-1 sm:w-auto sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#879993]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Kod, mahal, seramik, halı, MEP ara…"
                aria-label="Mahal ara"
                className="h-10 w-full rounded-lg border border-[#d6e1dc] bg-[#fafcfb] pl-8 pr-2.5 text-xs text-[#243a36] outline-none focus:border-[#4b8571] focus:bg-white sm:h-8"
              />
            </div>
          </div>

          {/* 5-Floor Tabs */}
          <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto rounded-lg bg-[#f3f6f4] p-1 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setFloorFilter('all')}
              aria-pressed={effectiveFloorFilter === 'all'}
              className={cn(
                'min-h-[36px] shrink-0 rounded-md px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                effectiveFloorFilter === 'all'
                  ? 'bg-white text-[#2d6c59] shadow-sm'
                  : 'text-[#7e8f89] hover:text-[#3e6256]',
              )}
            >
              Tüm Katlar ({rooms.length})
            </button>
            {ROOM_FLOOR_KEYS.map((fk) => {
              const count = floorCounts.get(fk) ?? 0;
              return (
                <button
                  key={fk}
                  type="button"
                  onClick={() => setFloorFilter(fk)}
                  aria-pressed={effectiveFloorFilter === fk}
                  className={cn(
                    'min-h-[36px] shrink-0 rounded-md px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                    effectiveFloorFilter === fk
                      ? 'bg-white text-[#2d6c59] shadow-sm'
                      : 'text-[#7e8f89] hover:text-[#3e6256]',
                  )}
                >
                  {ROOM_FLOOR_LABELS[fk]} ({count})
                </button>
              );
            })}
          </div>

          {/* 8 Technical Profile Filters + Conflict Filter */}
          <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-1 sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setConflictsOnly((current) => !current)}
              aria-pressed={conflictsOnly}
              className={cn(
                'inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                conflictsOnly
                  ? 'border-[#b73728] bg-[#b73728] text-white'
                  : roomsWithConflictsCount > 0
                    ? 'border-[#e8b4aa] bg-[#fff0ed] text-[#9f3124] hover:bg-[#ffe3dc]'
                    : 'border-[#dce6e1] bg-[#fbfdfb] text-[#556d65] hover:border-[#a7cbb9]',
              )}
            >
              <AlertTriangle className="h-3 w-3" />
              Çakışmalı Mahaller ({roomsWithConflictsCount})
            </button>
            <button
              type="button"
              onClick={() => setProfileFilter('all')}
              aria-pressed={profileFilter === 'all'}
              className={cn(
                'min-h-[36px] shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                profileFilter === 'all'
                  ? 'border-[#236b58] bg-[#236b58] text-white'
                  : 'border-[#dce6e1] bg-[#fbfdfb] text-[#556d65] hover:border-[#a7cbb9]',
              )}
            >
              Tüm Profiller
            </button>
            {ROOM_PROFILES.map((profile) => {
              const count = profileCounts.get(profile) ?? 0;
              if (count === 0) return null;
              return (
                <button
                  key={profile}
                  type="button"
                  onClick={() => setProfileFilter(profile)}
                  aria-pressed={profileFilter === profile}
                  className={cn(
                    'min-h-[36px] shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                    profileFilter === profile
                      ? 'border-[#236b58] bg-[#236b58] text-white'
                      : 'border-[#dce6e1] bg-[#fbfdfb] text-[#556d65] hover:border-[#a7cbb9]',
                  )}
                >
                  {ROOM_PROFILE_META[profile].shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {filteredRooms.length > 0 ? (
            <div className="grid max-h-[340px] min-w-0 grid-cols-1 gap-2.5 overflow-x-hidden overflow-y-auto pr-0.5 sm:max-h-[370px] sm:grid-cols-2 lg:grid-cols-3">
              {filteredRooms.map((room) => {
                const stats = computeRoomProgress(room);
                const specs = resolveSpecs(room);
                const roomApprovals = roomApprovalMap.get(room.code);
                const selected = activeRoom?.code === room.code;
                return (
                  <button
                    key={room.code}
                    type="button"
                    onClick={() => {
                      setSelectedCode(room.code);
                      if (
                        typeof window !== 'undefined' &&
                        window.innerWidth < 768
                      ) {
                        requestAnimationFrame(() => {
                          document
                            .getElementById('printable-handover-sheet')
                            ?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                        });
                      }
                    }}
                    className={cn(
                      'w-full min-w-0 max-w-full overflow-hidden rounded-xl border p-3 text-left transition',
                      selected
                        ? 'border-[#2d6c59] bg-[#f2f9f5] shadow-sm'
                        : roomApprovals?.hasConflict
                          ? 'border-[#e8b4aa] bg-[#fff8f6] hover:border-[#cf7d6f]'
                          : 'border-[#e4ece8] bg-[#fbfdfb] hover:border-[#b9d4c7]',
                    )}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-[10px] font-bold uppercase tracking-[0.06em] text-[#9a6b2b]">
                          {room.code} ·{' '}
                          {ROOM_PROFILE_META[specs.profile].shortLabel}
                        </span>
                        <p className="mt-0.5 truncate text-xs font-bold text-[#243a36]">
                          {room.name}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-[#5c726b]">
                          {specs.floorKey || room.floor || 'Kat belirtilmedi'}
                          {room.areaSqm ? ` · ${room.areaSqm} m²` : ''} ·{' '}
                          {specs.climateTarget}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <StatusPill label={stats.status} />
                        {roomApprovals?.hasConflict ? (
                          <StatusPill label="Çakışma Var" />
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <ProgressBar
                        value={stats.percent}
                        tone={stats.missingCount > 0 ? 'gold' : 'green'}
                      />
                    </div>
                    <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2 text-[10px] text-[#556d65]">
                      <span className="shrink-0">
                        {stats.completed}/{stats.applicable} uygun (%
                        {stats.percent})
                      </span>
                      <div className="flex min-w-0 items-center gap-2">
                        {roomApprovals && roomApprovals.totalPhotos > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#2b6b56]">
                            <ImageIcon className="h-2.5 w-2.5" />
                            {roomApprovals.totalPhotos}
                          </span>
                        ) : null}
                        {stats.openPunchCount > 0 ? (
                          <span className="shrink-0 font-bold text-[#a4543d]">
                            {stats.openPunchCount} açık eksik
                          </span>
                        ) : (
                          <span className="min-w-0 truncate text-[#627770]">
                            {specs.floorFinish.split('+')[0]?.trim()}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-[#647972]">
              {rooms.length === 0
                ? catalogRooms.length > 0
                  ? 'Canlı tabloda henüz mahal kaydı bulunmuyor. Yukarıdaki düğmeyle örnek mahal paketini aktarabilir, Katalog JSON İçe Aktar ile yükleyebilir veya yeni mahal kartı oluşturabilirsiniz.'
                  : 'Henüz mahal kaydı bulunmuyor. Katalog JSON İçe Aktar ile toplu mahal yükleyebilir veya Yeni mahal düğmesiyle yeni mahal kartı oluşturabilirsiniz.'
                : 'Seçili kat, profil veya arama filtresine uyan mahal bulunamadı.'}
            </p>
          )}
        </CardContent>
      </Card>

      {deepLinkMissing ? (
        <output className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8b4aa] bg-[#fff5f2] px-4 py-3 text-xs font-semibold text-[#9f3124]">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              QR / bağlantıda gelen{' '}
              <strong className="font-mono">{trimmedInitialRoomCode}</strong>{' '}
              mahal kodu aktif listede ({rooms.length} mahal) bulunamadı. Yanlış
              karta işlem yapmamak için üstteki arama kutusundan veya kat
              listesinden doğru mahali seçin.
            </span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFloorFilter('all');
              setProfileFilter('all');
              setConflictsOnly(false);
              setSearchQuery('');
            }}
            className="h-7 border-[#e8b4aa] bg-white text-[11px] font-bold text-[#9f3124] hover:bg-[#ffe8e2]"
          >
            Tüm Mahalleri Göster ({rooms.length})
          </Button>
        </output>
      ) : null}

      {activeRoom && activeProgress && activeSpecs ? (
        <div id="printable-handover-sheet" className="space-y-5">
          {trimmedInitialRoomCode &&
          initialMatchedRoom &&
          activeRoom.code === initialMatchedRoom.code ? (
            <output className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2 text-xs font-semibold text-[#1f5c4a]">
              <span className="flex items-center gap-2">
                <QrCode className="h-3.5 w-3.5 shrink-0" />
                <span>
                  QR / Doğrudan Bağlantı ile açıldı:{' '}
                  <strong className="font-mono">
                    {initialMatchedRoom.code}
                  </strong>{' '}
                  — {initialMatchedRoom.name}
                  {initialMatchedRoom.code.trim().toUpperCase() !==
                  trimmedInitialRoomCode.toUpperCase()
                    ? ` (${trimmedInitialRoomCode} eşleşmesi)`
                    : ''}
                </span>
              </span>
            </output>
          ) : null}
          {/* 1. Mahal Kimlik & Teknik Künye Kartı */}
          <Card className="print-card border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
            <CardHeader className="border-b border-[#edf1ef] px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a6b2b]">
                    {projectName} · Şantiye Kalite Kontrol (QA/QC)
                  </p>
                  <CardTitle className="mt-1 text-[18px] text-[#203230]">
                    {activeRoom.code} — {activeRoom.name}
                  </CardTitle>
                  <CardDescription className="mt-1 text-xs">
                    {ROOM_PROFILE_META[activeSpecs.profile].label} · Tutanak No:{' '}
                    {activeRoom.recordNo || activeRoom.code}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill label={activeProgress.status} />
                  {roomApprovalMap.get(activeRoom.code)?.hasConflict ? (
                    <StatusPill label="Çakışma Var" />
                  ) : null}
                  <Badge
                    variant="outline"
                    className="h-6 rounded-full border-[#d6e4dd] bg-[#f4faf6] px-2.5 text-[10px] font-bold text-[#356b57]"
                  >
                    %{activeProgress.percent} ({activeProgress.completed}/
                    {activeProgress.applicable})
                  </Badge>
                  {activePhotoStats?.firstDriveFolderUrl ||
                  DRIVE_ROOMS_ROOT_FOLDER_URL ? (
                    <a
                      href={
                        activePhotoStats?.firstDriveFolderUrl ||
                        DRIVE_ROOMS_ROOT_FOLDER_URL
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Google Drive klasörü: ${buildRoomDriveFloorFolder(activeSpecs.floorKey, activeRoom.floor)}/${buildRoomDriveFolderName(activeRoom.code, activeRoom.name)}`}
                      className="no-print inline-flex h-6 items-center gap-1 rounded-full border border-[#c8dfd3] bg-[#eef8f3] px-2.5 text-[10px] font-bold text-[#1f5c4a] transition hover:bg-[#dff1e8]"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Drive Klasörü
                    </a>
                  ) : null}
                  {!readOnly &&
                  isDriveBridgeConfigured() &&
                  activePhotoStats &&
                  activePhotoStats.unsynced > 0 ? (
                    <button
                      type="button"
                      disabled={driveSyncBusy}
                      onClick={() => void handleSyncRoomPhotosToDrive()}
                      className="no-print inline-flex h-6 items-center gap-1 rounded-full border border-[#edd39f] bg-[#fff5df] px-2.5 text-[10px] font-bold text-[#8b5b14] transition hover:bg-[#ffebc2] disabled:opacity-60"
                    >
                      <CloudUpload className="h-3 w-3" />
                      {driveSyncBusy
                        ? 'Aktarılıyor…'
                        : `Drive’a Aktar (${activePhotoStats.unsynced})`}
                    </button>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b9a95]">
                    Kat / Net Kiriş Altı
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#2b413d]">
                    {activeRoom.floor || 'Belirtilmedi'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#6d8079]">
                    {activeSpecs.beamClearHeight}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b9a95]">
                    Alan & İklim / Nem
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#2b413d]">
                    {activeRoom.areaSqm
                      ? `${activeRoom.areaSqm} m²`
                      : 'Belirtilmedi'}{' '}
                    · {activeSpecs.climateTarget}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#6d8079]">
                    Nem: {activeSpecs.humidityTarget}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b9a95]">
                    Mahal Sınıfı / Rejim
                  </span>
                  <p className="mt-1 text-xs font-semibold text-[#2b413d]">
                    {ROOM_PROFILE_META[activeSpecs.profile].label}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#6d8079]">
                    Rejim: {activeRoom.regime}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b9a95]">
                    Açık Punch / Eksik
                  </span>
                  <p
                    className={cn(
                      'mt-1 text-xs font-semibold',
                      activeProgress.openPunchCount > 0 ||
                        activeProgress.missingCount > 0
                        ? 'text-[#a4543d]'
                        : 'text-[#37734a]',
                    )}
                  >
                    {activeProgress.missingCount} kontrol eksiği ·{' '}
                    {activeProgress.openPunchCount} açık punch
                  </p>
                </div>
              </div>

              {/* Teknik Mahal Künyesi (Kaplamalar, MEP & Yangın) */}
              <div className="space-y-3 rounded-xl border border-[#e0ebe5] bg-[#f7fbf9] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#557067]">
                      Teknik Mahal Özellikleri (Künye)
                    </span>
                    {specsSavedNotice &&
                    specsSavedNotice.code === activeRoom.code ? (
                      <output className="no-print rounded-full border border-[#b9decb] bg-[#ebf8f1] px-2 py-0.5 text-[10px] font-semibold text-[#1f5c4a]">
                        {specsSavedNotice.text}
                      </output>
                    ) : null}
                  </div>
                  {canEditSpecs ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleToggleEditSpecs}
                      className="no-print h-7 border-[#cfe0d7] bg-white px-2.5 text-[11px] font-semibold text-[#2b5d4e] hover:bg-[#eef7f2]"
                    >
                      {isEditingSpecs ? (
                        <>
                          <X className="h-3.5 w-3.5" /> Düzenlemeyi Kapat
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3 w-3" /> Teknik Özellikleri
                          Düzenle
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>

                {isEditingSpecs && specsDraft ? (
                  <form
                    onSubmit={handleSaveSpecsSubmit}
                    className="no-print space-y-3 border-t border-[#dce8e1] pt-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Teknik Mahal Profili
                        <select
                          value={specsDraft.profile}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              profile: event.target.value as RoomProfile,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        >
                          {ROOM_PROFILES.map((profile) => (
                            <option key={profile} value={profile}>
                              {ROOM_PROFILE_META[profile].label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        İklim / Sıcaklık Hedefi
                        <input
                          type="text"
                          value={specsDraft.climateTarget}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              climateTarget: event.target.value,
                            })
                          }
                          placeholder="+22°C (±2)"
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Nem Hedefi
                        <input
                          type="text"
                          value={specsDraft.humidityTarget}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              humidityTarget: event.target.value,
                            })
                          }
                          placeholder="%40-%60 ARASI"
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Net Kiriş Altı Kotu
                        <input
                          type="text"
                          value={specsDraft.beamClearHeight}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              beamClearHeight: event.target.value,
                            })
                          }
                          placeholder="3,60 m net kiriş altı"
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Zemin Kaplaması
                        <input
                          type="text"
                          value={specsDraft.floorFinish}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              floorFinish: event.target.value,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Duvar Kaplaması
                        <input
                          type="text"
                          value={specsDraft.wallFinish}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              wallFinish: event.target.value,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Tavan Kaplaması
                        <input
                          type="text"
                          value={specsDraft.ceilingFinish}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              ceilingFinish: event.target.value,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-2">
                        MEP, FCU, DKP & Ekipman Koordinasyonu
                        <input
                          type="text"
                          value={specsDraft.mepSummary}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              mepSummary: event.target.value,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-[#49665c]">
                        Yangın Sınıfı & Kompartıman
                        <input
                          type="text"
                          value={specsDraft.fireClass}
                          onChange={(event) =>
                            setSpecsDraft({
                              ...specsDraft,
                              fireClass: event.target.value,
                            })
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleApplyProfileDefaultsToDraft}
                        className="h-8 border-[#d2ddda] bg-white text-[11px] text-[#3a5d52]"
                      >
                        Profil varsayılanlarını doldur
                      </Button>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingSpecsRoomCode(null);
                            setSpecsDraft(null);
                          }}
                          className="h-8 border-[#cadad3] bg-white text-xs text-[#415f55]"
                        >
                          İptal
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          className="h-8 bg-[#236b58] text-xs text-white hover:bg-[#1d594a]"
                        >
                          <Check className="h-3.5 w-3.5" /> Teknik Özellikleri
                          Kaydet
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6f857e]">
                        Zemin Kaplaması
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#223834]">
                        {activeSpecs.floorFinish}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6f857e]">
                        Duvar Kaplaması
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#223834]">
                        {activeSpecs.wallFinish}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6f857e]">
                        Tavan Kaplaması
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#223834]">
                        {activeSpecs.ceilingFinish}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6f857e]">
                        MEP, FCU, DKP & Ekipman Koordinasyonu
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#223834]">
                        {activeSpecs.mepSummary}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6f857e]">
                        Yangın Sınıfı & Kompartıman
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#223834]">
                        {activeSpecs.fireClass}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {photoUploadError ? (
            <p
              role="alert"
              className="no-print rounded-xl border border-[#e8b4aa] bg-[#fff0ed] px-4 py-2.5 text-xs font-semibold text-[#9f3124]"
            >
              {photoUploadError}
            </p>
          ) : null}
          {driveSyncNotice ? (
            <output className="no-print block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2.5 text-xs font-semibold text-[#1f5c4a]">
              {driveSyncNotice}
            </output>
          ) : null}

          {/* Phase filter bar */}
          <div className="no-print no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-[#dfe9e4] bg-white p-2 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setPhaseFilter('all')}
              aria-pressed={phaseFilter === 'all'}
              className={cn(
                'min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
                phaseFilter === 'all'
                  ? 'bg-[#236b58] text-white'
                  : 'text-[#6c8079] hover:bg-[#f2f7f4]',
              )}
            >
              Tüm Fazlar (5)
            </button>
            {ROOM_PHASES.map((phase) => {
              const stats = getPhaseStats(activeRoom, phase.number);
              return (
                <button
                  key={phase.number}
                  type="button"
                  onClick={() => setPhaseFilter(phase.number)}
                  aria-pressed={phaseFilter === phase.number}
                  className={cn(
                    'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
                    phaseFilter === phase.number
                      ? 'bg-[#236b58] text-white'
                      : 'bg-[#f6f9f7] text-[#556f66] hover:bg-[#eaf3ee]',
                  )}
                >
                  <span>{phase.shortTitle}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[9px]',
                      phaseFilter === phase.number
                        ? 'bg-white/20 text-white'
                        : stats.missing > 0 || stats.openPunchCount > 0
                          ? 'bg-[#fff0eb] text-[#a4543d]'
                          : stats.readyForHandover
                            ? 'bg-[#e7f5ef] text-[#28715e]'
                            : 'bg-white text-[#71827b]',
                    )}
                  >
                    {stats.passed}/{stats.applicable}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2. 5-Phase Checklist */}
          <div className="space-y-4">
            {visiblePhases.map((phase) => {
              const items = activeRoom.checklist.filter(
                (item) => item.phase === phase.number,
              );
              const stats = getPhaseStats(activeRoom, phase.number);
              return (
                <Card
                  key={phase.number}
                  className="print-section border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]"
                >
                  <CardHeader className="flex-col gap-2 border-b border-[#edf1ef] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div>
                      <CardTitle className="text-[15px] text-[#203230]">
                        {phase.title}
                      </CardTitle>
                      <CardDescription className="mt-0.5 text-xs">
                        {phase.subtitle}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                      <span className="rounded-full border border-[#dbe8e0] bg-[#f4faf6] px-2.5 py-1 text-[#356b57]">
                        {stats.passed}/{stats.applicable} uygun
                      </span>
                      {stats.missing > 0 ? (
                        <span className="rounded-full border border-[#f0c9bd] bg-[#fff0eb] px-2.5 py-1 text-[#a4543d]">
                          {stats.missing} eksik
                        </span>
                      ) : null}
                      {stats.readyForHandover ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#b9d6c4] bg-[#edf8ef] px-2.5 py-1 text-[#37734a]">
                          <CheckCircle2 className="h-3 w-3" /> Faz devrine hazır
                        </span>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent className="divide-y divide-[#eff3f1] p-0">
                    {items.map((item) => (
                      <div
                        key={item.code}
                        className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-start lg:justify-between"
                      >
                        <div className="flex min-w-0 flex-1 gap-3">
                          <span className="mt-0.5 h-fit shrink-0 rounded-md bg-[#eef5f1] px-2 py-0.5 text-[10px] font-bold text-[#356b57]">
                            {item.code}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold leading-5 text-[#263d38]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#7a8b85]">
                              {item.criteria}
                            </p>
                            {item.checkedBy || item.checkedAt ? (
                              <p className="mt-1 text-[10px] text-[#8d9d97]">
                                Kontrol: {item.checkedBy || 'Ekip'}
                                {item.checkedAt
                                  ? ` · ${formatDate(item.checkedAt)}`
                                  : ''}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 lg:w-[360px] lg:shrink-0">
                          <fieldset
                            className="no-print grid grid-cols-4 gap-1.5 border-0 p-0 sm:flex sm:flex-wrap sm:gap-1"
                            aria-label={`${item.code} kontrol durumu`}
                          >
                            {CHECK_STATUSES.map((statusOption) => {
                              const active = item.status === statusOption;
                              const label =
                                statusOption === 'Uygulanmaz'
                                  ? 'N/A'
                                  : statusOption;
                              return (
                                <button
                                  key={statusOption}
                                  type="button"
                                  disabled={readOnly}
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateCheckItem(item.code, {
                                      status: statusOption as CheckStatus,
                                    })
                                  }
                                  className={cn(
                                    'min-h-[38px] rounded-md border px-2 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[10px]',
                                    active
                                      ? statusOption === 'Uygun'
                                        ? 'border-[#2d7a5b] bg-[#236b58] text-white'
                                        : statusOption === 'Eksik'
                                          ? 'border-[#c45b43] bg-[#c45b43] text-white'
                                          : 'border-[#5c726b] bg-[#5c726b] text-white'
                                      : 'border-[#dce5e1] bg-white text-[#5e736b] hover:bg-[#f3f8f5]',
                                  )}
                                >
                                  {label}
                                </button>
                              );
                            })}
                            {item.status === 'Eksik' && !readOnly ? (
                              <button
                                type="button"
                                onClick={() => prefillPunchFromCheck(item)}
                                className="col-span-4 min-h-[34px] rounded-md border border-[#f0c9bd] bg-[#fff4f0] px-2.5 py-1 text-[11px] font-bold text-[#a4543d] hover:bg-[#ffe7df] sm:col-span-1 sm:ml-auto sm:min-h-0 sm:text-[10px]"
                              >
                                + Punch’a aktar
                              </button>
                            ) : null}
                          </fieldset>
                          <div className="print-only hidden text-[10px] font-bold text-[#203230]">
                            Durum: {item.status}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={item.note}
                              onChange={(event) =>
                                updateCheckItem(item.code, {
                                  note: event.target.value,
                                })
                              }
                              placeholder="Kontrol notu / paraf ekle"
                              aria-label={`${item.code} kontrol notu`}
                              className="h-9 min-w-0 flex-1 rounded-md border border-transparent bg-[#f6f9f7] px-2.5 text-xs text-[#4c645c] outline-none placeholder:text-[#7c8e87] focus:border-[#bcd6c9] focus:bg-white disabled:cursor-not-allowed disabled:text-[#7c8e87] sm:h-7 sm:text-[11px]"
                            />
                            {!readOnly ? (
                              <label
                                htmlFor={`chk-photo-${item.code}`}
                                title="Kontrol notuna fotoğraf ekle"
                                className={cn(
                                  'no-print inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#d4e3db] bg-white px-2 text-[10px] font-semibold text-[#2b6251] hover:bg-[#eef7f2] sm:h-7',
                                  photoBusyKey === `chk-${item.code}` &&
                                    'pointer-events-none opacity-60',
                                )}
                              >
                                <Camera className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">
                                  {photoBusyKey === `chk-${item.code}`
                                    ? 'Yükleniyor…'
                                    : 'Foto'}
                                </span>
                                <input
                                  id={`chk-photo-${item.code}`}
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  multiple
                                  className="sr-only"
                                  onChange={(event) =>
                                    void handleCheckPhotoUpload(item, event)
                                  }
                                />
                              </label>
                            ) : null}
                          </div>
                          {Array.isArray(item.photos) &&
                          item.photos.length > 0 ? (
                            <PhotoThumbnailStrip
                              photos={item.photos}
                              readOnly={readOnly}
                              onPreview={setPreviewPhoto}
                              onRemove={(photoId) =>
                                updateCheckItem(item.code, {
                                  photos: (item.photos ?? []).filter(
                                    (p) => p.id !== photoId,
                                  ),
                                })
                              }
                            />
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* 3A. 4 Disiplin Onay Merkezi, 3 Kişi Kuralı, Çakışma Takibi & Fotoğraflı Notlar */}
          <RoomApprovalsPanel
            room={activeRoom}
            actorLabel={actorLabel}
            actorEmail={actorEmail}
            readOnly={readOnly}
            canFastTrack={effectiveCanFastTrack}
            onUpdateStage={updateHandoverStage}
            onPreviewPhoto={setPreviewPhoto}
          />

          {/* 3B. Faz Geçişi & Devir-Teslim Onay Tablosu (Hold-Point) */}
          <Card className="print-section border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
            <CardHeader className="border-b border-[#edf1ef] px-4 py-4 sm:px-5">
              <SectionTitle
                eyebrow="Hold-Point devir onayı"
                title="Faz Geçiş ve Devir-Teslim Onay Tablosu"
                detail={`Bir önceki fazın tüm kontrol kalemleri, açık Punch List maddeleri, 0 disiplin çakışması ve en az ${REQUIRED_DISTINCT_APPROVERS} farklı giriş yapan kişi onayı tamamlanmadan geçiş onayı (Uygun / Kesin Teslim) kilitli kalır. Proje Yöneticisi (PY), eksik/açık punch ve disiplin reddi yoksa 3/3 beklemeden hızlı faz geçiş onayı verebilir.`}
              />
            </CardHeader>
            <CardContent className="p-0">
              {/* Desktop Hold-Point Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[920px] text-left">
                  <thead>
                    <tr className="border-b border-[#e8efec] bg-[#fbfcfb] text-[10px] uppercase tracking-[0.08em] text-[#5e736c]">
                      <th className="w-[24%] px-5 py-3 font-bold">
                        Faz Geçişi
                      </th>
                      <th className="w-[18%] px-3 py-3 font-bold">
                        Teslim Eden Ekip
                      </th>
                      <th className="w-[18%] px-3 py-3 font-bold">
                        Teslim Alan Ekip
                      </th>
                      <th className="w-[13%] px-3 py-3 font-bold">Tarih</th>
                      <th className="w-[14%] px-3 py-3 font-bold">
                        Onay Durumu
                      </th>
                      <th className="w-[13%] px-3 py-3 font-bold">
                        Şantiye Onayı
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f3f1]">
                    {activeRoom.handovers.map((stage) => {
                      const stageAnalysis = analyzeStageApprovals(stage);
                      const gate = canApproveHandover(activeRoom, stage, {
                        requireQuorum: true,
                        allowPmFastTrack:
                          effectiveCanFastTrack || Boolean(stage.pmFastTrack),
                      });
                      return (
                        <tr key={stage.code} className="align-top">
                          <td className="px-5 py-3.5">
                            <p className="text-xs font-bold text-[#263d38]">
                              {stage.label}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold text-[#4d645d]">
                              Bağımsız Onay:{' '}
                              {stageAnalysis.distinctApproverCount}/
                              {REQUIRED_DISTINCT_APPROVERS} kişi
                              {stageAnalysis.hasConflict ? (
                                <span className="ml-1.5 font-bold text-[#b73728]">
                                  · {stageAnalysis.conflicts.length} çakışma
                                </span>
                              ) : null}
                            </p>
                            {stage.pmFastTrack ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#d3c8ee] bg-[#f4f1fd] px-2 py-0.5 text-[10px] font-bold text-[#4c3485]">
                                ⚡ PY Hızlı Onaylı
                                {stage.pmFastTrackBy
                                  ? ` · ${stage.pmFastTrackBy}`
                                  : ''}
                              </span>
                            ) : null}
                            {!gate.allowed ? (
                              <p className="mt-1 flex items-start gap-1 text-[10px] text-[#a4543d]">
                                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>
                                  Hold-Point kilitli: {gate.reasons[0]}
                                </span>
                              </p>
                            ) : (
                              <p className="mt-1 flex items-center gap-1 text-[10px] text-[#37734a]">
                                <ShieldCheck className="h-3 w-3 shrink-0" />
                                <span>
                                  {effectiveCanFastTrack &&
                                  !stage.pmFastTrack &&
                                  stageAnalysis.distinctApproverCount <
                                    REQUIRED_DISTINCT_APPROVERS
                                    ? 'PY hızlı geçiş onayına hazır'
                                    : 'Geçiş onayına hazır'}
                                </span>
                              </p>
                            )}
                            {effectiveCanFastTrack &&
                            !readOnly &&
                            stage.decision === 'Bekliyor' &&
                            !stage.pmFastTrack &&
                            stageAnalysis.rejectedRoles.length === 0 ? (
                              <button
                                type="button"
                                disabled={!gate.allowed}
                                title={
                                  !gate.allowed
                                    ? gate.reasons[0]
                                    : '3/3 onay beklemeden Proje Yöneticisi yetkisiyle faz geçişini onayla'
                                }
                                onClick={() => handleQuickFastTrackStage(stage)}
                                className="no-print mt-1.5 inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#c7b7e8] bg-[#f4f1fd] px-2.5 py-1 text-[10px] font-bold text-[#4c3485] transition hover:bg-[#e8e0fa] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                ⚡ PY Hızlı Onayla
                              </button>
                            ) : null}
                          </td>
                          <td className="px-3 py-3.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={stage.fromTeam}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  fromTeam: event.target.value,
                                })
                              }
                              aria-label={`${stage.label} teslim eden ekip`}
                              className="h-7 w-full rounded-md border border-[#e3ebe7] bg-[#fbfcfb] px-2 text-[11px] text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                            />
                          </td>
                          <td className="px-3 py-3.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={stage.toTeam}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  toTeam: event.target.value,
                                })
                              }
                              aria-label={`${stage.label} teslim alan ekip`}
                              className="h-7 w-full rounded-md border border-[#e3ebe7] bg-[#fbfcfb] px-2 text-[11px] text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                            />
                          </td>
                          <td className="px-3 py-3.5">
                            <input
                              type="date"
                              disabled={readOnly}
                              value={stage.checkDate ?? ''}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  checkDate: event.target.value || null,
                                })
                              }
                              aria-label={`${stage.label} kontrol tarihi`}
                              className="h-7 w-full rounded-md border border-[#e3ebe7] bg-white px-2 text-[10px] text-[#354d47] outline-none focus:border-[#6c9b88] disabled:opacity-70"
                            />
                          </td>
                          <td className="px-3 py-3.5">
                            <select
                              disabled={readOnly}
                              value={stage.decision}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  decision: event.target
                                    .value as HandoverDecision,
                                })
                              }
                              aria-label={`${stage.label} onay durumu`}
                              className="h-7 w-full rounded-md border border-[#dfe9e4] bg-white px-2 text-[10px] font-semibold text-[#354d47] outline-none focus:border-[#6c9b88] disabled:bg-[#f3f6f4] disabled:text-[#8d9c96]"
                            >
                              {HANDOVER_DECISIONS.map((option) => {
                                const blocked =
                                  !gate.allowed &&
                                  (option === 'Uygun' ||
                                    option === 'Kesin Teslim');
                                return (
                                  <option
                                    key={option}
                                    value={option}
                                    disabled={blocked}
                                  >
                                    {option}
                                    {blocked ? ' (Kilitli)' : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </td>
                          <td className="px-3 py-3.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={stage.approver}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  approver: event.target.value,
                                })
                              }
                              placeholder="İsim / İmza"
                              aria-label={`${stage.label} şantiye onayı`}
                              className="h-7 w-full rounded-md border border-[#e3ebe7] bg-[#fbfcfb] px-2 text-[11px] text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Hold-Point Cards */}
              <div className="divide-y divide-[#edf1ef] md:hidden">
                {activeRoom.handovers.map((stage) => {
                  const stageAnalysis = analyzeStageApprovals(stage);
                  const gate = canApproveHandover(activeRoom, stage, {
                    requireQuorum: true,
                    allowPmFastTrack:
                      effectiveCanFastTrack || Boolean(stage.pmFastTrack),
                  });
                  return (
                    <div key={stage.code} className="space-y-3 p-4">
                      <div>
                        <p className="text-xs font-bold text-[#263d38]">
                          {stage.label}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-[#4d645d]">
                          Bağımsız Onay: {stageAnalysis.distinctApproverCount}/
                          {REQUIRED_DISTINCT_APPROVERS} kişi
                          {stageAnalysis.hasConflict ? (
                            <span className="ml-1.5 font-bold text-[#b73728]">
                              · {stageAnalysis.conflicts.length} çakışma
                            </span>
                          ) : null}
                        </p>
                        {stage.pmFastTrack ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#d3c8ee] bg-[#f4f1fd] px-2.5 py-0.5 text-[10px] font-bold text-[#4c3485]">
                            ⚡ PY Hızlı Onaylı
                            {stage.pmFastTrackBy
                              ? ` · ${stage.pmFastTrackBy}`
                              : ''}
                          </span>
                        ) : null}
                        {!gate.allowed ? (
                          <p className="mt-1 flex items-start gap-1 text-[11px] text-[#a4543d]">
                            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>Hold-Point kilitli: {gate.reasons[0]}</span>
                          </p>
                        ) : (
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#37734a]">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {effectiveCanFastTrack &&
                              !stage.pmFastTrack &&
                              stageAnalysis.distinctApproverCount <
                                REQUIRED_DISTINCT_APPROVERS
                                ? 'PY hızlı geçiş onayına hazır'
                                : 'Geçiş onayına hazır'}
                            </span>
                          </p>
                        )}
                        {effectiveCanFastTrack &&
                        !readOnly &&
                        stage.decision === 'Bekliyor' &&
                        !stage.pmFastTrack &&
                        stageAnalysis.rejectedRoles.length === 0 ? (
                          <button
                            type="button"
                            disabled={!gate.allowed}
                            title={
                              !gate.allowed
                                ? gate.reasons[0]
                                : '3/3 onay beklemeden Proje Yöneticisi yetkisiyle faz geçişini onayla'
                            }
                            onClick={() => handleQuickFastTrackStage(stage)}
                            className="no-print mt-2 inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#c7b7e8] bg-[#f4f1fd] px-3 py-1.5 text-[11px] font-bold text-[#4c3485] transition hover:bg-[#e8e0fa] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            ⚡ PY Hızlı Onayla
                          </button>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        <label className="block text-[10px] font-semibold text-[#60766e]">
                          Teslim Eden Ekip
                          <input
                            type="text"
                            disabled={readOnly}
                            value={stage.fromTeam}
                            onChange={(event) =>
                              updateHandoverStage(stage.code, {
                                fromTeam: event.target.value,
                              })
                            }
                            className="mt-0.5 h-10 w-full rounded-lg border border-[#e3ebe7] bg-[#fbfcfb] px-2.5 text-xs text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                          />
                        </label>
                        <label className="block text-[10px] font-semibold text-[#60766e]">
                          Teslim Alan Ekip
                          <input
                            type="text"
                            disabled={readOnly}
                            value={stage.toTeam}
                            onChange={(event) =>
                              updateHandoverStage(stage.code, {
                                toTeam: event.target.value,
                              })
                            }
                            className="mt-0.5 h-10 w-full rounded-lg border border-[#e3ebe7] bg-[#fbfcfb] px-2.5 text-xs text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block text-[10px] font-semibold text-[#60766e]">
                            Tarih
                            <input
                              type="date"
                              disabled={readOnly}
                              value={stage.checkDate ?? ''}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  checkDate: event.target.value || null,
                                })
                              }
                              className="mt-0.5 h-10 w-full rounded-lg border border-[#e3ebe7] bg-white px-2 text-xs text-[#354d47] outline-none focus:border-[#6c9b88] disabled:opacity-70"
                            />
                          </label>
                          <label className="block text-[10px] font-semibold text-[#60766e]">
                            Onay Durumu
                            <select
                              disabled={readOnly}
                              value={stage.decision}
                              onChange={(event) =>
                                updateHandoverStage(stage.code, {
                                  decision: event.target
                                    .value as HandoverDecision,
                                })
                              }
                              className="mt-0.5 h-10 w-full rounded-lg border border-[#dfe9e4] bg-white px-2 text-xs font-semibold text-[#354d47] outline-none focus:border-[#6c9b88] disabled:bg-[#f3f6f4]"
                            >
                              {HANDOVER_DECISIONS.map((option) => {
                                const blocked =
                                  !gate.allowed &&
                                  (option === 'Uygun' ||
                                    option === 'Kesin Teslim');
                                return (
                                  <option
                                    key={option}
                                    value={option}
                                    disabled={blocked}
                                  >
                                    {option}
                                    {blocked ? ' (Kilitli)' : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                        </div>
                        <label className="block text-[10px] font-semibold text-[#60766e]">
                          Şantiye Onayı
                          <input
                            type="text"
                            disabled={readOnly}
                            value={stage.approver}
                            onChange={(event) =>
                              updateHandoverStage(stage.code, {
                                approver: event.target.value,
                              })
                            }
                            placeholder="İsim / İmza"
                            className="mt-0.5 h-10 w-full rounded-lg border border-[#e3ebe7] bg-[#fbfcfb] px-2.5 text-xs text-[#354d47] outline-none focus:border-[#6c9b88] focus:bg-white disabled:opacity-70"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 4. Tespit Edilen Eksikler (Punch List) ve Termin Takibi */}
          <Card className="print-section border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
            <CardHeader className="border-b border-[#edf1ef] px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <SectionTitle
                  eyebrow="Eksik listesi & Kanban senkronizasyonu"
                  title={`Tespit Edilen Eksikler (Punch List · ${activeRoom.punchList.length})`}
                  detail="Mahale eklenen eksikler Kanban panosuna otomatik bağlanır; bir tarafta kapatılan veya yeniden açılan kayıt diğer tarafa anında yansır."
                />
                {!readOnly &&
                onBulkSyncOpenPunchesToKanban &&
                unsyncedOpenPunches.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={bulkPunchSyncBusy}
                    onClick={() => void handleBulkSyncOpenPunches()}
                    className="no-print h-9 shrink-0 border-[#bcd8ca] bg-[#eff8f3] text-[#1f5c4a] hover:bg-[#e1f2e9]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    {bulkPunchSyncBusy
                      ? 'Aktarılıyor…'
                      : `Açık Eksikleri Kanban’a Aktar (${unsyncedOpenPunches.length})`}
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              {punchSyncNotice ? (
                <output className="no-print block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-3.5 py-2 text-xs font-semibold text-[#1f5c4a]">
                  {punchSyncNotice}
                </output>
              ) : null}
              {!readOnly ? (
                <form
                  id="room-punch-list-form"
                  onSubmit={(event) => void handleAddPunch(event)}
                  className="no-print space-y-3 rounded-xl border border-[#e3ebe7] bg-[#f8fbf9] p-4"
                >
                  <p className="text-xs font-bold text-[#2b413d]">
                    Yeni eksik / punch maddesi ekle
                  </p>
                  <div className="grid gap-3 sm:grid-cols-6">
                    <label className="block text-[11px] font-semibold text-[#49665c]">
                      Faz
                      <select
                        value={punchPhase}
                        disabled={punchSubmitBusy}
                        onChange={(event) =>
                          setPunchPhase(
                            Number(event.target.value) as RoomPhaseNumber,
                          )
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs text-[#263d38]"
                      >
                        {ROOM_PHASES.map((phase) => (
                          <option key={phase.number} value={phase.number}>
                            Faz {phase.number}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-3">
                      Eksik / kusur açıklaması *
                      <input
                        type="text"
                        disabled={punchSubmitBusy}
                        value={punchDescription}
                        onChange={(event) =>
                          setPunchDescription(event.target.value)
                        }
                        placeholder="Örn. Doğu duvarında süpürgelik dönüş yalıtımı tamamlanacak"
                        className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38]"
                      />
                    </label>
                    <label
                      htmlFor="room-punch-owner"
                      className="block text-[11px] font-semibold text-[#49665c]"
                    >
                      Sorumlu kişi / ekip
                      <AssigneeSelect
                        id="room-punch-owner"
                        disabled={punchSubmitBusy}
                        value={punchOwner}
                        onChange={setPunchOwner}
                        options={assigneeOptions}
                        placeholder="Mevcut kişilerden seçin…"
                        customPlaceholder="Kişi veya ekip adı…"
                        className="h-8"
                      />
                    </label>
                    <label className="block text-[11px] font-semibold text-[#49665c]">
                      Termin
                      <input
                        type="date"
                        disabled={punchSubmitBusy}
                        value={punchDueDate}
                        onChange={(event) =>
                          setPunchDueDate(event.target.value)
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs text-[#263d38]"
                      />
                    </label>
                  </div>
                  {punchError ? (
                    <p role="alert" className="text-xs text-red-700">
                      {punchError}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {onCreateKanbanFromPunch ? (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2d4e44]">
                        <input
                          type="checkbox"
                          checked={punchSyncToKanban}
                          disabled={punchSubmitBusy}
                          onChange={(event) =>
                            setPunchSyncToKanban(event.target.checked)
                          }
                          className="h-4 w-4 rounded border-[#b8cfc4] accent-[#236b58]"
                        />
                        <span>
                          Teyit & Koordinasyon (Kanban) panosuna da ekle (çift
                          yönlü senkronize)
                        </span>
                      </label>
                    ) : (
                      <span />
                    )}
                    <Button
                      type="submit"
                      size="sm"
                      disabled={punchSubmitBusy}
                      className="bg-[#236b58] text-white hover:bg-[#1d594a]"
                    >
                      <Plus className="h-3.5 w-3.5" />{' '}
                      {punchSubmitBusy
                        ? 'Kaydediliyor…'
                        : 'Eksik listesine ekle'}
                    </Button>
                  </div>
                </form>
              ) : null}

              {activeRoom.punchList.length > 0 ? (
                <div className="space-y-2.5">
                  {activeRoom.punchList.map((punch, index) => {
                    const linkedConfirmation = findLinkedConfirmationForPunch(
                      activeRoom.code,
                      punch,
                      confirmations,
                    );
                    const linkedCode =
                      linkedConfirmation?.code ??
                      punch.linkedKanbanCode?.trim() ??
                      '';
                    const linkedStageText = linkedConfirmation
                      ? kanbanStageLabel(
                          parseIssueMeta(linkedConfirmation).stage,
                        )
                      : '';
                    return (
                      <div
                        key={punch.id}
                        className="flex flex-col gap-3 rounded-xl border border-[#e6eeea] bg-[#fbfcfb] p-3.5 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#fff3dd] px-2 py-0.5 text-[10px] font-bold text-[#9a681e]">
                              #{index + 1} · Faz {punch.phase}
                            </span>
                            <StatusPill label={punch.status} />
                            {linkedCode ? (
                              onOpenKanbanIssue ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenKanbanIssue(linkedCode)}
                                  title="Kanban kartını aç"
                                  className="no-print inline-flex items-center gap-1 rounded-full border border-[#b9decb] bg-[#eef8f2] px-2 py-0.5 text-[10px] font-bold text-[#1f5c4a] transition hover:border-[#236b58] hover:bg-[#dff1e8]"
                                >
                                  <ArrowLeftRight className="h-2.5 w-2.5" />
                                  <span className="font-mono">
                                    {linkedCode}
                                  </span>
                                  {linkedStageText ? (
                                    <span className="font-semibold text-[#3a6c5c]">
                                      · {linkedStageText}
                                    </span>
                                  ) : null}
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#b9decb] bg-[#eef8f2] px-2 py-0.5 text-[10px] font-bold text-[#1f5c4a]">
                                  <ArrowLeftRight className="h-2.5 w-2.5" />
                                  <span className="font-mono">
                                    {linkedCode}
                                  </span>
                                </span>
                              )
                            ) : !readOnly && onCreateKanbanFromPunch ? (
                              <button
                                type="button"
                                disabled={punchSyncBusyId === punch.id}
                                onClick={() =>
                                  void handlePushSinglePunchToKanban(punch)
                                }
                                className="no-print inline-flex items-center gap-1 rounded-full border border-[#d6e1dc] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2d5e4e] transition hover:border-[#8bbba7] hover:bg-[#eff8f3] disabled:opacity-60"
                              >
                                <ArrowLeftRight className="h-2.5 w-2.5" />
                                {punchSyncBusyId === punch.id
                                  ? 'Aktarılıyor…'
                                  : 'Kanban’a Aktar'}
                              </button>
                            ) : null}
                            <span className="text-[10px] text-[#7c8e87]">
                              Sorumlu: {punch.owner}
                              {punch.dueDate
                                ? ` · Termin: ${formatDate(punch.dueDate)}`
                                : ''}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-semibold text-[#2b413d]">
                            {punch.description}
                          </p>
                          {Array.isArray(punch.notes) &&
                          punch.notes.length > 0 ? (
                            <div className="mt-2 space-y-1 rounded-lg border border-[#e3ece7] bg-[#f4f8f6] p-2">
                              {punch.notes.map((noteLine, noteIdx) => (
                                <p
                                  key={`${punch.id}-note-${noteIdx}`}
                                  className="text-[11px] leading-snug text-[#345047]"
                                >
                                  {noteLine}
                                </p>
                              ))}
                            </div>
                          ) : null}
                          <div className="mt-2 flex items-center gap-1.5">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={punch.closingNote}
                              onChange={(event) =>
                                updatePunchItem(
                                  punch.id,
                                  { closingNote: event.target.value },
                                  { syncKanban: false },
                                )
                              }
                              onBlur={(event) => {
                                const trimmed = event.target.value.trim();
                                if (
                                  trimmed &&
                                  linkedCode &&
                                  onSyncPunchUpdateToKanban
                                ) {
                                  void onSyncPunchUpdateToKanban(
                                    activeRoom,
                                    { ...punch, closingNote: trimmed },
                                    { closingNote: trimmed },
                                  );
                                }
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  const trimmed = punch.closingNote.trim();
                                  if (
                                    trimmed &&
                                    linkedCode &&
                                    onSyncPunchUpdateToKanban
                                  ) {
                                    void onSyncPunchUpdateToKanban(
                                      activeRoom,
                                      { ...punch, closingNote: trimmed },
                                      { closingNote: trimmed },
                                    );
                                  }
                                }
                              }}
                              placeholder="Kapanış kanıtı / notu"
                              aria-label={`Punch ${index + 1} kapanış notu`}
                              className="h-9 min-w-0 flex-1 rounded-md border border-[#e4ece8] bg-white px-2.5 text-xs text-[#4c645c] outline-none focus:border-[#6c9b88] disabled:bg-[#f3f6f4] sm:h-7 sm:text-[11px]"
                            />
                            {!readOnly ? (
                              <label
                                htmlFor={`punch-photo-${punch.id}`}
                                title="Eksik kaydına fotoğraf ekle"
                                className={cn(
                                  'no-print inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#d4e3db] bg-white px-2 text-[10px] font-semibold text-[#2b6251] hover:bg-[#eef7f2] sm:h-7',
                                  photoBusyKey === `punch-${punch.id}` &&
                                    'pointer-events-none opacity-60',
                                )}
                              >
                                <Camera className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">
                                  {photoBusyKey === `punch-${punch.id}`
                                    ? 'Yükleniyor…'
                                    : 'Foto'}
                                </span>
                                <input
                                  id={`punch-photo-${punch.id}`}
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  multiple
                                  className="sr-only"
                                  onChange={(event) =>
                                    void handlePunchPhotoUpload(punch, event)
                                  }
                                />
                              </label>
                            ) : null}
                          </div>
                          {!readOnly ? (
                            <div className="no-print mt-1.5 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={punchNoteDrafts[punch.id] ?? ''}
                                onChange={(event) =>
                                  setPunchNoteDrafts((prev) => ({
                                    ...prev,
                                    [punch.id]: event.target.value,
                                  }))
                                }
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') {
                                    event.preventDefault();
                                    handleAddPunchNote(punch);
                                  }
                                }}
                                placeholder={
                                  linkedCode
                                    ? `Sonradan not ekle (${linkedCode} Kanban’a da gider)…`
                                    : 'Sonradan not ekle…'
                                }
                                aria-label={`Punch ${index + 1} sonradan not ekle`}
                                className="h-8 min-w-0 flex-1 rounded-md border border-[#dce7e1] bg-white px-2.5 text-xs text-[#314a42] outline-none focus:border-[#236b58] sm:h-7 sm:text-[11px]"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={!(punchNoteDrafts[punch.id] ?? '').trim()}
                                onClick={() => handleAddPunchNote(punch)}
                                className="h-8 shrink-0 border-[#cfe0d7] bg-white px-2.5 text-[11px] font-semibold text-[#1f5c4a] hover:bg-[#eef7f2] sm:h-7"
                              >
                                <Plus className="mr-1 h-3 w-3" />
                                Not Ekle
                              </Button>
                            </div>
                          ) : null}
                          {Array.isArray(punch.photos) &&
                          punch.photos.length > 0 ? (
                            <div className="mt-2">
                              <PhotoThumbnailStrip
                                photos={punch.photos}
                                readOnly={readOnly}
                                onPreview={setPreviewPhoto}
                                onRemove={(photoId) =>
                                  updatePunchItem(punch.id, {
                                    photos: (punch.photos ?? []).filter(
                                      (p) => p.id !== photoId,
                                    ),
                                  })
                                }
                              />
                            </div>
                          ) : null}
                        </div>
                        {!readOnly ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updatePunchItem(
                                punch.id,
                                {
                                  status:
                                    punch.status === 'Açık'
                                      ? 'Kapatıldı'
                                      : 'Açık',
                                  closingNote: punch.closingNote,
                                },
                                { syncKanban: true },
                              )
                            }
                            className="no-print shrink-0 border-[#cfe0d7] bg-white text-[#2f6653]"
                          >
                            {punch.status === 'Açık' ? 'Kapat' : 'Yeniden aç'}
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#d8e4de] bg-[#fbfdfb] p-5 text-xs text-[#6f837b]">
                  <ClipboardCheck className="h-4 w-4 text-[#4d806e]" />
                  <span>Bu mahal için açık veya kapalı eksik kaydı yok.</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
          <CardContent className="p-8 text-center">
            <Building2 className="mx-auto h-7 w-7 text-[#9ab0a7]" />
            <p className="mt-3 text-sm font-semibold text-[#314a44]">
              Henüz mahal kaydı yok
            </p>
            <p className="mt-1 text-xs text-[#7c8e87]">
              Yukarıdaki <strong>Katalog JSON İçe Aktar</strong> veya{' '}
              <strong>Yeni mahal</strong> düğmesiyle 5 fazlı kalite kontrol
              kartları oluşturabilirsiniz.
            </p>
          </CardContent>
        </Card>
      )}

      <PhotoLightbox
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
