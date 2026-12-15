export const PLAN_STATUSES = [
  'Planlandı',
  'Devam Ediyor',
  'Bekliyor',
  'Teyit Bekliyor',
  'Tamamlandı',
  'Hariç',
] as const;

export const CONFIRMATION_STATUSES = [
  'Açık',
  'Teyit Bekliyor',
  'Kapatıldı',
  'Hariç',
] as const;

export type PlanStatus = (typeof PLAN_STATUSES)[number];
export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

export type ProjectImport = {
  code: string;
  name: string;
  location: string;
  client: string;
  manager: string;
  startDate: string | null;
  targetDate: string | null;
  template: string;
};

export type TaskImport = {
  phase: string;
  phaseOrder: number | null;
  code: string;
  name: string;
  description: string;
  owner: string;
  contractor: string;
  startDate: string | null;
  endDate: string | null;
  actualStartDate: string | null;
  actualEndDate: string | null;
  progress: number | null;
  status: PlanStatus;
  priority: string;
  delayDays: number;
  dependencies: string[];
  sourceDocument: string;
  revision: string;
  note: string;
};

export type DocumentImport = {
  code: string;
  name: string;
  discipline: string;
  revision: string;
  date: string | null;
  status: string;
  relatedTasks: string[];
  fileName: string;
  note: string;
};

export type ConfirmationImport = {
  code: string;
  subject: string;
  discipline: string;
  owner: string;
  dueDate: string | null;
  status: ConfirmationStatus;
  source: string;
  decision: string;
  closingDocument: string;
};

export type ReportImport = {
  code: string;
  periodStart: string;
  periodEnd: string;
  reportDate: string | null;
  recordType: string;
  generalNote: string;
  progressNote: string;
  teamNote: string;
  safetyQualityNote: string;
  sourceDocument: string;
};

export type PlanPackage = {
  project: ProjectImport;
  tasks: TaskImport[];
  documents: DocumentImport[];
  confirmations: ConfirmationImport[];
  reports: ReportImport[];
  sourceFileName: string;
  sourceFormat: 'xlsx' | 'csv' | 'json';
};

export type ImportIssue = {
  severity: 'error' | 'warning';
  sheet: string;
  row: number | null;
  field: string | null;
  message: string;
};

export type PlanImportResult = {
  data: PlanPackage | null;
  issues: ImportIssue[];
  preview: TaskImport[];
  sheetNames: string[];
};

type RawRow = Record<string, unknown>;
type RawSheets = Map<string, RawRow[]>;

const PROJECT_FIELDS = [
  'ProjeKodu',
  'ProjeAdi',
  'Lokasyon',
  'Musteri',
  'ProjeYoneticisi',
  'BaslangicTarihi',
  'HedefTarihi',
  'Sablon',
] as const;

const PLAN_FIELDS = [
  'Faz',
  'FazSira',
  'GorevKodu',
  'IsKalemi',
  'Aciklama',
  'Sorumlu',
  'Taseron',
  'Baslangic',
  'Bitis',
  'GercekBaslangic',
  'GercekBitis',
  'Ilerleme',
  'Durum',
  'Oncelik',
  'GecikmeGun',
  'Bagimliliklar',
  'KaynakBelge',
  'Revizyon',
  'Not',
] as const;

const DOCUMENT_FIELDS = [
  'BelgeKodu',
  'BelgeAdi',
  'Disiplin',
  'Revizyon',
  'BelgeTarihi',
  'Durum',
  'IlgiliGorevler',
  'DosyaAdi',
  'Not',
] as const;

const CONFIRMATION_FIELDS = [
  'TeyitKodu',
  'Konu',
  'Disiplin',
  'Sorumlu',
  'SonTarih',
  'Durum',
  'Kaynak',
  'Karar',
  'KapanisBelgesi',
] as const;

export const REPORT_FIELDS = [
  'RaporKodu',
  'DonemBaslangic',
  'DonemBitis',
  'RaporTarihi',
  'KayitTipi',
  'GenelNot',
  'IlerlemeNotu',
  'EkipNotu',
  'ISGKaliteNotu',
  'KaynakBelge',
] as const;

const PLAN_STATUS_SET = new Set<string>(PLAN_STATUSES);
const CONFIRMATION_STATUS_SET = new Set<string>(CONFIRMATION_STATUSES);

function normalizeName(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLocaleUpperCase('tr-TR')
    .replace(/[\s_-]+/g, '');
}

function sheetName(value: string): string {
  const normalized = normalizeName(value);
  if (normalized === 'PROJE') return 'PROJE';
  if (normalized === 'PLAN') return 'PLAN';
  if (normalized === 'BELGELER') return 'BELGELER';
  if (normalized === 'TEYITLER') return 'TEYITLER';
  if (normalized === 'RAPORLAR') return 'RAPORLAR';
  return value.trim();
}

function isRecord(value: unknown): value is RawRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toRows(value: unknown): RawRow[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  return isRecord(value) ? [value] : [];
}

function clean(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.replace(/^\uFEFF/, '').trim();
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return JSON.stringify(value) ?? '';
}

function hasRowData(row: RawRow): boolean {
  return Object.values(row).some((value) => clean(value) !== '');
}

function dataRows(rows: RawRow[]): RawRow[] {
  return rows.filter(hasRowData);
}

function getValue(row: RawRow, field: string): string {
  const wanted = normalizeName(field);
  const key = Object.keys(row).find(
    (candidate) => normalizeName(candidate) === wanted,
  );
  return key ? clean(row[key]) : '';
}

function hasField(rows: RawRow[], field: string): boolean {
  return rows.some((row) =>
    Object.keys(row).some(
      (candidate) => normalizeName(candidate) === normalizeName(field),
    ),
  );
}

function issue(
  issues: ImportIssue[],
  severity: ImportIssue['severity'],
  sheet: string,
  row: number | null,
  field: string | null,
  message: string,
) {
  issues.push({ severity, sheet, row, field, message });
}

function required(
  row: RawRow,
  field: string,
  sheet: string,
  rowNumber: number,
  issues: ImportIssue[],
): string {
  const value = getValue(row, field);
  if (!value) {
    issue(
      issues,
      'error',
      sheet,
      rowNumber,
      field,
      'Zorunlu alan boş bırakılamaz.',
    );
  }
  return value;
}

function optional(row: RawRow, field: string): string {
  return getValue(row, field);
}

function normalizeDateString(value: string): string {
  const turkishDate = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  if (turkishDate) {
    return `${turkishDate[3]}-${turkishDate[2]}-${turkishDate[1]}`;
  }
  return value;
}

function parseDate(
  value: string,
  sheet: string,
  rowNumber: number,
  field: string,
  issues: ImportIssue[],
  requiredValue = false,
): string | null {
  if (!value) {
    if (requiredValue) {
      issue(
        issues,
        'error',
        sheet,
        rowNumber,
        field,
        'Tarih zorunludur (YYYY-MM-DD veya GG.AA.YYYY).',
      );
    }
    return null;
  }
  const normalized = normalizeDateString(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    issue(
      issues,
      'error',
      sheet,
      rowNumber,
      field,
      'Tarih YYYY-MM-DD veya GG.AA.YYYY biçiminde olmalıdır.',
    );
    return null;
  }
  const date = new Date(`${normalized}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== normalized
  ) {
    issue(
      issues,
      'error',
      sheet,
      rowNumber,
      field,
      'Geçerli bir takvim tarihi girilmelidir.',
    );
    return null;
  }
  return normalized;
}

function parseInteger(
  value: string,
  sheet: string,
  rowNumber: number,
  field: string,
  issues: ImportIssue[],
  range?: { min: number; max: number },
): number | null {
  if (!value) return null;
  if (!/^\d+$/.test(value)) {
    issue(issues, 'error', sheet, rowNumber, field, 'Tam sayı bekleniyor.');
    return null;
  }
  const number = Number(value);
  if (range && (number < range.min || number > range.max)) {
    issue(
      issues,
      'error',
      sheet,
      rowNumber,
      field,
      `${range.min}–${range.max} arasında bir değer girilmelidir.`,
    );
    return null;
  }
  return number;
}

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function validateHeaders(
  sheets: RawSheets,
  sheet: string,
  fields: readonly string[],
  requiredFields: readonly string[],
  issues: ImportIssue[],
) {
  const rows = sheets.get(sheet) ?? [];
  for (const field of requiredFields) {
    if (!hasField(rows, field)) {
      issue(issues, 'error', sheet, null, field, 'Zorunlu kolon bulunamadı.');
    }
  }
  if (dataRows(rows).length === 0) {
    issue(
      issues,
      'error',
      sheet,
      null,
      null,
      'Sayfada en az bir veri satırı bulunmalıdır.',
    );
  }
  const known = new Set(fields.map(normalizeName));
  const headers = new Set(
    rows.flatMap((row) => Object.keys(row).map(normalizeName)),
  );
  for (const header of headers) {
    if (!known.has(header)) {
      const original = rows
        .flatMap((row) => Object.keys(row))
        .find((candidate) => normalizeName(candidate) === header);
      if (original) {
        issue(
          issues,
          'warning',
          sheet,
          null,
          original,
          'Tanımsız kolon içe aktarılmadan bırakıldı.',
        );
      }
    }
  }
}

function readProject(
  rows: RawRow[],
  issues: ImportIssue[],
): ProjectImport | null {
  const populatedRows = dataRows(rows);
  if (populatedRows.length !== 1) {
    issue(
      issues,
      'error',
      'PROJE',
      null,
      null,
      'PROJE sayfasında tam olarak bir satır bulunmalıdır.',
    );
  }
  const row = populatedRows[0];
  if (!row) return null;
  const project: ProjectImport = {
    code: required(row, 'ProjeKodu', 'PROJE', 2, issues),
    name: required(row, 'ProjeAdi', 'PROJE', 2, issues),
    location: optional(row, 'Lokasyon'),
    client: optional(row, 'Musteri'),
    manager: optional(row, 'ProjeYoneticisi'),
    startDate: parseDate(
      optional(row, 'BaslangicTarihi'),
      'PROJE',
      2,
      'BaslangicTarihi',
      issues,
    ),
    targetDate: parseDate(
      optional(row, 'HedefTarihi'),
      'PROJE',
      2,
      'HedefTarihi',
      issues,
    ),
    template: optional(row, 'Sablon') || 'construction-v1',
  };
  if (
    project.startDate &&
    project.targetDate &&
    project.startDate > project.targetDate
  ) {
    issue(
      issues,
      'error',
      'PROJE',
      2,
      'HedefTarihi',
      'Hedef tarihi başlangıç tarihinden önce olamaz.',
    );
  }
  return project;
}

function readTasks(rows: RawRow[], issues: ImportIssue[]): TaskImport[] {
  const tasks: TaskImport[] = [];
  const codes = new Set<string>();
  for (const [index, row] of dataRows(rows).entries()) {
    const rowNumber = index + 2;
    const code = required(row, 'GorevKodu', 'PLAN', rowNumber, issues);
    const task: TaskImport = {
      phase: required(row, 'Faz', 'PLAN', rowNumber, issues),
      phaseOrder: parseInteger(
        optional(row, 'FazSira'),
        'PLAN',
        rowNumber,
        'FazSira',
        issues,
      ),
      code,
      name: required(row, 'IsKalemi', 'PLAN', rowNumber, issues),
      description: optional(row, 'Aciklama'),
      owner: optional(row, 'Sorumlu'),
      contractor: optional(row, 'Taseron'),
      startDate: parseDate(
        optional(row, 'Baslangic'),
        'PLAN',
        rowNumber,
        'Baslangic',
        issues,
      ),
      endDate: parseDate(
        optional(row, 'Bitis'),
        'PLAN',
        rowNumber,
        'Bitis',
        issues,
      ),
      actualStartDate: parseDate(
        optional(row, 'GercekBaslangic'),
        'PLAN',
        rowNumber,
        'GercekBaslangic',
        issues,
      ),
      actualEndDate: parseDate(
        optional(row, 'GercekBitis'),
        'PLAN',
        rowNumber,
        'GercekBitis',
        issues,
      ),
      progress: parseInteger(
        optional(row, 'Ilerleme'),
        'PLAN',
        rowNumber,
        'Ilerleme',
        issues,
        {
          min: 0,
          max: 100,
        },
      ),
      status: 'Planlandı',
      priority: optional(row, 'Oncelik'),
      delayDays:
        parseInteger(
          optional(row, 'GecikmeGun'),
          'PLAN',
          rowNumber,
          'GecikmeGun',
          issues,
          { min: 0, max: 365 },
        ) ?? 0,
      dependencies: parseList(optional(row, 'Bagimliliklar')),
      sourceDocument: optional(row, 'KaynakBelge'),
      revision: optional(row, 'Revizyon'),
      note: optional(row, 'Not'),
    };
    const status = required(row, 'Durum', 'PLAN', rowNumber, issues);
    if (status && !PLAN_STATUS_SET.has(status)) {
      issue(
        issues,
        'error',
        'PLAN',
        rowNumber,
        'Durum',
        `Kontrollü değerlerden biri bekleniyor: ${PLAN_STATUSES.join(', ')}.`,
      );
    } else if (status) {
      task.status = status as PlanStatus;
    }
    if (task.startDate && task.endDate && task.startDate > task.endDate) {
      issue(
        issues,
        'error',
        'PLAN',
        rowNumber,
        'Bitis',
        'Bitiş tarihi başlangıç tarihinden önce olamaz.',
      );
    }
    if (!task.startDate || !task.endDate) {
      issue(
        issues,
        'warning',
        'PLAN',
        rowNumber,
        null,
        'Başlangıç veya bitiş tarihi yok; Gantt konumu göreli gösterilecek.',
      );
    }
    if (code && codes.has(code)) {
      issue(
        issues,
        'error',
        'PLAN',
        rowNumber,
        'GorevKodu',
        'Görev kodu aynı PLAN içinde benzersiz olmalıdır.',
      );
    }
    if (code) codes.add(code);
    tasks.push(task);
  }
  const knownCodes = new Set(tasks.map((task) => task.code));
  for (const [index, task] of tasks.entries()) {
    for (const dependency of task.dependencies) {
      if (!knownCodes.has(dependency)) {
        issue(
          issues,
          'error',
          'PLAN',
          index + 2,
          'Bagimliliklar',
          `Bağımlılık kodu bulunamadı: ${dependency}.`,
        );
      }
    }
  }
  return tasks;
}

function readDocuments(
  rows: RawRow[],
  issues: ImportIssue[],
): DocumentImport[] {
  const documents: DocumentImport[] = [];
  const codes = new Set<string>();
  for (const [index, row] of dataRows(rows).entries()) {
    const rowNumber = index + 2;
    const code = required(row, 'BelgeKodu', 'BELGELER', rowNumber, issues);
    const document: DocumentImport = {
      code,
      name: required(row, 'BelgeAdi', 'BELGELER', rowNumber, issues),
      discipline: optional(row, 'Disiplin'),
      revision: optional(row, 'Revizyon'),
      date: parseDate(
        optional(row, 'BelgeTarihi'),
        'BELGELER',
        rowNumber,
        'BelgeTarihi',
        issues,
      ),
      status: optional(row, 'Durum'),
      relatedTasks: parseList(optional(row, 'IlgiliGorevler')),
      fileName: optional(row, 'DosyaAdi'),
      note: optional(row, 'Not'),
    };
    if (code && codes.has(code)) {
      issue(
        issues,
        'error',
        'BELGELER',
        rowNumber,
        'BelgeKodu',
        'Belge kodu aynı sayfa içinde benzersiz olmalıdır.',
      );
    }
    if (code) codes.add(code);
    documents.push(document);
  }
  return documents;
}

function readConfirmations(
  rows: RawRow[],
  issues: ImportIssue[],
): ConfirmationImport[] {
  const confirmations: ConfirmationImport[] = [];
  const codes = new Set<string>();
  for (const [index, row] of dataRows(rows).entries()) {
    const rowNumber = index + 2;
    const code = required(row, 'TeyitKodu', 'TEYITLER', rowNumber, issues);
    const status = required(row, 'Durum', 'TEYITLER', rowNumber, issues);
    if (status && !CONFIRMATION_STATUS_SET.has(status)) {
      issue(
        issues,
        'error',
        'TEYITLER',
        rowNumber,
        'Durum',
        `Kontrollü değerlerden biri bekleniyor: ${CONFIRMATION_STATUSES.join(', ')}.`,
      );
    }
    const confirmation: ConfirmationImport = {
      code,
      subject: required(row, 'Konu', 'TEYITLER', rowNumber, issues),
      discipline: optional(row, 'Disiplin'),
      owner: optional(row, 'Sorumlu'),
      dueDate: parseDate(
        optional(row, 'SonTarih'),
        'TEYITLER',
        rowNumber,
        'SonTarih',
        issues,
      ),
      status: (status || 'Açık') as ConfirmationStatus,
      source: optional(row, 'Kaynak'),
      decision: optional(row, 'Karar'),
      closingDocument: optional(row, 'KapanisBelgesi'),
    };
    if (code && codes.has(code)) {
      issue(
        issues,
        'error',
        'TEYITLER',
        rowNumber,
        'TeyitKodu',
        'Teyit kodu aynı sayfa içinde benzersiz olmalıdır.',
      );
    }
    if (code) codes.add(code);
    confirmations.push(confirmation);
  }
  return confirmations;
}

function readReports(rows: RawRow[], issues: ImportIssue[]): ReportImport[] {
  const reports: ReportImport[] = [];
  const codes = new Set<string>();
  for (const [index, row] of dataRows(rows).entries()) {
    const rowNumber = index + 2;
    const code = required(row, 'RaporKodu', 'RAPORLAR', rowNumber, issues);
    const periodStart = parseDate(
      required(row, 'DonemBaslangic', 'RAPORLAR', rowNumber, issues),
      'RAPORLAR',
      rowNumber,
      'DonemBaslangic',
      issues,
      true,
    );
    const periodEnd = parseDate(
      required(row, 'DonemBitis', 'RAPORLAR', rowNumber, issues),
      'RAPORLAR',
      rowNumber,
      'DonemBitis',
      issues,
      true,
    );
    if (periodStart && periodEnd && periodStart > periodEnd) {
      issue(
        issues,
        'error',
        'RAPORLAR',
        rowNumber,
        'DonemBitis',
        'Dönem bitişi başlangıçtan önce olamaz.',
      );
    }
    const report: ReportImport = {
      code,
      periodStart: periodStart ?? '',
      periodEnd: periodEnd ?? '',
      reportDate: parseDate(
        optional(row, 'RaporTarihi'),
        'RAPORLAR',
        rowNumber,
        'RaporTarihi',
        issues,
      ),
      recordType: optional(row, 'KayitTipi'),
      generalNote: optional(row, 'GenelNot'),
      progressNote: optional(row, 'IlerlemeNotu'),
      teamNote: optional(row, 'EkipNotu'),
      safetyQualityNote: optional(row, 'ISGKaliteNotu'),
      sourceDocument: optional(row, 'KaynakBelge'),
    };
    if (code && codes.has(code)) {
      issue(
        issues,
        'error',
        'RAPORLAR',
        rowNumber,
        'RaporKodu',
        'Rapor kodu aynı sayfa içinde benzersiz olmalıdır.',
      );
    }
    if (code) codes.add(code);
    reports.push(report);
  }
  return reports;
}

function rowsFromJson(value: unknown): RawSheets {
  const sheets: RawSheets = new Map();
  if (!isRecord(value)) return sheets;
  const keys = Object.keys(value);
  for (const key of keys) {
    const name = sheetName(key);
    sheets.set(name, toRows(value[key]));
  }
  return sheets;
}

function parseCsvRows(text: string): RawRow[] {
  const source = text.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    const next = source[index + 1];
    if (character === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && next === '\n') index += 1;
      row.push(cell);
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error('CSV içinde kapanmamış tırnak var.');
  if (cell || row.length) {
    row.push(cell);
    if (row.some((item) => item.trim())) rows.push(row);
  }
  const headers = rows.shift() ?? [];
  return rows.map((values) =>
    headers.reduce<RawRow>((record, header, index) => {
      record[header] = values[index] ?? '';
      return record;
    }, {}),
  );
}

function pickFields(row: RawRow, fields: readonly string[]): RawRow {
  return fields.reduce<RawRow>((picked, field) => {
    const value = getValue(row, field);
    if (value) picked[field] = value;
    return picked;
  }, {});
}

function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semicolonCount = (firstLine.match(/;/g) ?? []).length;
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  if (semicolonCount > commaCount && semicolonCount >= tabCount) return ';';
  if (tabCount > commaCount && tabCount > semicolonCount) return '\t';
  return ',';
}

function validateAndBuild(
  sheets: RawSheets,
  fileName: string,
  format: PlanPackage['sourceFormat'],
): PlanImportResult {
  const issues: ImportIssue[] = [];
  const projectRows = sheets.get('PROJE') ?? [];
  const planRows = sheets.get('PLAN') ?? [];
  const documentRows = sheets.get('BELGELER');
  const confirmationRows = sheets.get('TEYITLER');
  const reportRows = sheets.get('RAPORLAR');

  validateHeaders(
    sheets,
    'PROJE',
    PROJECT_FIELDS,
    ['ProjeKodu', 'ProjeAdi'],
    issues,
  );
  validateHeaders(
    sheets,
    'PLAN',
    PLAN_FIELDS,
    ['Faz', 'GorevKodu', 'IsKalemi', 'Durum'],
    issues,
  );
  if (documentRows)
    validateHeaders(
      sheets,
      'BELGELER',
      DOCUMENT_FIELDS,
      ['BelgeKodu', 'BelgeAdi'],
      issues,
    );
  if (confirmationRows)
    validateHeaders(
      sheets,
      'TEYITLER',
      CONFIRMATION_FIELDS,
      ['TeyitKodu', 'Konu', 'Durum'],
      issues,
    );
  if (reportRows)
    validateHeaders(
      sheets,
      'RAPORLAR',
      REPORT_FIELDS,
      ['RaporKodu', 'DonemBaslangic', 'DonemBitis'],
      issues,
    );

  const project = readProject(projectRows, issues);
  const tasks = readTasks(planRows, issues);
  const documents = documentRows ? readDocuments(documentRows, issues) : [];
  const confirmations = confirmationRows
    ? readConfirmations(confirmationRows, issues)
    : [];
  const reports = reportRows ? readReports(reportRows, issues) : [];
  const hasErrors = issues.some((item) => item.severity === 'error');

  return {
    data:
      project && !hasErrors
        ? {
            project,
            tasks,
            documents,
            confirmations,
            reports,
            sourceFileName: fileName,
            sourceFormat: format,
          }
        : null,
    issues,
    preview: tasks.slice(0, 8),
    sheetNames: Array.from(sheets.keys()),
  };
}

const MAX_PLAN_FILE_BYTES = 5 * 1024 * 1024;
const MAX_WORKBOOK_SHEETS = 20;
const MAX_SHEET_ROWS = 5_000;
const MAX_SHEET_COLUMNS = 100;

export type ReportImportResult = {
  reports: ReportImport[];
  issues: ImportIssue[];
};

/** Report-only import: never reads or mutates project/task data. */
export async function parseReportFile(file: File): Promise<ReportImportResult> {
  try {
    if (file.size > MAX_PLAN_FILE_BYTES)
      throw new Error('Dosya en fazla 5 MB olabilir.');
    const extension = file.name.split('.').pop()?.toLowerCase();
    let rows: RawRow[];
    if (extension === 'csv') {
      rows = parseCsvRows(await file.text());
    } else if (extension === 'xlsx') {
      const { default: readExcelFile } =
        await import('read-excel-file/browser');
      const workbook = await readExcelFile(await file.arrayBuffer());
      if (workbook.length > MAX_WORKBOOK_SHEETS)
        throw new Error('En fazla 20 sayfa olabilir.');
      const reportSheet = workbook.find(
        (sheet) => sheetName(sheet.sheet) === 'RAPORLAR',
      );
      if (!reportSheet) throw new Error('RAPORLAR sayfası bulunamadı.');
      if (reportSheet.data.some((row) => row.length > MAX_SHEET_COLUMNS))
        throw new Error('En fazla 100 kolon olabilir.');
      rows = sheetRows(reportSheet.data);
    } else {
      throw new Error('Rapor aktarımı için .xlsx veya .csv seçin.');
    }
    if (rows.length > 500)
      throw new Error('Bir seferde en fazla 500 rapor aktarılabilir.');
    const issues: ImportIssue[] = [];
    validateHeaders(
      new Map([['RAPORLAR', rows]]),
      'RAPORLAR',
      REPORT_FIELDS,
      ['RaporKodu', 'DonemBaslangic', 'DonemBitis'],
      issues,
    );
    const reports = readReports(rows, issues);
    for (const [index, report] of reports.entries()) {
      if (
        Object.values(report).some(
          (value) => typeof value === 'string' && value.length > 10000,
        )
      ) {
        issue(
          issues,
          'error',
          'RAPORLAR',
          index + 2,
          null,
          'Bir alan en fazla 10.000 karakter olabilir.',
        );
      }
    }
    return { reports, issues };
  } catch (error) {
    return {
      reports: [],
      issues: [
        {
          severity: 'error',
          sheet: 'DOSYA',
          row: null,
          field: null,
          message: error instanceof Error ? error.message : 'Dosya okunamadı.',
        },
      ],
    };
  }
}

function sheetRows(data: unknown[][]): RawRow[] {
  const [headerRow = [], ...rows] = data;
  const headers = headerRow.map(clean);
  return rows.map((row) =>
    Object.fromEntries(
      headers
        .map((header, index) => [header, row[index] ?? ''] as const)
        .filter(([header]) => header !== ''),
    ),
  );
}

function fileError(message: string): PlanImportResult {
  return {
    data: null,
    issues: [
      {
        severity: 'error',
        sheet: 'DOSYA',
        row: null,
        field: null,
        message,
      },
    ],
    preview: [],
    sheetNames: [],
  };
}

export async function parsePlanFile(file: File): Promise<PlanImportResult> {
  if (file.size > MAX_PLAN_FILE_BYTES) {
    return fileError(
      'Dosya en fazla 5 MB olabilir. Büyük planları fazlara ayırın.',
    );
  }

  const extension = file.name.split('.').pop()?.toLocaleLowerCase('en-US');
  if (!extension || !['xlsx', 'csv', 'json'].includes(extension)) {
    return fileError('Sadece .xlsx, .csv veya .json dosyası yüklenebilir.');
  }

  try {
    if (extension === 'json') {
      const json = JSON.parse(await file.text()) as unknown;
      return validateAndBuild(rowsFromJson(json), file.name, 'json');
    }
    if (extension === 'csv') {
      const rows = parseCsvRows(await file.text());
      const sheets: RawSheets = new Map([
        ['PLAN', rows.map((row) => pickFields(row, PLAN_FIELDS))],
      ]);
      if (
        rows[0] &&
        hasField(rows, 'ProjeKodu') &&
        hasField(rows, 'ProjeAdi')
      ) {
        sheets.set('PROJE', [pickFields(rows[0], PROJECT_FIELDS)]);
      }
      return validateAndBuild(sheets, file.name, 'csv');
    }
    const { default: readExcelFile } = await import('read-excel-file/browser');
    const workbook = await readExcelFile(await file.arrayBuffer());
    if (workbook.length > MAX_WORKBOOK_SHEETS) {
      return fileError(
        `Çalışma kitabında en fazla ${MAX_WORKBOOK_SHEETS} sayfa olabilir.`,
      );
    }
    const sheets: RawSheets = new Map();
    for (const worksheet of workbook) {
      const rowCount = worksheet.data.length;
      const columnCount = worksheet.data.reduce(
        (largest, row) => Math.max(largest, row.length),
        0,
      );
      if (rowCount > MAX_SHEET_ROWS || columnCount > MAX_SHEET_COLUMNS) {
        return fileError(
          `${worksheet.sheet} sayfası en fazla ${MAX_SHEET_ROWS} satır ve ${MAX_SHEET_COLUMNS} sütun içerebilir.`,
        );
      }
      sheets.set(sheetName(worksheet.sheet), sheetRows(worksheet.data));
    }
    return validateAndBuild(sheets, file.name, 'xlsx');
  } catch (error) {
    return {
      data: null,
      issues: [
        {
          severity: 'error',
          sheet: 'DOSYA',
          row: null,
          field: null,
          message: `Dosya okunamadı: ${error instanceof Error ? error.message : 'bilinmeyen okuma hatası'}.`,
        },
      ],
      preview: [],
      sheetNames: [],
    };
  }
}
