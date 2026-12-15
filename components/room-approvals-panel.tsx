'use client';

import {
  useEffect,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  CloudCheck,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  MessageSquarePlus,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SectionTitle, StatusPill } from '@/components/workspace-primitives';
import { APP_NAME } from '@/lib/app-config';
import {
  buildRoomDriveFloorFolder,
  buildRoomDriveFolderName,
} from '@/lib/drive-folders';
import {
  isDriveBridgeConfigured,
  prepareFieldPhotoAttachment,
} from '@/lib/drive-upload';
import { formatAuditDate } from '@/lib/format';
import { MAX_PHOTOS_PER_ENTRY } from '@/lib/photo-utils';
import {
  canActorSignDiscipline,
  getActorAssignedRole,
  loadRoleLockConfig,
  saveRoleLockConfig,
  type RoleLockConfig,
} from '@/lib/role-access';
import {
  APPROVAL_ROLES,
  DISCIPLINE_APPROVAL_DECISIONS,
  REQUIRED_DISTINCT_APPROVERS,
  analyzeRoomApprovals,
  analyzeStageApprovals,
  canApproveHandover,
  getApprovalRoleMeta,
  getStageDisciplineApprovals,
  type ApprovalRoleId,
  type DisciplineApprovalDecision,
  type DisciplineApprovalEntry,
  type DisciplineApprovalNote,
  type FieldPhotoAttachment,
  type PhaseHandover,
  type RoomHandover,
} from '@/lib/room-handover';
import {
  dispatchSiteWebhookNotification,
  loadWebhookConfig,
  saveWebhookConfig,
  type WebhookNotificationConfig,
} from '@/lib/site-ops';
import { cn } from '@/lib/utils';

const ROLE_STYLES: Record<
  ApprovalRoleId,
  { badge: string; border: string; bg: string }
> = {
  site_coordinator: {
    badge: 'border-[#b9dbc9] bg-[#ecf8f2] text-[#1f5c4a]',
    border: 'border-[#cfe3d8]',
    bg: 'bg-[#f8fcfa]',
  },
  mechanical_coordinator: {
    badge: 'border-[#bad6ee] bg-[#edf6fd] text-[#1d5480]',
    border: 'border-[#cfe0ee]',
    bg: 'bg-[#f8fbfe]',
  },
  project_manager: {
    badge: 'border-[#d3c8ee] bg-[#f4f1fd] text-[#4c3485]',
    border: 'border-[#ded6ef]',
    bg: 'bg-[#faf8fe]',
  },
  client: {
    badge: 'border-[#edd39f] bg-[#fff8e8] text-[#8b5b14]',
    border: 'border-[#eedcb6]',
    bg: 'bg-[#fffcf5]',
  },
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function todayIsoDate(): string {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function PhotoLightbox({
  photo,
  onClose,
}: {
  photo: FieldPhotoAttachment | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Fotoğraf önizlemesini kapat"
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />
      <dialog
        open
        aria-label={photo.caption || 'Saha fotoğrafı önizleme'}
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
                  ? ` · Drive hatası: ${photo.driveError || 'Bağlantı bekleniyor (yerel kopya korundu)'}`
                  : photo.driveStatus === 'local'
                    ? ' · Yerel kopya (Drive köprüsü bekleniyor)'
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
                <ExternalLink className="h-3.5 w-3.5" /> Drive’da Aç
              </a>
            ) : null}
            {photo.driveFolderUrl ? (
              <a
                href={photo.driveFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#d6e4dd] bg-white px-2.5 text-[11px] font-bold text-[#355b50] hover:bg-[#f2f7f4]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Klasör
              </a>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Fotoğrafı kapat"
              className="h-9 w-9 shrink-0 rounded-lg text-[#355249]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex max-h-[75vh] items-center justify-center bg-[#0f1c19] p-3">
          {/* oxlint-disable-next-line next/no-img-element */}
          <img
            src={photo.dataUrl}
            alt={photo.caption || 'Saha fotoğrafı'}
            className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
          />
        </div>
      </dialog>
    </div>
  );
}

export function PhotoThumbnailStrip({
  photos,
  readOnly,
  onPreview,
  onRemove,
}: {
  photos: FieldPhotoAttachment[];
  readOnly: boolean;
  onPreview: (photo: FieldPhotoAttachment) => void;
  onRemove?: (photoId: string) => void;
}) {
  if (!photos.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((photo) => (
        <div
          key={photo.id}
          className="group relative h-16 w-16 overflow-hidden rounded-lg border border-[#d6e3dd] bg-[#f4f8f6]"
        >
          <button
            type="button"
            onClick={() => onPreview(photo)}
            aria-label={`Fotoğrafı büyüt: ${photo.caption || 'Saha fotoğrafı'}`}
            className="h-full w-full"
          >
            {/* oxlint-disable-next-line next/no-img-element */}
            <img
              src={photo.dataUrl}
              alt={photo.caption || 'Saha fotoğrafı'}
              loading="lazy"
              className="h-full w-full object-cover transition group-hover:scale-105"
            />
          </button>
          {photo.driveStatus === 'synced' ? (
            <span
              title="Google Drive’a yedeklendi"
              className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#18352e]/85 px-1 py-0.5 text-[8px] font-extrabold text-[#b8f0d4]"
            >
              Drive
            </span>
          ) : photo.driveStatus === 'failed' ? (
            <span
              title={
                photo.driveError ||
                'Drive yüklemesi başarısız — tekrar gönderilebilir'
              }
              className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#9f3124]/90 px-1 py-0.5 text-[8px] font-extrabold text-white"
            >
              Hata
            </span>
          ) : photo.driveStatus === 'local' ? (
            <span
              title="Yerel kopya — Drive’a gönderilmeyi bekliyor"
              className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-[#5c726b]/90 px-1 py-0.5 text-[8px] font-extrabold text-white"
            >
              Yerel
            </span>
          ) : null}
          {!readOnly && onRemove ? (
            <button
              type="button"
              onClick={() => onRemove(photo.id)}
              aria-label="Fotoğrafı sil"
              className="no-print absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#18352e]/85 text-white shadow hover:bg-red-700"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function RoomApprovalsPanel({
  room,
  actorLabel,
  actorEmail,
  readOnly,
  canFastTrack,
  onUpdateStage,
  onPreviewPhoto,
}: {
  room: RoomHandover;
  actorLabel: string;
  actorEmail: string;
  readOnly: boolean;
  canFastTrack?: boolean;
  onUpdateStage: (
    stageCode: PhaseHandover['code'],
    patch: Partial<PhaseHandover>,
  ) => void;
  onPreviewPhoto: (photo: FieldPhotoAttachment) => void;
}) {
  const [selectedStageCode, setSelectedStageCode] =
    useState<PhaseHandover['code']>('1-2');
  const [noteRole, setNoteRole] = useState<ApprovalRoleId>('site_coordinator');
  const [noteText, setNoteText] = useState('');
  const [draftNotePhotos, setDraftNotePhotos] = useState<
    FieldPhotoAttachment[]
  >([]);
  const [photoBusyKey, setPhotoBusyKey] = useState<string | null>(null);
  const [panelError, setPanelError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [roleConfig, setRoleConfig] = useState<RoleLockConfig>(() =>
    loadRoleLockConfig(),
  );
  const [newAssignEmail, setNewAssignEmail] = useState('');
  const [newAssignRole, setNewAssignRole] =
    useState<ApprovalRoleId>('site_coordinator');
  const [webhookConfig, setWebhookConfig] = useState<WebhookNotificationConfig>(
    () => loadWebhookConfig(),
  );
  const [webhookStatus, setWebhookStatus] = useState('');

  const driveReady = isDriveBridgeConfigured();
  const roomSummary = analyzeRoomApprovals(room);
  const activeStage =
    room.handovers.find((item) => item.code === selectedStageCode) ??
    room.handovers[0];

  if (!activeStage) return null;

  const stageAnalysis = analyzeStageApprovals(activeStage);
  const stageNotes = Array.isArray(activeStage.approvalNotes)
    ? activeStage.approvalNotes
    : [];

  const currentActorName = actorLabel.trim() || 'Proje Ekibi';
  const currentActorEmail = actorEmail.trim();
  const actorAssignedRole = getActorAssignedRole(currentActorEmail, roleConfig);
  const effectiveCanFastTrack =
    canFastTrack ??
    (!readOnly &&
      (!currentActorEmail ||
        actorAssignedRole === 'admin' ||
        actorAssignedRole === 'project_manager'));
  const fastTrackGate = canApproveHandover(room, activeStage, {
    requireQuorum: true,
    allowPmFastTrack: true,
  });
  const roomFloorFolder = buildRoomDriveFloorFolder(
    room.specs?.floorKey,
    room.floor,
  );
  const roomEntityCode = buildRoomDriveFolderName(room.code, room.name);

  function handlePmFastTrackStage() {
    if (readOnly || !effectiveCanFastTrack || !activeStage) return;
    if (stageAnalysis.rejectedRoles.length > 0 || !fastTrackGate.allowed) {
      setPanelError(
        fastTrackGate.reasons[0] ||
          'Disiplin çakışması / eksik kayıt giderilmeden hızlı geçiş verilemez.',
      );
      return;
    }
    setPanelError('');
    const nowIso = new Date().toISOString();
    const entries = getStageDisciplineApprovals(activeStage);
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
    onUpdateStage(activeStage.code, {
      disciplineApprovals: nextEntries,
      pmFastTrack: true,
      pmFastTrackBy: currentActorName,
      pmFastTrackEmail: currentActorEmail,
      pmFastTrackAt: nowIso,
      pmFastTrackNote:
        'Proje Yöneticisi yetkisiyle 3/3 onay beklenmeden faz geçişi verildi.',
      decision: activeStage.code === '4-5' ? 'Kesin Teslim' : 'Uygun',
      checkDate: activeStage.checkDate || todayIsoDate(),
      approver: `${currentActorName} (PY Hızlı Onay)`,
    });
  }

  function handleUndoPmFastTrackStage() {
    if (readOnly || !effectiveCanFastTrack || !activeStage) return;
    setPanelError('');
    const approvedNames = stageAnalysis.approvedRoles
      .map((item) => item.approverName)
      .filter(Boolean)
      .join(', ');
    const regularGate = canApproveHandover(
      room,
      { ...activeStage, pmFastTrack: false },
      { requireQuorum: true },
    );
    onUpdateStage(activeStage.code, {
      pmFastTrack: false,
      pmFastTrackBy: '',
      pmFastTrackEmail: '',
      pmFastTrackAt: null,
      pmFastTrackNote: '',
      decision: regularGate.allowed ? activeStage.decision : 'Bekliyor',
      checkDate: regularGate.allowed ? activeStage.checkDate : null,
      approver: regularGate.allowed
        ? activeStage.approver.includes('(PY Hızlı Onay)')
          ? approvedNames
          : activeStage.approver
        : approvedNames,
    });
  }

  function updateRoleConfig(next: RoleLockConfig) {
    setRoleConfig(next);
    saveRoleLockConfig(next);
  }

  function updateWebhookConfig(next: WebhookNotificationConfig) {
    setWebhookConfig(next);
    saveWebhookConfig(next);
  }

  function persistDisciplineEntry(
    role: ApprovalRoleId,
    updater: (current: DisciplineApprovalEntry) => DisciplineApprovalEntry,
  ) {
    if (readOnly) return;
    const roleCheck = canActorSignDiscipline(
      currentActorEmail,
      role,
      roleConfig,
    );
    if (!roleCheck.allowed) {
      setPanelError(roleCheck.reason || 'Bu disiplin için yetkiniz yok.');
      return;
    }
    const entries = getStageDisciplineApprovals(activeStage);
    const nextEntries = entries.map((entry) =>
      entry.role === role ? updater(entry) : entry,
    );
    const nextSummary = analyzeStageApprovals({
      ...activeStage,
      disciplineApprovals: nextEntries,
    });
    const approverNames = nextSummary.approvedRoles
      .map((item) => item.approverName)
      .filter(Boolean)
      .join(', ');
    onUpdateStage(activeStage.code, {
      disciplineApprovals: nextEntries,
      approver: approverNames || activeStage.approver,
    });

    // Optional webhook notifications on critical conflict or 3/3 quorum reached
    if (
      webhookConfig.enabled &&
      webhookConfig.notifyOnConflict &&
      nextSummary.hasCriticalConflict &&
      !stageAnalysis.hasCriticalConflict
    ) {
      void dispatchSiteWebhookNotification(webhookConfig, {
        event: 'room_conflict',
        title: `Disiplin Çakışması: ${room.code} (${room.name})`,
        message: `Faz ${activeStage.code} geçişinde ${getApprovalRoleMeta(role).label} Red / Çakışma bildirdi.`,
        entityCode: room.code,
      });
    } else if (
      webhookConfig.enabled &&
      webhookConfig.notifyOnQuorumComplete &&
      nextSummary.quorumMet &&
      !stageAnalysis.quorumMet
    ) {
      void dispatchSiteWebhookNotification(webhookConfig, {
        event: 'room_quorum_complete',
        title: `3/3 Onay Tamamlandı: ${room.code} (${room.name})`,
        message: `Faz ${activeStage.code} geçişinde ${nextSummary.distinctApproverCount} bağımsız kişi onayı tamamlandı.`,
        entityCode: room.code,
      });
    }
  }

  function handleDecisionSelect(
    role: ApprovalRoleId,
    decision: DisciplineApprovalDecision,
  ) {
    setPanelError('');
    persistDisciplineEntry(role, (entry) => ({
      ...entry,
      decision,
      approverName: decision === 'Bekliyor' ? '' : currentActorName,
      approverEmail: decision === 'Bekliyor' ? '' : currentActorEmail,
      updatedAt: decision === 'Bekliyor' ? null : new Date().toISOString(),
    }));
  }

  function handleEntryNoteChange(role: ApprovalRoleId, value: string) {
    persistDisciplineEntry(role, (entry) => ({
      ...entry,
      note: value,
      approverName: entry.approverName || currentActorName,
      approverEmail: entry.approverEmail || currentActorEmail,
      updatedAt: new Date().toISOString(),
    }));
  }

  async function handleRolePhotosUpload(
    role: ApprovalRoleId,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || readOnly) return;
    const entries = getStageDisciplineApprovals(activeStage);
    const currentEntry = entries.find((item) => item.role === role);
    const remainingSlots =
      MAX_PHOTOS_PER_ENTRY - (currentEntry?.photos.length ?? 0);
    if (remainingSlots <= 0) {
      setPanelError(
        `Her disiplin onayına en fazla ${MAX_PHOTOS_PER_ENTRY} fotoğraf eklenebilir.`,
      );
      return;
    }
    setPanelError('');
    setPhotoBusyKey(`role-${role}`);
    try {
      const selected = files.slice(0, remainingSlots);
      const uploaded: FieldPhotoAttachment[] = [];
      for (const file of selected) {
        const attachment = await prepareFieldPhotoAttachment(
          file,
          {
            category: 'rooms',
            entityCode: roomEntityCode,
            floorFolder: roomFloorFolder,
            roomName: room.name,
            discipline: getApprovalRoleMeta(role).label,
            actor: currentActorName,
            caption: `${room.code} · Faz ${activeStage.code} · ${getApprovalRoleMeta(role).label} · ${file.name}`,
          },
          'photo',
        );
        uploaded.push(attachment);
      }
      persistDisciplineEntry(role, (entry) => ({
        ...entry,
        photos: [...entry.photos, ...uploaded].slice(0, MAX_PHOTOS_PER_ENTRY),
        approverName: entry.approverName || currentActorName,
        approverEmail: entry.approverEmail || currentActorEmail,
        updatedAt: new Date().toISOString(),
      }));
      const failed = uploaded.find((item) => item.driveStatus === 'failed');
      if (failed) {
        setPanelError(
          `Fotoğraf mahale kaydedildi ancak Google Drive'a gönderilemedi: ${failed.driveError || 'Köprü bağlantısını kontrol edin.'}`,
        );
      }
    } catch (error) {
      setPanelError(
        error instanceof Error ? error.message : 'Fotoğraf yüklenemedi.',
      );
    } finally {
      setPhotoBusyKey(null);
    }
  }

  function handleRemoveRolePhoto(role: ApprovalRoleId, photoId: string) {
    persistDisciplineEntry(role, (entry) => ({
      ...entry,
      photos: entry.photos.filter((photo) => photo.id !== photoId),
    }));
  }

  async function handleDraftNotePhotosUpload(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || readOnly) return;
    const remainingSlots = MAX_PHOTOS_PER_ENTRY - draftNotePhotos.length;
    if (remainingSlots <= 0) {
      setPanelError(
        `Bir nota en fazla ${MAX_PHOTOS_PER_ENTRY} fotoğraf eklenebilir.`,
      );
      return;
    }
    setPanelError('');
    setPhotoBusyKey('draft-note');
    try {
      const uploaded: FieldPhotoAttachment[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const attachment = await prepareFieldPhotoAttachment(
          file,
          {
            category: 'rooms',
            entityCode: roomEntityCode,
            floorFolder: roomFloorFolder,
            roomName: room.name,
            discipline: getApprovalRoleMeta(noteRole).label,
            actor: currentActorName,
            caption: `${room.code} · Faz ${activeStage.code} · ${getApprovalRoleMeta(noteRole).label} · ${file.name}`,
          },
          'photo',
        );
        uploaded.push(attachment);
      }
      setDraftNotePhotos((current) =>
        [...current, ...uploaded].slice(0, MAX_PHOTOS_PER_ENTRY),
      );
      const failed = uploaded.find((item) => item.driveStatus === 'failed');
      if (failed) {
        setPanelError(
          `Fotoğraf nota eklendi ancak Google Drive'a gönderilemedi: ${failed.driveError || 'Köprü bağlantısını kontrol edin.'}`,
        );
      }
    } catch (error) {
      setPanelError(
        error instanceof Error ? error.message : 'Fotoğraf yüklenemedi.',
      );
    } finally {
      setPhotoBusyKey(null);
    }
  }

  function handleAddDisciplineNote(event: SyntheticEvent) {
    event.preventDefault();
    if (readOnly) return;
    if (!noteText.trim() && draftNotePhotos.length === 0) {
      setPanelError('Not metni yazın veya en az bir fotoğraf ekleyin.');
      return;
    }
    setPanelError('');
    const newNote: DisciplineApprovalNote = {
      id: makeId('dnote'),
      role: noteRole,
      authorName: currentActorName,
      authorEmail: currentActorEmail,
      text: noteText.trim() || 'Fotoğraflı saha tespit kaydı',
      createdAt: new Date().toISOString(),
      photos: draftNotePhotos,
    };
    onUpdateStage(activeStage.code, {
      approvalNotes: [newNote, ...stageNotes],
    });
    setNoteText('');
    setDraftNotePhotos([]);
  }

  function handleDeleteNote(noteId: string) {
    if (readOnly) return;
    onUpdateStage(activeStage.code, {
      approvalNotes: stageNotes.filter((item) => item.id !== noteId),
    });
  }

  // Detect if an approver signed more than 1 role on this stage
  const actorRoleCounts = new Map<string, number>();
  for (const entry of stageAnalysis.approvedRoles) {
    const key = (entry.approverEmail || entry.approverName)
      .trim()
      .toLocaleLowerCase('tr-TR');
    if (key) {
      actorRoleCounts.set(key, (actorRoleCounts.get(key) ?? 0) + 1);
    }
  }

  const otherStageConflicts = roomSummary.conflicts.filter(
    (conflict) => conflict.stageCode !== activeStage.code,
  );

  return (
    <Card className="print-section border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
      <CardHeader className="border-b border-[#edf1ef] px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <SectionTitle
            eyebrow="4 Disiplin & 3 Bağımsız Kişi Onayı"
            title="Disiplin Onayları, Çakışma Takibi & Fotoğraflı Notlar"
            detail="Saha Koordinatörü, Mekanik Koordinatör, Proje Müdürü ve İşveren ayrı onay verir. Kesin faz geçişi için en az 3 farklı giriş yapan kişinin onayı ve 0 çakışma gerekir."
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={cn(
                'h-6 rounded-full px-2.5 text-[10px] font-bold',
                stageAnalysis.quorumMet
                  ? 'border-[#b9d6c4] bg-[#edf8ef] text-[#286843]'
                  : 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
              )}
            >
              <Users className="mr-1 h-3 w-3" />
              {stageAnalysis.distinctApproverCount}/
              {REQUIRED_DISTINCT_APPROVERS} Farklı Kişi
            </Badge>
            {stageAnalysis.pmFastTrack ? (
              <Badge
                variant="outline"
                className="h-6 rounded-full border-[#d3c8ee] bg-[#f4f1fd] px-2.5 text-[10px] font-bold text-[#4c3485]"
              >
                ⚡ PY Hızlı Geçiş
              </Badge>
            ) : null}
            {roomSummary.hasConflict ? (
              <Badge
                variant="outline"
                className="h-6 rounded-full border-[#e8b4aa] bg-[#fff0ed] px-2.5 text-[10px] font-bold text-[#9f3124]"
              >
                <AlertTriangle className="mr-1 h-3 w-3" />
                {roomSummary.conflictCount} Çakışma
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="h-6 rounded-full border-[#c9e1d4] bg-[#f3faf6] px-2.5 text-[10px] font-bold text-[#2b6b56]"
              >
                <ShieldCheck className="mr-1 h-3 w-3" />
                Çakışma Yok
              </Badge>
            )}
            <Badge
              variant="outline"
              className="h-6 rounded-full border-[#d6e4dd] bg-[#f7faf8] px-2.5 text-[10px] font-semibold text-[#4c665d]"
            >
              <ImageIcon className="mr-1 h-3 w-3" />
              {roomSummary.totalPhotos} Fotoğraf
            </Badge>
            {driveReady ? (
              <Badge
                variant="outline"
                className="h-6 rounded-full border-[#b9decb] bg-[#ebf8f1] px-2.5 text-[10px] font-bold text-[#1f5c4a]"
              >
                <CloudCheck className="mr-1 h-3 w-3" />
                Drive Arşiv Aktif
              </Badge>
            ) : null}
            <button
              type="button"
              onClick={() => setSettingsOpen((cur) => !cur)}
              aria-expanded={settingsOpen}
              className={cn(
                'no-print inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold transition',
                settingsOpen || roleConfig.enforced || webhookConfig.enabled
                  ? 'border-[#236b58] bg-[#eef8f3] text-[#1f5c4a]'
                  : 'border-[#d6e4dd] bg-white text-[#4c665d] hover:bg-[#f4faf6]',
              )}
            >
              <Settings2 className="h-3 w-3" />
              Rol Kilidi & Bildirim
            </button>
          </div>
        </div>

        {/* Collapsible Discipline Role Lock & Webhook Notification Settings */}
        {settingsOpen ? (
          <div className="no-print mt-4 grid gap-4 rounded-xl border border-[#dce8e2] bg-[#f8fbf9] p-4 lg:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#203230]">
                  <Lock className="h-3.5 w-3.5 text-[#236b58]" />
                  Disiplin Bazlı Yetki Kilidi
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#355249]">
                  <input
                    type="checkbox"
                    checked={roleConfig.enforced}
                    onChange={(event) =>
                      updateRoleConfig({
                        ...roleConfig,
                        enforced: event.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#236b58]"
                  />
                  Kilidi Aktifleştir
                </label>
              </div>
              <p className="text-[11px] text-[#556d65]">
                Açık olduğunda her kullanıcı yalnızca atandığı disipline
                onay/red verebilir (<code>admin</code> tüm rolleri yönetebilir).
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roleConfig.assignments.map((assign) => (
                  <span
                    key={`${assign.email}-${assign.role}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#d6e4dd] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#2b453f]"
                  >
                    <span>{assign.email}</span>
                    <span className="text-[#236b58]">
                      →{' '}
                      {assign.role === 'admin'
                        ? 'Yönetici'
                        : getApprovalRoleMeta(assign.role).shortLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateRoleConfig({
                          ...roleConfig,
                          assignments: roleConfig.assignments.filter(
                            (item) => item.email !== assign.email,
                          ),
                        })
                      }
                      aria-label={`${assign.email} atamasını kaldır`}
                      className="ml-0.5 text-[#879a93] hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <input
                  type="email"
                  value={newAssignEmail}
                  onChange={(e) => setNewAssignEmail(e.target.value)}
                  placeholder="ekip@ornek.com"
                  aria-label="Disiplin ataması e-posta"
                  className="h-8 min-w-[160px] flex-1 rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                />
                <select
                  value={newAssignRole}
                  onChange={(e) =>
                    setNewAssignRole(e.target.value as ApprovalRoleId)
                  }
                  aria-label="Atanacak disiplin"
                  className="h-8 rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                >
                  {APPROVAL_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const clean = newAssignEmail.trim().toLowerCase();
                    if (!clean || !clean.includes('@')) return;
                    updateRoleConfig({
                      ...roleConfig,
                      assignments: [
                        ...roleConfig.assignments.filter(
                          (item) => item.email.toLowerCase() !== clean,
                        ),
                        { email: clean, role: newAssignRole },
                      ],
                    });
                    setNewAssignEmail('');
                  }}
                  className="h-8 bg-[#236b58] text-xs text-white"
                >
                  Ekle
                </Button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#203230]">
                  <Bell className="h-3.5 w-3.5 text-[#9a6b2b]" />
                  Otomatik Çakışma & 3/3 Onay Webhook Bildirimi
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#355249]">
                  <input
                    type="checkbox"
                    checked={webhookConfig.enabled}
                    onChange={(event) =>
                      updateWebhookConfig({
                        ...webhookConfig,
                        enabled: event.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#236b58]"
                  />
                  Aktif
                </label>
              </div>
              <input
                type="url"
                value={webhookConfig.webhookUrl}
                onChange={(e) =>
                  updateWebhookConfig({
                    ...webhookConfig,
                    webhookUrl: e.target.value,
                  })
                }
                placeholder="https://hook.eu2.make.com/... veya Telegram/Slack/n8n webhook URL"
                aria-label="Webhook bildirim URL"
                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-3 text-[11px] text-[#4c645c]">
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={webhookConfig.notifyOnConflict}
                      onChange={(e) =>
                        updateWebhookConfig({
                          ...webhookConfig,
                          notifyOnConflict: e.target.checked,
                        })
                      }
                      className="accent-[#236b58]"
                    />
                    Çakışmada bildir
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={webhookConfig.notifyOnQuorumComplete}
                      onChange={(e) =>
                        updateWebhookConfig({
                          ...webhookConfig,
                          notifyOnQuorumComplete: e.target.checked,
                        })
                      }
                      className="accent-[#236b58]"
                    />
                    3/3 Onayda bildir
                  </label>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!webhookConfig.webhookUrl.trim()}
                  onClick={() => {
                    void dispatchSiteWebhookNotification(
                      { ...webhookConfig, enabled: true },
                      {
                        event: 'test',
                        title: `${APP_NAME} Test Bildirimi`,
                        message: `${room.code} mahal kartından bağlantı testi gönderildi.`,
                        entityCode: room.code,
                      },
                    ).then((res) =>
                      setWebhookStatus(
                        res.sent
                          ? 'Test bildirimi gönderildi.'
                          : `Gönderilemedi: ${res.error ?? 'URL kontrol edin'}`,
                      ),
                    );
                  }}
                  className="h-8 border-[#cfe0d7] bg-white text-[11px] text-[#236b58]"
                >
                  Test Gönder
                </Button>
              </div>
              {webhookStatus ? (
                <p className="text-[11px] font-semibold text-[#236b58]">
                  {webhookStatus}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Hold-Point Stage Selector Tabs */}
        <div
          className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto rounded-xl bg-[#f3f6f4] p-1.5 sm:flex-wrap sm:overflow-visible"
          role="tablist"
          aria-label="Faz geçiş onay aşamaları"
        >
          {room.handovers.map((stage) => {
            const analysis =
              roomSummary.stageAnalyses[stage.code] ??
              analyzeStageApprovals(stage);
            const active = stage.code === activeStage.code;
            return (
              <button
                key={stage.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedStageCode(stage.code)}
                className={cn(
                  'flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0',
                  active
                    ? 'bg-white text-[#1f5c4a] shadow-sm'
                    : 'text-[#556d65] hover:bg-white/60 hover:text-[#23453b]',
                )}
              >
                <span>Faz {stage.code}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[9px] font-extrabold',
                    analysis.hasCriticalConflict
                      ? 'bg-[#ffe6e1] text-[#9f3124]'
                      : analysis.pmFastTrack
                        ? 'bg-[#ede7fc] text-[#4c3485]'
                        : analysis.quorumMet
                          ? 'bg-[#e3f5ea] text-[#246640]'
                          : 'bg-[#e7efeb] text-[#4c655c]',
                  )}
                >
                  {analysis.pmFastTrack ? '⚡ ' : ''}
                  {analysis.distinctApproverCount}/{REQUIRED_DISTINCT_APPROVERS}
                </span>
                {analysis.hasConflict ? (
                  <AlertTriangle
                    className={cn(
                      'h-3.5 w-3.5',
                      analysis.hasCriticalConflict
                        ? 'text-[#b73728]'
                        : 'text-[#b27416]',
                    )}
                    aria-label="Çakışma var"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Active Stage Summary & Conflict Alert Banner */}
        {stageAnalysis.conflicts.length > 0 ? (
          <div
            role="alert"
            className={cn(
              'space-y-2 rounded-xl border p-3.5',
              stageAnalysis.hasCriticalConflict
                ? 'border-[#e8b4aa] bg-[#fff4f2]'
                : 'border-[#efd19d] bg-[#fffaf0]',
            )}
          >
            <div className="flex items-center gap-2">
              <ShieldAlert
                className={cn(
                  'h-4 w-4 shrink-0',
                  stageAnalysis.hasCriticalConflict
                    ? 'text-[#b73728]'
                    : 'text-[#a36915]',
                )}
              />
              <p
                className={cn(
                  'text-xs font-extrabold uppercase tracking-[0.06em]',
                  stageAnalysis.hasCriticalConflict
                    ? 'text-[#962d21]'
                    : 'text-[#875610]',
                )}
              >
                Faz {activeStage.code} · Disiplin Çakışması / Uyarı (
                {stageAnalysis.conflicts.length})
              </p>
            </div>
            <ul className="space-y-1.5 text-xs">
              {stageAnalysis.conflicts.map((conflict) => (
                <li
                  key={conflict.id}
                  className="rounded-lg border border-white/70 bg-white/85 px-3 py-2 text-[#2d3f3b]"
                >
                  <p className="font-bold text-[#8e2c20]">{conflict.title}</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-[#495c57]">
                    {conflict.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce9e2] bg-[#f6fbf8] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#295e4c]">
              {stageAnalysis.quorumMet ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#28715e]" />
              ) : (
                <Users className="h-4 w-4 shrink-0 text-[#4f7c6b]" />
              )}
              <span className="font-semibold">
                {stageAnalysis.quorumMet
                  ? stageAnalysis.pmFastTrack &&
                    stageAnalysis.distinctApproverCount <
                      REQUIRED_DISTINCT_APPROVERS
                    ? `Faz ${activeStage.code} için Proje Yöneticisi hızlı faz geçiş onayı verildi (${stageAnalysis.pmFastTrackBy || 'Proje Yöneticisi'}) — 3 kişi beklenmeden geçiş açıldı.`
                    : `Faz ${activeStage.code} için ${stageAnalysis.distinctApproverCount} farklı kişi onayı tamamlandı — çakışma yok.`
                  : `Faz ${activeStage.code} (${activeStage.label}): Kesin onay için ${REQUIRED_DISTINCT_APPROVERS - stageAnalysis.distinctApproverCount} farklı giriş yapan kişi onayı daha gerekiyor.`}
              </span>
            </div>
            {otherStageConflicts.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setSelectedStageCode(otherStageConflicts[0].stageCode)
                }
                className="rounded-lg border border-[#e8b4aa] bg-[#fff0ed] px-2.5 py-1 text-[11px] font-bold text-[#9f3124] hover:bg-[#ffe4de]"
              >
                Faz {otherStageConflicts[0].stageCode} çakışmasını gör →
              </button>
            ) : null}
          </div>
        )}

        {/* Project Manager Fast-Track Control Bar */}
        {effectiveCanFastTrack || activeStage.pmFastTrack ? (
          <div
            className={cn(
              'flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between',
              activeStage.pmFastTrack
                ? 'border-[#b9decb] bg-[#effaf4]'
                : 'border-[#ded6ef] bg-[#faf8fe]',
            )}
          >
            <div className="min-w-0 space-y-1">
              {activeStage.pmFastTrack ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-[#9fd4b9] bg-[#e2f5eb] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1f5c4a]">
                      ⚡ PY Hızlı Geçiş Onaylı ·{' '}
                      {activeStage.pmFastTrackBy || 'Proje Yöneticisi'}
                    </span>
                    {activeStage.pmFastTrackAt ? (
                      <span className="text-[10px] font-semibold text-[#4d685f]">
                        {formatAuditDate(activeStage.pmFastTrackAt)}
                      </span>
                    ) : null}
                  </div>
                  {activeStage.pmFastTrackNote ? (
                    <p className="text-[11px] text-[#355249]">
                      {activeStage.pmFastTrackNote}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="text-xs font-bold text-[#3f2a72]">
                    Proje Yöneticisi Hızlı Faz Geçiş Yetkisi
                  </p>
                  <p className="text-[11px] text-[#5c4b85]">
                    {stageAnalysis.rejectedRoles.length > 0
                      ? 'Disiplin Red / Çakışma kaydı çözülmeden hızlı faz geçişi verilemez.'
                      : !fastTrackGate.allowed
                        ? `Hızlı geçiş kilitli: ${fastTrackGate.reasons[0]}`
                        : 'Eksik madde, açık punch veya disiplin reddi yoksa 3/3 onay beklenmeden bu faz geçişi onaylanabilir.'}
                  </p>
                </>
              )}
            </div>

            {!activeStage.pmFastTrack && effectiveCanFastTrack && !readOnly ? (
              <button
                id="pm-fast-track-stage-button"
                type="button"
                disabled={
                  stageAnalysis.rejectedRoles.length > 0 ||
                  !fastTrackGate.allowed
                }
                onClick={handlePmFastTrackStage}
                className="no-print inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-[#5f43a5] bg-[#4c3485] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#3f2a72] disabled:cursor-not-allowed disabled:opacity-50"
              >
                ⚡ PY Hızlı Faz Geçiş Onayı (3 Kişi Beklemeden)
              </button>
            ) : null}

            {activeStage.pmFastTrack && effectiveCanFastTrack && !readOnly ? (
              <button
                type="button"
                onClick={handleUndoPmFastTrackStage}
                className="no-print inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-[#d6e1dc] bg-white px-3 py-1.5 text-[11px] font-bold text-[#526962] transition hover:border-[#b73728] hover:bg-[#fff4f2] hover:text-[#9f3124]"
              >
                Hızlı Onayı Geri Al
              </button>
            ) : null}
          </div>
        ) : null}

        {panelError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
          >
            {panelError}
          </p>
        ) : null}

        {/* 4 Distinct Discipline Approval Cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {stageAnalysis.entries.map((entry) => {
            const roleMeta = getApprovalRoleMeta(entry.role);
            const roleStyle = ROLE_STYLES[entry.role];
            const rolePerm = canActorSignDiscipline(
              currentActorEmail,
              entry.role,
              roleConfig,
            );
            const cardDisabled = readOnly || !rolePerm.allowed;
            const isActorsOwnRole = actorAssignedRole === entry.role;
            const actorKey = (entry.approverEmail || entry.approverName)
              .trim()
              .toLocaleLowerCase('tr-TR');
            const isDuplicateActorOnRole =
              entry.decision === 'Onaylandı' &&
              Boolean(actorKey) &&
              (actorRoleCounts.get(actorKey) ?? 0) > 1;
            const isRejected = entry.decision === 'Red / Çakışma';
            const inputId = `role-photo-${activeStage.code}-${entry.role}`;

            return (
              <div
                key={entry.role}
                className={cn(
                  'space-y-3 rounded-xl border p-3.5 transition',
                  isRejected
                    ? 'border-[#e4a69b] bg-[#fff7f5]'
                    : `${roleStyle.border} ${roleStyle.bg}`,
                  !rolePerm.allowed && 'opacity-80',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                          roleStyle.badge,
                        )}
                      >
                        {roleMeta.label}
                      </span>
                      {isActorsOwnRole ? (
                        <span className="rounded-full bg-[#236b58] px-2 py-0.5 text-[9px] font-bold text-white">
                          Sizin Disiplininiz
                        </span>
                      ) : !rolePerm.allowed ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-[#d6e1dc] bg-white px-2 py-0.5 text-[9px] font-semibold text-[#5c726b]">
                          <Lock className="h-2.5 w-2.5" /> Kilitli
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#4e655e]">
                      {entry.approverName ? (
                        <>
                          <strong className="font-semibold text-[#213834]">
                            {entry.approverName}
                          </strong>
                          {entry.approverEmail
                            ? ` (${entry.approverEmail})`
                            : ''}
                          {entry.updatedAt
                            ? ` · ${formatAuditDate(entry.updatedAt)}`
                            : ''}
                        </>
                      ) : (
                        'Henüz onay kaydı girilmedi'
                      )}
                    </p>
                  </div>
                  <StatusPill label={entry.decision} />
                </div>

                {isDuplicateActorOnRole ? (
                  <p className="rounded-lg border border-[#efd19d] bg-[#fff6e3] px-2.5 py-1.5 text-[10px] font-semibold text-[#8c5a12]">
                    Aynı kullanıcı birden fazla disiplinde onay verdi; 3
                    bağımsız kişi sayımında 1 kişi olarak hesaplanır.
                  </p>
                ) : null}

                {/* 4 Decision Buttons */}
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DISCIPLINE_APPROVAL_DECISIONS.map((option) => {
                    const selected = entry.decision === option;
                    const activeClass =
                      option === 'Onaylandı'
                        ? 'border-[#2d7a59] bg-[#236b58] text-white'
                        : option === 'Şartlı Onay'
                          ? 'border-[#d39d42] bg-[#d39d42] text-white'
                          : option === 'Red / Çakışma'
                            ? 'border-[#bf4232] bg-[#bf4232] text-white'
                            : 'border-[#6d827c] bg-[#60756f] text-white';
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={cardDisabled}
                        onClick={() => handleDecisionSelect(entry.role, option)}
                        aria-pressed={selected}
                        className={cn(
                          'min-h-[38px] rounded-lg border px-2 py-1 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-65 sm:min-h-[32px]',
                          selected
                            ? activeClass
                            : 'border-[#d8e3de] bg-white text-[#415952] hover:border-[#9ebcb0]',
                        )}
                      >
                        {option === 'Red / Çakışma'
                          ? 'Red / Çakışma'
                          : option === 'Şartlı Onay'
                            ? 'Şartlı'
                            : option}
                      </button>
                    );
                  })}
                </div>

                {/* Discipline Note */}
                <textarea
                  rows={2}
                  disabled={cardDisabled}
                  value={entry.note}
                  onChange={(event) =>
                    handleEntryNoteChange(entry.role, event.target.value)
                  }
                  placeholder={`${roleMeta.label} notu / şart veya çakışma gerekçesi…`}
                  aria-label={`${roleMeta.label} onay notu`}
                  className="w-full rounded-lg border border-[#dce6e1] bg-white px-2.5 py-2 text-xs text-[#243a36] outline-none focus:border-[#4b8571] disabled:bg-[#f4f7f5]"
                />

                {/* Photos for this Discipline Approval */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-[#556d65]">
                      Fotoğraflar ({entry.photos.length}/{MAX_PHOTOS_PER_ENTRY})
                    </span>
                    {!readOnly ? (
                      <label
                        htmlFor={inputId}
                        className={cn(
                          'no-print inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#c9ddd3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#245e4d] transition hover:bg-[#eef7f2]',
                          photoBusyKey === `role-${entry.role}` &&
                            'pointer-events-none opacity-60',
                        )}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {photoBusyKey === `role-${entry.role}`
                          ? 'Yükleniyor…'
                          : 'Fotoğraf Ekle / Çek'}
                        <input
                          id={inputId}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          multiple
                          className="sr-only"
                          onChange={(event) =>
                            void handleRolePhotosUpload(entry.role, event)
                          }
                        />
                      </label>
                    ) : null}
                  </div>
                  <PhotoThumbnailStrip
                    photos={entry.photos}
                    readOnly={readOnly}
                    onPreview={onPreviewPhoto}
                    onRemove={(photoId) =>
                      handleRemoveRolePhoto(entry.role, photoId)
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Chronological Multi-Discipline Field Notes + Photos Thread */}
        <div className="space-y-3 rounded-xl border border-[#e0eae5] bg-[#f8fbf9] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#213834]">
                Faz {activeStage.code} · Disiplin Notları & Fotoğraf Akışı (
                {stageNotes.length})
              </p>
              <p className="text-[11px] text-[#556d65]">
                Çakışma tespiti, saha kanıtı veya düzeltme fotoğrafı ekleyerek
                tarihçeli kayıt bırakın.
              </p>
            </div>
          </div>

          {!readOnly ? (
            <form
              onSubmit={handleAddDisciplineNote}
              className="no-print space-y-2.5 rounded-xl border border-[#dce6e1] bg-white p-3"
            >
              <div className="grid gap-2.5 sm:grid-cols-4">
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Disiplin
                  <select
                    value={noteRole}
                    onChange={(event) =>
                      setNoteRole(event.target.value as ApprovalRoleId)
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs font-semibold text-[#263d38]"
                  >
                    {APPROVAL_ROLES.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-3">
                  Saha notu / çakışma açıklaması
                  <input
                    type="text"
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                    placeholder="Örn. Soğuk oda şap kotunda 1,5 cm fark tespit edildi, fotoğraf eklendi…"
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38]"
                  />
                </label>
              </div>

              {draftNotePhotos.length > 0 ? (
                <PhotoThumbnailStrip
                  photos={draftNotePhotos}
                  readOnly={false}
                  onPreview={onPreviewPhoto}
                  onRemove={(photoId) =>
                    setDraftNotePhotos((current) =>
                      current.filter((item) => item.id !== photoId),
                    )
                  }
                />
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`stage-note-photo-${activeStage.code}`}
                  className={cn(
                    'inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#c9ddd3] bg-[#f5faf7] px-3 py-1.5 text-xs font-semibold text-[#245e4d] transition hover:bg-[#e8f4ee]',
                    photoBusyKey === 'draft-note' &&
                      'pointer-events-none opacity-60',
                  )}
                >
                  <Camera className="h-3.5 w-3.5" />
                  {photoBusyKey === 'draft-note'
                    ? 'Fotoğraf hazırlanıyor…'
                    : `Fotoğraf Ekle (${draftNotePhotos.length}/${MAX_PHOTOS_PER_ENTRY})`}
                  <input
                    id={`stage-note-photo-${activeStage.code}`}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="sr-only"
                    onChange={(event) =>
                      void handleDraftNotePhotosUpload(event)
                    }
                  />
                </label>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 bg-[#236b58] text-white hover:bg-[#1d594a]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Notu & Fotoğrafı
                  Ekle
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-[11px] font-medium text-[#7b5d22]">
              Not veya fotoğraf eklemek ve disiplin onayı vermek için Google
              düzenleyici hesabıyla giriş yapın.
            </p>
          )}

          {stageNotes.length > 0 ? (
            <div className="space-y-2.5">
              {stageNotes.map((item) => {
                const roleMeta = getApprovalRoleMeta(item.role);
                const roleStyle = ROLE_STYLES[item.role];
                return (
                  <article
                    key={item.id}
                    className="space-y-2 rounded-xl border border-[#e3ece7] bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold',
                            roleStyle.badge,
                          )}
                        >
                          {roleMeta.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#29413c]">
                          {item.authorName}
                          {item.authorEmail ? ` (${item.authorEmail})` : ''}
                        </span>
                        <time className="text-[10px] text-[#5e746d]">
                          {formatAuditDate(item.createdAt)}
                        </time>
                      </div>
                      {!readOnly ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(item.id)}
                          aria-label="Notu sil"
                          className="no-print inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6b7f78] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-xs leading-5 text-[#304742]">
                      {item.text}
                    </p>
                    <PhotoThumbnailStrip
                      photos={Array.isArray(item.photos) ? item.photos : []}
                      readOnly={true}
                      onPreview={onPreviewPhoto}
                    />
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#5d736c]">
              Bu faz geçişi için henüz tarihçeli disiplin notu veya fotoğraf
              eklenmedi.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
