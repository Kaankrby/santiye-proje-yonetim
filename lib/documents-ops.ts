import type { DocumentImport } from './plan-import.ts';

export const DOCUMENT_STATUSES = [
  'Taslak',
  'İncelemede',
  'Onaylandı',
  'Uygulamada',
  'Teyit Bekliyor',
  'Arşiv / Geçersiz',
] as const;

export const DOCUMENT_DISCIPLINES = [
  'Mimari',
  'Statik',
  'Mekanik & HVAC',
  'Elektrik & Yangın',
  'Sıhhi Tesisat & Altyapı',
  'İnce İşler',
  'Sözleşme & İdari',
  'Ruhsat & Resmi',
  'İSG & Kalite',
  'Genel',
] as const;

export type DocumentPatch = Partial<
  Pick<
    DocumentImport,
    | 'name'
    | 'discipline'
    | 'revision'
    | 'date'
    | 'status'
    | 'relatedTasks'
    | 'fileName'
    | 'note'
  >
>;

export const DOCUMENT_CATALOG_SCHEMA_VERSION = 1;

export type DocumentCatalogManifest = {
  schemaVersion: number;
  projectCode?: string;
  exportedAt: string;
  documents: DocumentImport[];
  driveLinks?: Record<string, string>;
};

export function nextDocumentCode(
  existing: readonly Pick<DocumentImport, 'code'>[],
  prefix = 'BLG',
): string {
  const cleanPrefix = prefix.trim().toUpperCase() || 'BLG';
  const pattern = new RegExp(`^${cleanPrefix}-(\\d+)$`, 'i');
  let maxNum = 0;
  for (const item of existing) {
    const match = item.code.trim().match(pattern);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `${cleanPrefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function suggestNextRevision(currentRevision: string): string {
  const raw = currentRevision.trim();
  if (!raw || raw.toLocaleLowerCase('tr-TR').includes('teyit bekliyor')) {
    return 'Rev.01';
  }
  const trailingNum = raw.match(/^(.*?)(\d+)$/);
  if (trailingNum) {
    const [, head, digits] = trailingNum;
    const nextNum = Number.parseInt(digits, 10) + 1;
    return `${head}${String(nextNum).padStart(digits.length, '0')}`;
  }
  const singleLetter = raw.match(/^(.*?)([A-Z])$/);
  if (singleLetter && singleLetter[2] !== 'Z') {
    const [, head, letter] = singleLetter;
    return `${head}${String.fromCharCode(letter.charCodeAt(0) + 1)}`;
  }
  return `${raw}.1`;
}

export function buildRevisionBumpPatch(input: {
  current: Pick<
    DocumentImport,
    'revision' | 'date' | 'status' | 'fileName' | 'note'
  >;
  nextRevision: string;
  nextDate: string | null;
  nextStatus?: string;
  nextFileName?: string;
  revisionSummary: string;
  previousDriveUrl?: string;
  actorLabel: string;
  stampDate?: string;
}): DocumentPatch {
  const prevRev = input.current.revision?.trim() || 'Rev.00';
  const nextRev =
    input.nextRevision.trim() || suggestNextRevision(input.current.revision);
  const stamp =
    input.stampDate?.trim() ||
    (() => {
      const now = new Date();
      return `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
    })();
  const actor = input.actorLabel.trim() || 'Proje Ekibi';
  const summary = input.revisionSummary.trim() || 'Yeni revizyon yayımlandı.';
  const prevUrlPart = input.previousDriveUrl?.trim()
    ? ` | Önceki Drive: ${input.previousDriveUrl.trim()}`
    : '';
  const prevFilePart =
    input.current.fileName?.trim() &&
    input.nextFileName?.trim() &&
    input.current.fileName.trim() !== input.nextFileName.trim()
      ? ` | Önceki Dosya: ${input.current.fileName.trim()}`
      : '';
  const logLine = `[${stamp} · ${actor}] ${prevRev} → ${nextRev}: ${summary}${prevFilePart}${prevUrlPart}`;
  const existingNote = input.current.note?.trim() || '';
  const mergedNote = existingNote ? `${logLine}\n${existingNote}` : logLine;

  return {
    revision: nextRev,
    date: input.nextDate ?? input.current.date,
    status: input.nextStatus?.trim() || input.current.status || 'Uygulamada',
    fileName:
      input.nextFileName !== undefined
        ? input.nextFileName.trim()
        : input.current.fileName,
    note: mergedNote,
  };
}

export function serializeDocumentsCatalogJson(
  documents: readonly DocumentImport[],
  driveLinks?: Record<string, string>,
  projectCode?: string,
): string {
  const cleanDriveLinks: Record<string, string> = {};
  if (driveLinks) {
    for (const doc of documents) {
      const url = driveLinks[doc.code]?.trim();
      if (url) cleanDriveLinks[doc.code] = url;
    }
  }
  const manifest: DocumentCatalogManifest = {
    schemaVersion: DOCUMENT_CATALOG_SCHEMA_VERSION,
    ...(projectCode?.trim() ? { projectCode: projectCode.trim() } : {}),
    exportedAt: new Date().toISOString(),
    documents: documents.map((doc) => ({
      ...doc,
      relatedTasks: [...(doc.relatedTasks ?? [])],
    })),
    ...(Object.keys(cleanDriveLinks).length > 0
      ? { driveLinks: cleanDriveLinks }
      : {}),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function normalizeIsoDateOrNull(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

export function parseDocumentsCatalogJson(rawJson: string): {
  documents: DocumentImport[];
  driveLinks: Record<string, string>;
  errors: string[];
  warnings: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      documents: [],
      driveLinks: {},
      errors: [
        'Geçersiz JSON dosyası. Lütfen geçerli bir belge kütüğü JSON dosyası seçin.',
      ],
      warnings: [],
    };
  }

  const rawArray = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { documents?: unknown }).documents)
      ? ((parsed as { documents: unknown[] }).documents)
      : null;

  if (!rawArray) {
    return {
      documents: [],
      driveLinks: {},
      errors: [
        'JSON içinde `documents` dizisi (veya kök belge listesi) bulunamadı.',
      ],
      warnings: [],
    };
  }

  const driveLinks: Record<string, string> = {};
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    (parsed as { driveLinks?: unknown }).driveLinks &&
    typeof (parsed as { driveLinks?: unknown }).driveLinks === 'object'
  ) {
    for (const [key, val] of Object.entries(
      (parsed as { driveLinks: Record<string, unknown> }).driveLinks,
    )) {
      if (typeof val === 'string' && val.trim()) {
        driveLinks[key.trim().toUpperCase()] = val.trim();
      }
    }
  }

  const documents: DocumentImport[] = [];
  const warnings: string[] = [];
  const seenCodes = new Set<string>();

  for (let i = 0; i < rawArray.length; i += 1) {
    const item = rawArray[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      warnings.push(`Satır ${i + 1}: Geçersiz nesne atlandı.`);
      continue;
    }
    const obj = item as Record<string, unknown>;
    const code =
      typeof obj.code === 'string' ? obj.code.trim().toUpperCase() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!code || !name) {
      warnings.push(`Satır ${i + 1}: Belge kodu veya adı eksik, atlandı.`);
      continue;
    }
    if (seenCodes.has(code)) {
      warnings.push(`${code}: Yinelenen belge kodu atlandı.`);
      continue;
    }
    seenCodes.add(code);

    const relatedTasks = Array.isArray(obj.relatedTasks)
      ? Array.from(
          new Set(
            obj.relatedTasks
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim().toUpperCase())
              .filter(Boolean),
          ),
        )
      : [];

    if (typeof obj.driveUrl === 'string' && obj.driveUrl.trim()) {
      driveLinks[code] = obj.driveUrl.trim();
    }

    documents.push({
      code,
      name,
      discipline:
        typeof obj.discipline === 'string' && obj.discipline.trim()
          ? obj.discipline.trim()
          : 'Genel',
      revision:
        typeof obj.revision === 'string' && obj.revision.trim()
          ? obj.revision.trim()
          : 'Rev.01',
      date: normalizeIsoDateOrNull(obj.date),
      status:
        typeof obj.status === 'string' && obj.status.trim()
          ? obj.status.trim()
          : 'Uygulamada',
      relatedTasks,
      fileName: typeof obj.fileName === 'string' ? obj.fileName.trim() : '',
      note: typeof obj.note === 'string' ? obj.note.trim() : '',
    });
  }

  if (documents.length === 0) {
    return {
      documents: [],
      driveLinks: {},
      errors: ['İçe aktarılacak geçerli belge kaydı bulunamadı.'],
      warnings,
    };
  }

  return { documents, driveLinks, errors: [], warnings };
}

function escapeCsvCell(value: string): string {
  if (/[";,\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildDocumentsRegisterCsv(
  documents: readonly DocumentImport[],
  driveLinks?: Record<string, string>,
): string {
  const headers = [
    'BelgeKodu',
    'BelgeAdi',
    'Disiplin',
    'Revizyon',
    'Tarih',
    'Durum',
    'IliskiliGorevler',
    'DosyaAdi',
    'DriveLink',
    'Not',
  ];
  const rows = documents.map((doc) => [
    doc.code,
    doc.name,
    doc.discipline,
    doc.revision,
    doc.date ?? '',
    doc.status,
    (doc.relatedTasks ?? []).join(', '),
    doc.fileName,
    driveLinks?.[doc.code] ?? '',
    doc.note,
  ]);
  const lines = [headers, ...rows].map((row) =>
    row.map((cell) => escapeCsvCell(String(cell ?? ''))).join(';'),
  );
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function mergeDocumentLists(
  current: readonly DocumentImport[],
  incoming: readonly DocumentImport[],
): { next: DocumentImport[]; created: number; updated: number } {
  const byCode = new Map<string, DocumentImport>();
  const order: string[] = [];
  for (const doc of current) {
    const key = doc.code.trim().toUpperCase();
    if (!byCode.has(key)) order.push(key);
    byCode.set(key, { ...doc, code: key, relatedTasks: [...(doc.relatedTasks ?? [])] });
  }
  let created = 0;
  let updated = 0;
  for (const doc of incoming) {
    const key = doc.code.trim().toUpperCase();
    if (!key) continue;
    const existing = byCode.get(key);
    if (existing) {
      byCode.set(key, {
        ...existing,
        ...doc,
        code: key,
        relatedTasks: [...(doc.relatedTasks ?? existing.relatedTasks ?? [])],
      });
      updated += 1;
    } else {
      order.push(key);
      byCode.set(key, {
        ...doc,
        code: key,
        relatedTasks: [...(doc.relatedTasks ?? [])],
      });
      created += 1;
    }
  }
  return {
    next: order
      .map((code) => byCode.get(code))
      .filter((doc): doc is DocumentImport => doc !== undefined),
    created,
    updated,
  };
}
