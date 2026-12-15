import { readEnv } from './app-config.ts';
import type { FieldPhotoAttachment, RoomHandover } from './room-handover.ts';

export const DRIVE_MANAGEMENT_ROOT_URL = readEnv('VITE_DRIVE_ROOT_URL');

export const DRIVE_ROOMS_ROOT_FOLDER_URL = readEnv('VITE_DRIVE_ROOMS_URL');

export const DRIVE_KANBAN_ROOT_FOLDER_URL = readEnv('VITE_DRIVE_KANBAN_URL');

export const DRIVE_REPORTS_ROOT_FOLDER_URL = readEnv('VITE_DRIVE_REPORTS_URL');

export const DRIVE_DOCUMENTS_ROOT_FOLDER_URL = readEnv(
  'VITE_DRIVE_DOCUMENTS_URL',
);

export function formatArchiveDateStamp(isoDate?: string | null): string {
  const raw = (isoDate ?? '').trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  if (isoMatch) {
    return isoMatch[1];
  }
  const parsed = raw ? new Date(raw) : new Date();
  const safe = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(safe);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  return `${map.year ?? '2026'}-${map.month ?? '12'}-${map.day ?? '14'}`;
}

export function buildArchiveMonthFolder(isoDate?: string | null): string {
  return formatArchiveDateStamp(isoDate).slice(0, 7);
}

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'C',
  ğ: 'g',
  Ğ: 'G',
  ı: 'i',
  İ: 'I',
  ö: 'o',
  Ö: 'O',
  ş: 's',
  Ş: 'S',
  ü: 'u',
  Ü: 'U',
};

export function transliterateTurkish(input: string): string {
  return input.replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => TURKISH_CHAR_MAP[ch] ?? ch);
}

export function sanitizeDriveSegment(
  value: string,
  fallback: string,
  maxLen = 64,
): string {
  const raw = transliterateTurkish(String(value || '').trim());
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/[/\\:*?"<>|#%&()+.,;\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen).replace(/_+$/g, '') || fallback;
}

export function buildRoomDriveFloorFolder(
  floorKey: string | undefined,
  floorLabel = '',
): string {
  const key = (floorKey ?? '').trim();
  const label = transliterateTurkish(floorLabel).toLowerCase();

  if (key === '-01 FFL' || /\b-01\b|bodrum/.test(label)) {
    return '-01_Bodrum_Kat';
  }
  if (key === '00 FFL' || /\b00\b|zemin/.test(label)) {
    return '00_Zemin_Kat';
  }
  if (key === '01 FFL' || /\b01\b|1\.\s*kat|\b1\s*kat\b/.test(label)) {
    return '01_1_Kat';
  }
  if (key === '02 FFL' || /\b02\b|2\.\s*kat|\b2\s*kat\b/.test(label)) {
    return '02_2_Kat';
  }
  if (key === '03 FFL' || /\b03\b|3\.\s*kat|\b3\s*kat\b|cati/.test(label)) {
    return '03_Cati_Ofis_Kati';
  }
  return 'Genel_Kat';
}

export function buildRoomDriveFolderName(
  roomCode: string,
  roomName = '',
): string {
  const codeSeg = sanitizeDriveSegment(roomCode, 'Mahal', 28);
  const nameSeg = sanitizeDriveSegment(roomName, '', 36);
  if (!nameSeg) return codeSeg;
  if (nameSeg.toLowerCase().startsWith(codeSeg.toLowerCase())) {
    return nameSeg.slice(0, 64).replace(/_+$/g, '') || codeSeg;
  }
  const combined = `${codeSeg}_${nameSeg}`.slice(0, 64).replace(/_+$/g, '');
  return combined || codeSeg;
}

export type RoomDrivePhotoStats = {
  total: number;
  synced: number;
  unsynced: number;
  failed: number;
  firstDriveFolderUrl: string;
};

export function isPhotoSyncedToDrive(photo: FieldPhotoAttachment): boolean {
  return photo.driveStatus === 'synced' && Boolean(photo.driveUrl);
}

export function collectRoomPhotoStats(room: RoomHandover): RoomDrivePhotoStats {
  const buckets: FieldPhotoAttachment[][] = [];

  for (const item of room.checklist) {
    if (Array.isArray(item.photos) && item.photos.length > 0) {
      buckets.push(item.photos);
    }
  }
  for (const punch of room.punchList) {
    if (Array.isArray(punch.photos) && punch.photos.length > 0) {
      buckets.push(punch.photos);
    }
  }
  for (const stage of room.handovers) {
    for (const entry of stage.disciplineApprovals ?? []) {
      if (Array.isArray(entry.photos) && entry.photos.length > 0) {
        buckets.push(entry.photos);
      }
    }
    for (const note of stage.approvalNotes ?? []) {
      if (Array.isArray(note.photos) && note.photos.length > 0) {
        buckets.push(note.photos);
      }
    }
  }

  let total = 0;
  let synced = 0;
  let failed = 0;
  let firstDriveFolderUrl = '';

  for (const list of buckets) {
    for (const photo of list) {
      total += 1;
      if (isPhotoSyncedToDrive(photo)) {
        synced += 1;
      } else if (photo.driveStatus === 'failed') {
        failed += 1;
      }
      if (!firstDriveFolderUrl && photo.driveFolderUrl) {
        firstDriveFolderUrl = photo.driveFolderUrl;
      }
    }
  }

  return {
    total,
    synced,
    unsynced: total - synced,
    failed,
    firstDriveFolderUrl,
  };
}
