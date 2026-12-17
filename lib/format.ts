import { resolvePublicAssetUrl } from './app-config.ts';
import type {
  ConfirmationImport,
  DocumentImport,
  ReportImport,
  TaskImport,
} from './plan-import';

export type View =
  | 'overview'
  | 'drawings'
  | 'plan'
  | 'rooms'
  | 'procurement'
  | 'reports'
  | 'documents'
  | 'coordination'
  | 'chat'
  | 'admin';

export type DisplayWorkstream = {
  name: string;
  detail: string;
  progress: number;
  tone: string;
};

export type DisplayDocument = {
  name: string;
  code: string;
  type: string;
  revision: string;
  date: string;
  rawDate?: string | null;
  status: string;
  discipline?: string;
  fileName?: string;
  note?: string;
  relatedTasks?: string[];
};

export type DisplayCoordination = {
  code: string;
  title: string;
  discipline: string;
  source: string;
  owner: string;
  dueDate: string | null;
  status: string;
  priority: string;
  decision: string;
  closingDocument: string;
};

export type TaskPatch = Partial<
  Pick<
    TaskImport,
    'progress' | 'status' | 'delayDays' | 'note' | 'startDate' | 'endDate'
  >
>;

export const TEMPLATE_URL = resolvePublicAssetUrl('IS_PLANI_SABLONU_V1.xlsx');

export const statusStyles: Record<string, string> = {
  'Devam ediyor': 'border-[#a9d6c9] bg-[#e7f5ef] text-[#28715e]',
  'Devam Ediyor': 'border-[#a9d6c9] bg-[#e7f5ef] text-[#28715e]',
  'Teyit Bekliyor': 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
  Tamamlandı: 'border-[#b9d6c4] bg-[#edf8ef] text-[#37734a]',
  Bekliyor: 'border-[#d8dfe0] bg-[#f1f4f4] text-[#687878]',
  Planlandı: 'border-[#d8dfe0] bg-[#f1f4f4] text-[#687878]',
  Açık: 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
  Kapatıldı: 'border-[#b9d6c4] bg-[#edf8ef] text-[#37734a]',
  Hariç: 'border-[#d8dfe0] bg-[#f1f4f4] text-[#687878]',
  Gecikiyor: 'border-[#f0c9bd] bg-[#fff0eb] text-[#a4543d]',
  Uygun: 'border-[#b9d6c4] bg-[#edf8ef] text-[#37734a]',
  'Kesin Teslim': 'border-[#b9d6c4] bg-[#edf8ef] text-[#37734a]',
  'Teslim Edildi': 'border-[#b9d6c4] bg-[#edf8ef] text-[#37734a]',
  Eksik: 'border-[#f0c9bd] bg-[#fff0eb] text-[#a4543d]',
  Eksikli: 'border-[#f0c9bd] bg-[#fff0eb] text-[#a4543d]',
  Uygulanmaz: 'border-[#d8dfe0] bg-[#f1f4f4] text-[#687878]',
  Onaylandı: 'border-[#b9d6c4] bg-[#edf8ef] text-[#286843]',
  'Şartlı Onay': 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
  'Red / Çakışma': 'border-[#e8b4aa] bg-[#fff0ed] text-[#9f3124]',
  'Çakışma Var': 'border-[#e8b4aa] bg-[#fff0ed] text-[#9f3124]',
};

const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
});

const auditDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const monthFormatter = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function asDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined): string {
  const date = asDate(value);
  return date ? dateFormatter.format(date) : 'Tarih teyit bekliyor';
}

export function formatShortDate(value: string | null): string {
  const date = asDate(value);
  return date ? shortDateFormatter.format(date).replace('.', '') : '—';
}

export function formatDateRange(
  start: string | null,
  end: string | null,
): string {
  if (!start && !end) return 'Tarih teyit bekliyor';
  if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
  return formatDate(start ?? end);
}

export function formatAuditDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Tarih teyit bekliyor'
    : auditDateFormatter.format(date);
}

export function formatMonth(value: string | null): string {
  const date = asDate(value);
  return date
    ? monthFormatter.format(date).toLocaleUpperCase('tr-TR')
    : 'TAKVİM BEKLENİYOR';
}

export function buildWorkstreams(tasks: TaskImport[]): DisplayWorkstream[] {
  const grouped = new Map<string, TaskImport[]>();
  for (const task of tasks) {
    const list = grouped.get(task.phase) ?? [];
    list.push(task);
    grouped.set(task.phase, list);
  }
  const tones = ['green', 'blue', 'gold', 'teal', 'slate', 'gray'];
  return Array.from(grouped.entries()).map(([name, phaseTasks], index) => {
    const values = phaseTasks
      .map((task) => task.progress)
      .filter((value): value is number => value !== null);
    return {
      name,
      detail: `${phaseTasks.length} iş kalemi · şablon planı`,
      progress: values.length
        ? Math.round(
            values.reduce((sum, value) => sum + value, 0) / values.length,
          )
        : 0,
      tone: tones[index % tones.length] ?? 'green',
    };
  });
}

export function buildDocuments(items: DocumentImport[]): DisplayDocument[] {
  return items.map((document) => ({
    name: document.name,
    code: document.code,
    type: document.fileName
      ? (document.fileName.split('.').pop()?.toUpperCase() ?? 'BELGE')
      : 'BELGE',
    revision: document.revision || 'Revizyon teyit bekliyor',
    date: formatDate(document.date),
    rawDate: document.date ?? null,
    status: document.status || 'Teyit Bekliyor',
    discipline: document.discipline || 'Genel',
    fileName: document.fileName || '',
    note: document.note || '',
    relatedTasks: document.relatedTasks ?? [],
  }));
}

export function buildCoordination(
  items: ConfirmationImport[],
): DisplayCoordination[] {
  return items.map((item) => ({
    code: item.code,
    title: item.subject,
    discipline: item.discipline || 'Disiplin teyit bekliyor',
    source: item.source || 'Kaynak teyit bekliyor',
    owner: item.owner || 'Sorumlu teyit bekliyor',
    dueDate: item.dueDate,
    status: item.status,
    priority: item.status === 'Teyit Bekliyor' ? 'Yüksek' : 'Normal',
    decision: item.decision,
    closingDocument: item.closingDocument,
  }));
}

export function getReportSummary(reports: ReportImport[]): ReportImport | null {
  if (!reports.length) return null;
  return reports.reduce((latest, candidate) => {
    const endDiff = candidate.periodEnd.localeCompare(latest.periodEnd);
    if (endDiff !== 0) return endDiff > 0 ? candidate : latest;
    const startDiff = candidate.periodStart.localeCompare(latest.periodStart);
    if (startDiff !== 0) return startDiff > 0 ? candidate : latest;
    return candidate.code.localeCompare(latest.code) > 0 ? candidate : latest;
  });
}
