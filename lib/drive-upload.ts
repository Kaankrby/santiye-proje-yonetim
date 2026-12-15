import { readEnv } from './app-config';
import { buildXlsxBytes, type MiniXlsxSheet } from './mini-xlsx';
import { compressImageFileToDataUrl } from './photo-utils';
import type { FieldPhotoAttachment } from './room-handover';

export type DriveUploadCategory = 'rooms' | 'kanban' | 'reports' | 'documents';

export type DrivePhotoMeta = {
  category: DriveUploadCategory;
  entityCode: string;
  discipline: string;
  actor: string;
  caption?: string;
  floorFolder?: string;
  roomName?: string;
};

export type DriveFileUploadMeta = {
  category: DriveUploadCategory;
  fileName: string;
  mimeType: string;
  subfolder?: string;
  entityCode?: string;
  nestEntity?: boolean;
  discipline: string;
  actor: string;
  caption?: string;
};

export type DriveUploadResponse = {
  fileId: string;
  fileName: string;
  webViewLink: string;
  folderUrl: string;
};

const MAX_DRIVE_BINARY_BYTES = 15 * 1024 * 1024;

function readDriveConfig(): { url: string; secret: string } {
  return {
    url: readEnv('VITE_DRIVE_BRIDGE_URL'),
    secret: readEnv('VITE_DRIVE_BRIDGE_SECRET'),
  };
}

export function isDriveBridgeConfigured(): boolean {
  const cfg = readDriveConfig();
  return Boolean(cfg.url && cfg.secret);
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(
      offset,
      Math.min(offset + chunkSize, bytes.length),
    );
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

async function postBridgePayload(
  payload: Record<string, unknown>,
): Promise<DriveUploadResponse> {
  const cfg = readDriveConfig();
  if (!cfg.url || !cfg.secret) {
    throw new Error('Google Drive köprüsü henüz yapılandırılmadı.');
  }

  // Use text/plain to avoid CORS preflight OPTIONS (unsupported by Google Apps Script Web Apps)
  const response = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      secret: cfg.secret,
      ...payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`Google Drive yükleme hatası (HTTP ${response.status}).`);
  }

  const parsed = (await response.json()) as {
    ok?: boolean;
    error?: string;
    fileId?: string;
    fileName?: string;
    webViewLink?: string;
    folderUrl?: string;
  };

  if (!parsed.ok || !parsed.fileId || !parsed.webViewLink) {
    throw new Error(parsed.error || 'Google Drive kaydı tamamlanamadı.');
  }

  return {
    fileId: parsed.fileId,
    fileName: parsed.fileName ?? '',
    webViewLink: parsed.webViewLink,
    folderUrl: parsed.folderUrl ?? '',
  };
}

export async function uploadDataUrlToDrive(
  dataUrl: string,
  meta: DrivePhotoMeta,
): Promise<DriveUploadResponse> {
  const mimeMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,/.exec(dataUrl);
  const mimeType = mimeMatch?.[1] ?? 'image/jpeg';

  return postBridgePayload({
    category: meta.category,
    entityCode: meta.entityCode,
    floorFolder: meta.floorFolder ?? '',
    roomName: meta.roomName ?? '',
    discipline: meta.discipline,
    actor: meta.actor,
    caption: meta.caption ?? '',
    mimeType,
    base64Data: dataUrl,
  });
}

export async function uploadFilePayloadToDrive(
  base64Data: string,
  meta: DriveFileUploadMeta,
): Promise<DriveUploadResponse> {
  return postBridgePayload({
    category: meta.category,
    fileName: meta.fileName,
    mimeType: meta.mimeType,
    subfolder: meta.subfolder ?? '',
    entityCode: meta.entityCode ?? '',
    nestEntity: Boolean(meta.nestEntity),
    discipline: meta.discipline,
    actor: meta.actor,
    caption: meta.caption ?? '',
    base64Data,
  });
}

export async function uploadTextReportToDrive(
  text: string,
  meta: Omit<DriveFileUploadMeta, 'mimeType'> & { mimeType?: string },
): Promise<DriveUploadResponse> {
  const encoded = new TextEncoder().encode(text);
  const base64Data = bytesToBase64(encoded);
  return uploadFilePayloadToDrive(base64Data, {
    ...meta,
    mimeType: meta.mimeType ?? 'text/markdown',
  });
}

export async function uploadXlsxReportToDrive(
  sheets: MiniXlsxSheet[],
  meta: Omit<DriveFileUploadMeta, 'mimeType'>,
): Promise<DriveUploadResponse> {
  const bytes = buildXlsxBytes(sheets);
  const base64Data = bytesToBase64(bytes);
  return uploadFilePayloadToDrive(base64Data, {
    ...meta,
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function uploadBrowserFileToDrive(
  file: File,
  meta: Omit<DriveFileUploadMeta, 'mimeType' | 'fileName'> & {
    fileName?: string;
  },
): Promise<DriveUploadResponse> {
  if (file.size <= 0) {
    throw new Error('Seçilen dosya boş görünüyor.');
  }
  if (file.size > MAX_DRIVE_BINARY_BYTES) {
    throw new Error(
      'Dosya boyutu 15 MB sınırını aşıyor; lütfen daha küçük bir pafta veya PDF yükleyin.',
    );
  }
  const buffer = await file.arrayBuffer();
  const base64Data = bytesToBase64(new Uint8Array(buffer));
  return uploadFilePayloadToDrive(base64Data, {
    ...meta,
    fileName: meta.fileName || file.name,
    mimeType: file.type || 'application/octet-stream',
  });
}

/**
 * Prepares a field photo attachment:
 * - When Google Drive bridge is configured, uploads a crisp 1600px archival JPEG
 *   directly into Google Drive proje arşivi and stores a lightweight 480px thumbnail in DB.
 * - When offline or Drive fails, preserves a 960px local JPEG and stores driveError
 *   so the photo can be retried cleanly later without losing field evidence.
 */
export async function prepareFieldPhotoAttachment(
  file: File,
  meta: DrivePhotoMeta,
  idPrefix = 'photo',
): Promise<FieldPhotoAttachment> {
  const addedAt = new Date().toISOString();
  const id = `${idPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const caption = meta.caption?.trim() || `${meta.discipline} · ${file.name}`;

  if (!isDriveBridgeConfigured()) {
    const dataUrl = await compressImageFileToDataUrl(file, {
      maxDimension: 960,
      quality: 0.72,
    });
    return {
      id,
      dataUrl,
      caption,
      addedBy: meta.actor || 'Proje Ekibi',
      addedAt,
      driveStatus: 'local',
    };
  }

  const [thumbDataUrl, archiveDataUrl] = await Promise.all([
    compressImageFileToDataUrl(file, { maxDimension: 480, quality: 0.68 }),
    compressImageFileToDataUrl(file, { maxDimension: 1600, quality: 0.84 }),
  ]);

  try {
    const driveResult = await uploadDataUrlToDrive(archiveDataUrl, {
      ...meta,
      caption,
    });
    return {
      id,
      dataUrl: thumbDataUrl,
      caption,
      addedBy: meta.actor || 'Proje Ekibi',
      addedAt,
      driveFileId: driveResult.fileId,
      driveUrl: driveResult.webViewLink,
      driveFolderUrl: driveResult.folderUrl,
      driveStatus: 'synced',
    };
  } catch (error) {
    // Offline/network fallback: keep higher quality local preview so photo is never lost
    const fallbackUrl = await compressImageFileToDataUrl(file, {
      maxDimension: 960,
      quality: 0.72,
    });
    return {
      id,
      dataUrl: fallbackUrl,
      caption,
      addedBy: meta.actor || 'Proje Ekibi',
      addedAt,
      driveStatus: 'failed',
      driveError:
        error instanceof Error
          ? error.message
          : 'Google Drive bağlantısı kurulamadı.',
    };
  }
}

export async function retryPhotoDriveUpload(
  photo: FieldPhotoAttachment,
  meta: DrivePhotoMeta,
): Promise<FieldPhotoAttachment> {
  try {
    const driveResult = await uploadDataUrlToDrive(photo.dataUrl, {
      ...meta,
      caption: photo.caption || meta.caption,
      actor: photo.addedBy || meta.actor,
    });
    return {
      ...photo,
      driveFileId: driveResult.fileId,
      driveUrl: driveResult.webViewLink,
      driveFolderUrl: driveResult.folderUrl,
      driveStatus: 'synced',
      driveError: undefined,
    };
  } catch (error) {
    return {
      ...photo,
      driveStatus: 'failed',
      driveError:
        error instanceof Error
          ? error.message
          : 'Google Drive yüklemesi başarısız oldu.',
    };
  }
}
