import {
  ISSUE_DISCIPLINES,
  ISSUE_FLOORS,
  ISSUE_PRIORITIES,
  KANBAN_STAGES,
  appendIssueNote,
  enrichIssue,
  inferIssueFloor,
  nextIssueCode,
  normalizeIssueDiscipline,
  parseIssueMeta,
  serializeIssueSource,
  stageToDbStatus,
  transitionIssueStage,
  type IssueDiscipline,
  type IssueFloor,
  type IssuePriority,
  type KanbanStageId,
} from './field-issues.ts';
import {
  PLAN_STATUSES,
  type ConfirmationImport,
  type DocumentImport,
  type PlanStatus,
  type ReportImport,
  type TaskImport,
} from './plan-import.ts';
import {
  PROCUREMENT_STAGES,
  type ProcurementPackage,
  type ProcurementRisk,
  type ProcurementStageId,
} from './procurement.ts';
import {
  CHECK_STATUSES,
  HANDOVER_DECISIONS,
  computeRoomProgress,
  type CheckStatus,
  type HandoverDecision,
  type PhaseHandover,
  type PunchItem,
  type RoomHandover,
  type RoomPhaseNumber,
} from './room-handover.ts';
import type { DailyManpowerEntry } from './site-ops.ts';
import {
  mergeDocumentDriveLinks,
  mergeManpowerLogs,
  mergeProcurementPackages,
} from './state-merge.ts';
import { generateUniqueWeeklyReportCode } from './weekly-report.ts';

export const AI_MASTER_SCHEMA_VERSION = 'santiye-ai-master-v1' as const;

export type AiMasterTemplatePackage = {
  schemaVersion: typeof AI_MASTER_SCHEMA_VERSION;
  exportedAt: string;
  project: {
    code: string;
    name: string;
    location: string;
    targetDate: string | null;
  };
  aiInstructions: {
    role: string;
    rules: string[];
    validEnums: {
      taskStatus: readonly PlanStatus[];
      roomCheckStatus: readonly CheckStatus[];
      roomHandoverDecision: readonly HandoverDecision[];
      kanbanStage: readonly string[];
      kanbanPriority: readonly IssuePriority[];
      kanbanDiscipline: readonly IssueDiscipline[];
      kanbanFloor: readonly IssueFloor[];
      procurementStage: readonly ProcurementStageId[];
      procurementRisk: readonly ProcurementRisk[];
    };
  };
  referenceCatalog: {
    tasks: Array<{
      code: string;
      phase: string;
      name: string;
      status: PlanStatus;
      progress: number | null;
      startDate: string | null;
      endDate: string | null;
      delayDays: number;
      owner: string;
      note: string;
    }>;
    rooms: Array<{
      code: string;
      name: string;
      floor: string;
      regime: string;
      percent: number;
      openPunchCount: number;
      checklist: Array<{ code: string; title: string; status: CheckStatus }>;
      handovers: Array<{
        code: PhaseHandover['code'];
        decision: HandoverDecision;
      }>;
      openPunches: Array<{
        id: string;
        description: string;
        owner: string;
        dueDate: string | null;
      }>;
    }>;
    kanban: Array<{
      code: string;
      subject: string;
      stage: KanbanStageId;
      status: ConfirmationImport['status'];
      discipline: IssueDiscipline;
      floor: IssueFloor;
      priority: IssuePriority;
      owner: string;
      dueDate: string | null;
    }>;
    procurement: Array<{
      code: string;
      title: string;
      stage: ProcurementStageId;
      risk: ProcurementRisk;
      supplier: string;
      targetDelivery: string;
      targetInstallEnd: string;
    }>;
    manpowerRecent: DailyManpowerEntry[];
    documents: Array<{
      code: string;
      name: string;
      discipline: string;
      revision: string;
      date: string | null;
      status: string;
      driveUrl: string;
    }>;
    recentReports: Array<{
      code: string;
      periodStart: string;
      periodEnd: string;
      recordType: string;
    }>;
  };
  updates: {
    weeklyReport: {
      periodStart: string;
      periodEnd: string;
      reportDate?: string;
      recordType?: string;
      generalNote: string;
      progressNote: string;
      teamNote: string;
      safetyQualityNote: string;
    } | null;
    taskUpdates: Array<{
      code: string;
      status?: PlanStatus;
      progress?: number;
      delayDays?: number;
      startDate?: string;
      endDate?: string;
      actualStartDate?: string;
      actualEndDate?: string;
      owner?: string;
      contractor?: string;
      note?: string;
    }>;
    roomUpdates: Array<{
      code: string;
      checklistUpdates?: Array<{
        code: string;
        status?: CheckStatus;
        note?: string;
      }>;
      handoverUpdates?: Array<{
        code: PhaseHandover['code'];
        decision?: HandoverDecision;
        note?: string;
      }>;
      newPunchItems?: Array<{
        phase?: RoomPhaseNumber;
        description: string;
        owner?: string;
        dueDate?: string;
      }>;
      punchClosures?: Array<{
        idOrDescription: string;
        closingNote?: string;
      }>;
      fieldNote?: string;
    }>;
    kanbanUpdates: Array<{
      code: string;
      stage?: KanbanStageId;
      priority?: IssuePriority;
      floor?: IssueFloor;
      discipline?: IssueDiscipline;
      owner?: string;
      dueDate?: string;
      closingDocument?: string;
      note?: string;
    }>;
    newKanbanItems: Array<{
      subject: string;
      discipline?: IssueDiscipline;
      floor?: IssueFloor;
      priority?: IssuePriority;
      stage?: KanbanStageId;
      owner?: string;
      dueDate?: string;
      note?: string;
    }>;
    manpowerEntries: Array<{
      date: string;
      weather?: string;
      hseScore?: number;
      trades?: Partial<DailyManpowerEntry['trades']>;
      note?: string;
    }>;
    procurementUpdates: Array<{
      code: string;
      stage?: ProcurementStageId;
      risk?: ProcurementRisk;
      supplier?: string;
      orderDate?: string;
      targetDelivery?: string;
      targetInstallEnd?: string;
      budgetNote?: string;
      fieldNote?: string;
    }>;
    newProcurementPackages: Array<{
      code?: string;
      title: string;
      discipline?: string;
      supplier?: string;
      stage?: ProcurementStageId;
      risk?: ProcurementRisk;
      leadTimeWeeks?: number;
      targetDelivery?: string;
      targetInstallEnd?: string;
      fieldNote?: string;
    }>;
    documentUpdates: Array<{
      code: string;
      revision?: string;
      date?: string;
      status?: string;
      note?: string;
      driveUrl?: string;
    }>;
  };
};

export type PlannedTaskUpdate = {
  code: string;
  name: string;
  patch: Partial<
    Pick<
      TaskImport,
      | 'progress'
      | 'status'
      | 'delayDays'
      | 'startDate'
      | 'endDate'
      | 'actualStartDate'
      | 'actualEndDate'
      | 'owner'
      | 'contractor'
      | 'note'
    >
  >;
  changes: string[];
};

export type PlannedRoomUpdate = {
  code: string;
  name: string;
  floor: string;
  nextRoom: RoomHandover;
  changes: string[];
};

export type PlannedKanbanUpdate = {
  code: string;
  subject: string;
  patch: Partial<ConfirmationImport>;
  nextItem: ConfirmationImport;
  changes: string[];
};

export type PlannedDocumentUpdate = {
  code: string;
  name: string;
  metaPatch: Partial<
    Pick<DocumentImport, 'revision' | 'date' | 'status' | 'note'>
  >;
  driveUrl?: string;
  changes: string[];
};

export type PlannedProcurementUpdate = {
  code: string;
  title: string;
  nextPackage: ProcurementPackage;
  changes: string[];
};

export type AiMasterMergePlan = {
  schemaVersion: string;
  weeklyReport: ReportImport | null;
  taskUpdates: PlannedTaskUpdate[];
  roomUpdates: PlannedRoomUpdate[];
  kanbanUpdates: PlannedKanbanUpdate[];
  newKanbanItems: ConfirmationImport[];
  manpowerEntries: DailyManpowerEntry[];
  mergedManpower: DailyManpowerEntry[];
  procurementUpdates: PlannedProcurementUpdate[];
  newProcurementPackages: ProcurementPackage[];
  mergedProcurement: ProcurementPackage[];
  documentUpdates: PlannedDocumentUpdate[];
  mergedDocDriveLinks: Record<string, string>;
  warnings: string[];
  totalChanges: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normTr(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR');
}

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const ddmmyyyy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const day = (ddmmyyyy[1] ?? '').padStart(2, '0');
    const month = (ddmmyyyy[2] ?? '').padStart(2, '0');
    const year = ddmmyyyy[3] ?? '';
    return `${year}-${month}-${day}`;
  }
  return null;
}

function formatTrDateFromIso(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

function normalizePlanStatus(raw: unknown): PlanStatus | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = PLAN_STATUSES.find((status) => normTr(status) === s);
  if (exact) return exact;
  if (s.includes('tamam') || s === 'done' || s === 'bitti') return 'Tamamlandı';
  if (s.includes('devam') || s.includes('progress')) return 'Devam Ediyor';
  if (s.includes('teyit')) return 'Teyit Bekliyor';
  if (s.includes('bekli')) return 'Bekliyor';
  if (s.includes('plan')) return 'Planlandı';
  if (s.includes('haric') || s.includes('hariç')) return 'Hariç';
  return null;
}

function normalizeCheckStatus(raw: unknown): CheckStatus | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = CHECK_STATUSES.find((status) => normTr(status) === s);
  if (exact) return exact;
  if (
    s.includes('uygun') &&
    !s.includes('degil') &&
    !s.includes('değil') &&
    !s.includes('maz')
  ) {
    return 'Uygun';
  }
  if (s.includes('eksik') || s.includes('hatalı') || s.includes('red')) {
    return 'Eksik';
  }
  if (s.includes('uygulanmaz') || s === 'na' || s === 'n/a') {
    return 'Uygulanmaz';
  }
  if (s.includes('bekli')) return 'Bekliyor';
  return null;
}

function normalizeHandoverDecision(raw: unknown): HandoverDecision | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = HANDOVER_DECISIONS.find((dec) => normTr(dec) === s);
  if (exact) return exact;
  if (s.includes('kesin')) return 'Kesin Teslim';
  if (s.includes('uygun')) return 'Uygun';
  if (s.includes('eksik')) return 'Eksikli';
  if (s.includes('bekli')) return 'Bekliyor';
  return null;
}

function normalizeKanbanStage(raw: unknown): KanbanStageId | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  if (
    s === 'todo' ||
    s.includes('yapılacak') ||
    s.includes('yapilacak') ||
    s === 'açık' ||
    s === 'acik'
  ) {
    return 'todo';
  }
  if (s === 'in_progress' || s.includes('devam')) return 'in_progress';
  if (s === 'review' || s.includes('teyit') || s.includes('kontrol'))
    return 'review';
  if (
    s === 'done' ||
    s.includes('kapat') ||
    s.includes('tamam') ||
    s.includes('bitti')
  ) {
    return 'done';
  }
  if (s === 'excluded' || s.includes('hariç') || s.includes('haric')) {
    return 'excluded';
  }
  return null;
}

function normalizeIssuePriority(raw: unknown): IssuePriority | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = ISSUE_PRIORITIES.find((p) => normTr(p) === s);
  if (exact) return exact;
  if (s.includes('kritik') || s.includes('acil')) return 'Kritik';
  if (s.includes('yüksek') || s.includes('yuksek')) return 'Yüksek';
  if (s.includes('düşük') || s.includes('dusuk')) return 'Düşük';
  if (s.includes('normal')) return 'Normal';
  return null;
}

function normalizeIssueFloor(raw: unknown): IssueFloor | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = ISSUE_FLOORS.find((f) => normTr(f) === s);
  if (exact) return exact;
  return inferIssueFloor(s);
}

function normalizeProcurementStage(raw: unknown): ProcurementStageId | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  const exact = PROCUREMENT_STAGES.find(
    (st) =>
      st.id === s || normTr(st.label) === s || normTr(st.shortLabel) === s,
  );
  if (exact) return exact.id;
  if (s.includes('ihale') || s.includes('keşif') || s.includes('kesif'))
    return 'tender';
  if (s.includes('sipariş') || s.includes('siparis') || s.includes('order'))
    return 'ordered';
  if (s.includes('imalat') || s.includes('fabrika') || s.includes('üretim'))
    return 'manufacturing';
  if (s.includes('teslim') || s.includes('saha') || s.includes('deliver'))
    return 'delivered';
  if (s.includes('montaj') || s.includes('tamam') || s.includes('install'))
    return 'installed';
  return null;
}

function normalizeProcurementRisk(raw: unknown): ProcurementRisk | null {
  const s = normTr(cleanString(raw));
  if (!s) return null;
  if (s.includes('kritik')) return 'Kritik';
  if (s.includes('yüksek') || s.includes('yuksek')) return 'Yüksek';
  if (s.includes('normal')) return 'Normal';
  return null;
}

function clampNumber(raw: unknown, min: number, max: number): number | null {
  let num: number | null = null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    num = raw;
  } else if (typeof raw === 'string') {
    const cleaned = raw.replace('%', '').trim();
    if (cleaned) {
      const parsed = Number(cleaned);
      if (Number.isFinite(parsed)) num = parsed;
    }
  }
  if (num === null) return null;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function appendUniqueNote(
  existingNote: string,
  incomingNote: string,
  prefix: string,
): string {
  const cleanIncoming = incomingNote.trim();
  if (!cleanIncoming) return existingNote;
  const cleanExisting = (existingNote ?? '').trim();
  if (!cleanExisting) return `[${prefix}] ${cleanIncoming}`;
  if (cleanExisting.includes(cleanIncoming)) return cleanExisting;
  return `${cleanExisting}\n[${prefix}] ${cleanIncoming}`;
}

export function buildAiMasterTemplate(input: {
  project: {
    code: string;
    name: string;
    location: string;
    targetDate: string | null;
  };
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
  manpower: DailyManpowerEntry[];
  documents: DocumentImport[];
  docDriveLinks: Record<string, string>;
  reports: ReportImport[];
}): AiMasterTemplatePackage {
  const enrichedIssues = input.confirmations.map(enrichIssue);

  return {
    schemaVersion: AI_MASTER_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    project: {
      code: input.project.code,
      name: input.project.name,
      location: input.project.location,
      targetDate: input.project.targetDate,
    },
    aiInstructions: {
      role: 'Şantiye Proje AI Koordinatörü',
      rules: [
        'SADECE WhatsApp konuşmaları, saha notları ve toplantı tutanaklarına göre değişen veya yeni eklenen kalemleri updates nesnesi içine yaz.',
        'Dokunulmayan görev, mahal, Kanban, puantaj veya tedarik kalemlerini kesinlikle updates içine ekleme ve silme talebi üretme.',
        'referenceCatalog içindeki gerçek kodları (ör. PRJ-001, PRJ/101/001, ACL-001, SH-001, TED-001) kullan; yeni Kanban maddelerini newKanbanItems dizisine koy.',
        'Tarihleri YYYY-AA-GG formatında ver; cevabı geçerli tek bir JSON nesnesi (tercihen ```json ... ``` bloğu içinde) olarak döndür.',
      ],
      validEnums: {
        taskStatus: PLAN_STATUSES,
        roomCheckStatus: CHECK_STATUSES,
        roomHandoverDecision: HANDOVER_DECISIONS,
        kanbanStage: KANBAN_STAGES.map((s) => `${s.id} (${s.label})`),
        kanbanPriority: ISSUE_PRIORITIES,
        kanbanDiscipline: ISSUE_DISCIPLINES,
        kanbanFloor: ISSUE_FLOORS,
        procurementStage: PROCUREMENT_STAGES.map((s) => s.id),
        procurementRisk: ['Kritik', 'Yüksek', 'Normal'],
      },
    },
    referenceCatalog: {
      tasks: input.tasks.map((task) => ({
        code: task.code,
        phase: task.phase,
        name: task.name,
        status: task.status,
        progress: task.progress,
        startDate: task.startDate,
        endDate: task.endDate,
        delayDays: task.delayDays,
        owner: task.owner,
        note: task.note,
      })),
      rooms: input.rooms.map((room) => {
        const progress = computeRoomProgress(room);
        return {
          code: room.code,
          name: room.name,
          floor: room.floor,
          regime: room.regime,
          percent: progress.percent,
          openPunchCount: progress.openPunchCount,
          checklist: room.checklist.map((item) => ({
            code: item.code,
            title: item.title,
            status: item.status,
          })),
          handovers: room.handovers.map((ho) => ({
            code: ho.code,
            decision: ho.decision,
          })),
          openPunches: room.punchList
            .filter((punch) => punch.status === 'Açık')
            .map((punch) => ({
              id: punch.id,
              description: punch.description,
              owner: punch.owner,
              dueDate: punch.dueDate,
            })),
        };
      }),
      kanban: enrichedIssues.map((entry) => ({
        code: entry.item.code,
        subject: entry.item.subject,
        stage: entry.stage,
        status: entry.item.status,
        discipline: entry.disciplineKey,
        floor: entry.floor,
        priority: entry.priority,
        owner: entry.item.owner,
        dueDate: entry.item.dueDate,
      })),
      procurement: input.procurement.map((pkg) => ({
        code: pkg.code,
        title: pkg.title,
        stage: pkg.stage,
        risk: pkg.risk,
        supplier: pkg.supplier,
        targetDelivery: pkg.targetDelivery,
        targetInstallEnd: pkg.targetInstallEnd,
      })),
      manpowerRecent: [...input.manpower]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 14),
      documents: input.documents.map((doc) => ({
        code: doc.code,
        name: doc.name,
        discipline: doc.discipline,
        revision: doc.revision,
        date: doc.date,
        status: doc.status,
        driveUrl: input.docDriveLinks[doc.code] ?? '',
      })),
      recentReports: [...input.reports]
        .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
        .slice(0, 5)
        .map((r) => ({
          code: r.code,
          periodStart: r.periodStart,
          periodEnd: r.periodEnd,
          recordType: r.recordType,
        })),
    },
    updates: {
      weeklyReport: null,
      taskUpdates: [],
      roomUpdates: [],
      kanbanUpdates: [],
      newKanbanItems: [],
      manpowerEntries: [],
      procurementUpdates: [],
      newProcurementPackages: [],
      documentUpdates: [],
    },
  };
}

export function buildAiMasterPrompt(input: {
  projectCode: string;
  projectName: string;
  targetDate: string | null;
  todayIso: string;
}): string {
  return [
    `Ekteki "${input.projectCode}" (${input.projectName}) Master Şablon JSON dosyasını incele. Hedef teslim: ${input.targetDate ?? 'Belirtilmedi'}, referans tarih: ${input.todayIso}.`,
    '',
    'Aşağıya yapıştıracağım WhatsApp mesajları, saha notları ve toplantı kararlarını analiz et ve şablondaki "updates" bölümünü YALNIZCA değişen veya yeni eklenen kalemlerle doldur.',
    '',
    'KESİN KURALLAR:',
    '1. Dokunulmayan hiçbir görevi, mahali, Kanban maddesini, puantaj gününü veya tedarik paketini JSON çıktısına koyma.',
    '2. Mevcut verileri/fotoğrafları/onayları silme; ekleme/güncelleme mantığı kullan.',
    '3. referenceCatalog içindeki gerçek kodları kullan (task code, mahal code, SH-xxx/ACL-xxx, TED-xxx).',
    '4. Çıktı olarak SADECE geçerli tek bir ```json ... ``` bloğu ver.',
    '',
    'Beklenen JSON yapısı:',
    '{',
    '  "schemaVersion": "santiye-ai-master-v1",',
    '  "updates": {',
    '    "weeklyReport": { "periodStart": "YYYY-AA-GG", "periodEnd": "YYYY-AA-GG", "generalNote": "...", "progressNote": "...", "teamNote": "...", "safetyQualityNote": "..." },',
    '    "taskUpdates": [{ "code": "PRJ-001", "status": "Devam Ediyor", "progress": 65, "note": "Kısa saha notu" }],',
    '    "roomUpdates": [{ "code": "PRJ/...", "checklistUpdates": [{ "code": "P1-...", "status": "Uygun", "note": "..." }], "handoverUpdates": [{ "code": "1-2", "decision": "Uygun" }], "newPunchItems": [{ "phase": 2, "description": "...", "owner": "..." }], "punchClosures": [{ "idOrDescription": "...", "closingNote": "..." }], "fieldNote": "..." }],',
    '    "kanbanUpdates": [{ "code": "ACL-001", "stage": "in_progress", "priority": "Kritik", "note": "..." }],',
    '    "newKanbanItems": [{ "subject": "Yeni saha konusu", "discipline": "Mekanik & HVAC", "floor": "1. Kat", "priority": "Yüksek", "stage": "todo", "owner": "...", "dueDate": "YYYY-AA-GG", "note": "..." }],',
    '    "manpowerEntries": [{ "date": "YYYY-AA-GG", "weather": "...", "hseScore": 85, "trades": { "kabaInce": 8, "seramikSap": 10, "mekanikHvac": 6, "elektrik": 4, "sogukOda": 5, "isgYonetim": 3 }, "note": "..." }],',
    '    "procurementUpdates": [{ "code": "TED-001", "stage": "ordered", "supplier": "...", "fieldNote": "..." }],',
    '    "newProcurementPackages": [],',
    '    "documentUpdates": [{ "code": "DOC-...", "revision": "R02", "status": "Onaylandı", "note": "..." }]',
    '  }',
    '}',
    '',
    '--- WHATSAPP / SAHA KONUŞMALARINI BURADAN SONRASINA YAPIŞTIRIN ---',
  ].join('\n');
}

function findBalancedJsonSlice(text: string): string | null {
  for (let start = 0; start < text.length; start += 1) {
    const ch = text[start];
    if (ch !== '{') continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i += 1) {
      const curr = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (curr === '\\') {
          escaped = true;
        } else if (curr === '"') {
          inString = false;
        }
        continue;
      }
      if (curr === '"') {
        inString = true;
        continue;
      }
      if (curr === '{') {
        depth += 1;
      } else if (curr === '}') {
        depth -= 1;
        if (depth === 0) {
          return text.slice(start, i + 1);
        }
      }
    }
  }
  return null;
}

export function extractJsonFromAiText(
  rawText: string,
): { ok: true; data: unknown } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Lütfen AI JSON metnini yapıştırın veya dosya seçin.',
    };
  }

  try {
    return { ok: true, data: JSON.parse(trimmed) };
  } catch {
    // Continue to fenced markdown extraction
  }

  const fenceMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
  if (fenceMatch && fenceMatch[1]) {
    const inner = fenceMatch[1].trim();
    try {
      return { ok: true, data: JSON.parse(inner) };
    } catch {
      const sliced = findBalancedJsonSlice(inner);
      if (sliced) {
        try {
          return { ok: true, data: JSON.parse(sliced) };
        } catch {
          // Continue to full-text scan
        }
      }
    }
  }

  const candidate = findBalancedJsonSlice(trimmed);
  if (candidate) {
    try {
      return { ok: true, data: JSON.parse(candidate) };
    } catch {
      // Fall through to error
    }
  }

  return {
    ok: false,
    error:
      'Metin içinden geçerli bir JSON nesnesi ayıklanamadı. AI çıktısının tek bir JSON bloğu içerdiğinden emin olun.',
  };
}

export function planAiMasterMerge(
  rawData: unknown,
  currentState: {
    projectCode: string;
    tasks: TaskImport[];
    rooms: RoomHandover[];
    confirmations: ConfirmationImport[];
    procurement: ProcurementPackage[];
    manpower: DailyManpowerEntry[];
    documents: DocumentImport[];
    docDriveLinks: Record<string, string>;
    reports: ReportImport[];
    todayIso?: string;
  },
): AiMasterMergePlan {
  const todayIso =
    normalizeIsoDate(currentState.todayIso) ??
    new Date().toISOString().slice(0, 10);
  const trDate = formatTrDateFromIso(todayIso);
  const warnings: string[] = [];

  if (!isRecord(rawData)) {
    return {
      schemaVersion: 'unknown',
      weeklyReport: null,
      taskUpdates: [],
      roomUpdates: [],
      kanbanUpdates: [],
      newKanbanItems: [],
      manpowerEntries: [],
      mergedManpower: currentState.manpower,
      procurementUpdates: [],
      newProcurementPackages: [],
      mergedProcurement: currentState.procurement,
      documentUpdates: [],
      mergedDocDriveLinks: currentState.docDriveLinks,
      warnings: ['Girdi geçerli bir JSON nesnesi olmalıdır.'],
      totalChanges: 0,
    };
  }

  const schemaVersion =
    cleanString(rawData.schemaVersion) || AI_MASTER_SCHEMA_VERSION;
  const updatesObj = isRecord(rawData.updates) ? rawData.updates : rawData;

  // 1. Task updates (matched case-insensitively on code)
  const taskMap = new Map<string, TaskImport>();
  for (const task of currentState.tasks) {
    taskMap.set(task.code.trim().toUpperCase(), task);
  }
  const taskUpdates: PlannedTaskUpdate[] = [];
  const rawTaskUpdates = Array.isArray(updatesObj.taskUpdates)
    ? updatesObj.taskUpdates
    : [];
  for (const entry of rawTaskUpdates) {
    if (!isRecord(entry)) continue;
    const rawCode = cleanString(entry.code);
    if (!rawCode) {
      warnings.push('Görev güncellemesinde eksik "code" alanı atlandı.');
      continue;
    }
    const existing = taskMap.get(rawCode.toUpperCase());
    if (!existing) {
      warnings.push(`Görev kodu bulunamadı: ${rawCode} (atlandı).`);
      continue;
    }

    const patch: PlannedTaskUpdate['patch'] = {};
    const changes: string[] = [];

    if (entry.status !== undefined) {
      const normalized = normalizePlanStatus(entry.status);
      if (!normalized) {
        warnings.push(
          `${existing.code}: geçersiz görev durumu "${cleanString(entry.status)}".`,
        );
      } else if (normalized !== existing.status) {
        patch.status = normalized;
        changes.push(`Durum: ${existing.status} → ${normalized}`);
      }
    }

    if (entry.progress !== undefined && entry.progress !== null) {
      const nextProgress = clampNumber(entry.progress, 0, 100);
      if (nextProgress !== null && nextProgress !== existing.progress) {
        patch.progress = nextProgress;
        changes.push(`İlerleme: %${existing.progress ?? 0} → %${nextProgress}`);
      }
    }

    if (entry.delayDays !== undefined && entry.delayDays !== null) {
      const nextDelay = clampNumber(entry.delayDays, 0, 365);
      if (nextDelay !== null && nextDelay !== existing.delayDays) {
        patch.delayDays = nextDelay;
        changes.push(`Gecikme: ${existing.delayDays}g → ${nextDelay}g`);
      }
    }

    const candidateStart =
      entry.startDate !== undefined
        ? normalizeIsoDate(entry.startDate)
        : undefined;
    const candidateEnd =
      entry.endDate !== undefined ? normalizeIsoDate(entry.endDate) : undefined;
    if (
      entry.startDate !== undefined &&
      !candidateStart &&
      cleanString(entry.startDate)
    ) {
      warnings.push(
        `${existing.code}: geçersiz başlangıç tarihi "${cleanString(entry.startDate)}".`,
      );
    }
    if (
      entry.endDate !== undefined &&
      !candidateEnd &&
      cleanString(entry.endDate)
    ) {
      warnings.push(
        `${existing.code}: geçersiz bitiş tarihi "${cleanString(entry.endDate)}".`,
      );
    }

    const effStart = candidateStart ?? existing.startDate;
    const effEnd = candidateEnd ?? existing.endDate;
    if (effStart && effEnd && effEnd < effStart) {
      warnings.push(
        `${existing.code}: bitiş tarihi (${effEnd}) başlangıçtan (${effStart}) önce olamaz; tarih değişikliği atlandı.`,
      );
    } else {
      if (candidateStart && candidateStart !== existing.startDate) {
        patch.startDate = candidateStart;
        changes.push(
          `Başlangıç: ${existing.startDate ?? '—'} → ${candidateStart}`,
        );
      }
      if (candidateEnd && candidateEnd !== existing.endDate) {
        patch.endDate = candidateEnd;
        changes.push(`Bitiş: ${existing.endDate ?? '—'} → ${candidateEnd}`);
      }
    }

    if (entry.actualStartDate !== undefined) {
      const actualStart = normalizeIsoDate(entry.actualStartDate);
      if (actualStart && actualStart !== existing.actualStartDate) {
        patch.actualStartDate = actualStart;
        changes.push(`Gerçekleşen Başlangıç: ${actualStart}`);
      }
    }
    if (entry.actualEndDate !== undefined) {
      const actualEnd = normalizeIsoDate(entry.actualEndDate);
      if (actualEnd && actualEnd !== existing.actualEndDate) {
        patch.actualEndDate = actualEnd;
        changes.push(`Gerçekleşen Bitiş: ${actualEnd}`);
      }
    }

    const owner = cleanString(entry.owner);
    if (owner && owner !== existing.owner) {
      patch.owner = owner;
      changes.push(`Sorumlu: ${owner}`);
    }
    const contractor = cleanString(entry.contractor);
    if (contractor && contractor !== existing.contractor) {
      patch.contractor = contractor;
      changes.push(`Yüklenici: ${contractor}`);
    }

    const note = cleanString(entry.note ?? entry.appendNote);
    if (note) {
      const mergedNote = appendUniqueNote(existing.note, note, trDate);
      if (mergedNote !== existing.note) {
        patch.note = mergedNote;
        changes.push(`Not eklendi: "${note}"`);
      }
    }

    if (changes.length > 0) {
      taskUpdates.push({
        code: existing.code,
        name: existing.name,
        patch,
        changes,
      });
    }
  }

  // 2. Room updates (100% preserves existing photos, disciplineApprovals, approvalNotes & untouched items)
  const roomMap = new Map<string, RoomHandover>();
  for (const room of currentState.rooms) {
    roomMap.set(room.code.trim().toUpperCase(), room);
  }
  const roomUpdates: PlannedRoomUpdate[] = [];
  const rawRoomUpdates = Array.isArray(updatesObj.roomUpdates)
    ? updatesObj.roomUpdates
    : [];
  let punchSeq = 0;

  for (const entry of rawRoomUpdates) {
    if (!isRecord(entry)) continue;
    const rawCode = cleanString(entry.code ?? entry.roomCode);
    if (!rawCode) {
      warnings.push('Mahal güncellemesinde eksik "code" alanı atlandı.');
      continue;
    }
    const existing = roomMap.get(rawCode.toUpperCase());
    if (!existing) {
      warnings.push(`Mahal kodu bulunamadı: ${rawCode} (atlandı).`);
      continue;
    }

    const changes: string[] = [];
    const nextChecklist = existing.checklist.map((item) => ({
      ...item,
      ...(item.photos ? { photos: [...item.photos] } : {}),
    }));
    const nextHandovers = existing.handovers.map((ho) => ({
      ...ho,
      ...(ho.disciplineApprovals
        ? {
            disciplineApprovals: ho.disciplineApprovals.map((da) => ({
              ...da,
              photos: [...(da.photos ?? [])],
            })),
          }
        : {}),
      ...(ho.approvalNotes
        ? {
            approvalNotes: ho.approvalNotes.map((an) => ({
              ...an,
              photos: [...(an.photos ?? [])],
            })),
          }
        : {}),
    }));
    const nextPunchList = existing.punchList.map((punch) => ({
      ...punch,
      ...(punch.photos ? { photos: [...punch.photos] } : {}),
    }));

    const checklistArr = Array.isArray(entry.checklistUpdates)
      ? entry.checklistUpdates
      : [];
    for (const cu of checklistArr) {
      if (!isRecord(cu)) continue;
      const itemCode = cleanString(cu.code ?? cu.id);
      if (!itemCode) continue;
      const targetIdx = nextChecklist.findIndex(
        (c) =>
          c.code.trim().toUpperCase() === itemCode.toUpperCase() ||
          c.id.trim().toUpperCase() === itemCode.toUpperCase(),
      );
      if (targetIdx < 0) {
        warnings.push(
          `${existing.code}: kontrol maddesi bulunamadı (${itemCode}).`,
        );
        continue;
      }
      const target = nextChecklist[targetIdx];
      let touched = false;

      if (cu.status !== undefined) {
        const nextStatus = normalizeCheckStatus(cu.status);
        if (!nextStatus) {
          warnings.push(
            `${existing.code}/${itemCode}: geçersiz durum "${cleanString(cu.status)}".`,
          );
        } else if (nextStatus !== target.status) {
          changes.push(`${target.code}: ${target.status} → ${nextStatus}`);
          target.status = nextStatus;
          target.checkedBy = 'AI Master Güncelleme';
          target.checkedAt = todayIso;
          touched = true;
        }
      }
      const cuNote = cleanString(cu.note);
      if (cuNote) {
        const merged = appendUniqueNote(target.note, cuNote, trDate);
        if (merged !== target.note) {
          target.note = merged;
          if (!touched) {
            changes.push(`${target.code} not güncellendi`);
          }
        }
      }
    }

    const handoverArr = Array.isArray(entry.handoverUpdates)
      ? entry.handoverUpdates
      : [];
    for (const hu of handoverArr) {
      if (!isRecord(hu)) continue;
      const stageCode = cleanString(hu.code ?? hu.stage);
      const targetHo = nextHandovers.find((h) => h.code === stageCode);
      if (!targetHo) {
        warnings.push(
          `${existing.code}: teslim aşaması bulunamadı (${stageCode}).`,
        );
        continue;
      }
      if (hu.decision !== undefined) {
        const nextDec = normalizeHandoverDecision(hu.decision);
        if (!nextDec) {
          warnings.push(
            `${existing.code} Faz ${stageCode}: geçersiz teslim kararı.`,
          );
        } else if (nextDec !== targetHo.decision) {
          changes.push(`Faz ${stageCode}: ${targetHo.decision} → ${nextDec}`);
          targetHo.decision = nextDec;
          targetHo.checkDate = targetHo.checkDate || todayIso;
          targetHo.approver = targetHo.approver || 'AI Master Güncelleme';
        }
      }
      const huNote = cleanString(hu.note);
      if (huNote) {
        const merged = appendUniqueNote(targetHo.note, huNote, trDate);
        if (merged !== targetHo.note) {
          targetHo.note = merged;
          changes.push(`Faz ${stageCode} not eklendi`);
        }
      }
    }

    const newPunchArr = Array.isArray(entry.newPunchItems)
      ? entry.newPunchItems
      : [];
    for (const np of newPunchArr) {
      if (!isRecord(np)) continue;
      const desc = cleanString(np.description);
      if (!desc) continue;
      const alreadyOpen = nextPunchList.some(
        (p) => p.status === 'Açık' && normTr(p.description) === normTr(desc),
      );
      if (alreadyOpen) {
        warnings.push(
          `${existing.code}: aynı açık punch zaten kayıtlı ("${desc}").`,
        );
        continue;
      }
      punchSeq += 1;
      const rawPhase = clampNumber(np.phase, 1, 5) ?? 2;
      const newPunch: PunchItem = {
        id: `P-AI-${todayIso.replaceAll('-', '')}-${punchSeq}`,
        phase: rawPhase as RoomPhaseNumber,
        description: desc,
        owner: cleanString(np.owner) || 'Saha Ekibi',
        dueDate: normalizeIsoDate(np.dueDate),
        status: 'Açık',
        closingNote: '',
        createdAt: todayIso,
      };
      nextPunchList.push(newPunch);
      changes.push(`Yeni punch: "${desc}"`);
    }

    const closePunchArr = Array.isArray(entry.punchClosures)
      ? entry.punchClosures
      : [];
    for (const cp of closePunchArr) {
      if (!isRecord(cp)) continue;
      const needle = cleanString(cp.idOrDescription ?? cp.id ?? cp.description);
      if (!needle) continue;
      const normNeedle = normTr(needle);
      const targetPunch = nextPunchList.find(
        (p) =>
          p.status === 'Açık' &&
          (normTr(p.id) === normNeedle ||
            normTr(p.description).includes(normNeedle)),
      );
      if (!targetPunch) {
        warnings.push(
          `${existing.code}: kapatılacak açık punch bulunamadı ("${needle}").`,
        );
        continue;
      }
      targetPunch.status = 'Kapatıldı';
      targetPunch.closingNote =
        cleanString(cp.closingNote) ||
        `AI Master senkronizasyon ile kapatıldı (${trDate}).`;
      changes.push(`Punch kapatıldı: "${targetPunch.description}"`);
    }

    const fieldNote = cleanString(entry.fieldNote);
    if (fieldNote) {
      const targetStage = nextHandovers[0];
      if (targetStage) {
        const existingNotes = targetStage.approvalNotes ?? [];
        const duplicateNote = existingNotes.some(
          (n) => normTr(n.text) === normTr(fieldNote),
        );
        if (!duplicateNote) {
          targetStage.approvalNotes = [
            ...existingNotes,
            {
              id: `an-ai-${Date.now().toString(36)}-${roomUpdates.length}`,
              role: 'site_coordinator',
              authorName: 'AI Saha Özeti',
              authorEmail: 'ai-sync@portal.local',
              text: fieldNote,
              createdAt: new Date().toISOString(),
              photos: [],
            },
          ];
          changes.push(`Saha notu eklendi: "${fieldNote}"`);
        }
      }
    }

    if (changes.length > 0) {
      roomUpdates.push({
        code: existing.code,
        name: existing.name,
        floor: existing.floor,
        nextRoom: {
          ...existing,
          checklist: nextChecklist,
          handovers: nextHandovers,
          punchList: nextPunchList,
        },
        changes,
      });
    }
  }

  // 3. Kanban updates (never wipes existing decision notes)
  const confMap = new Map<string, ConfirmationImport>();
  for (const conf of currentState.confirmations) {
    confMap.set(conf.code.trim().toUpperCase(), conf);
  }
  const kanbanUpdates: PlannedKanbanUpdate[] = [];
  const rawKanbanUpdates = Array.isArray(updatesObj.kanbanUpdates)
    ? updatesObj.kanbanUpdates
    : [];

  for (const entry of rawKanbanUpdates) {
    if (!isRecord(entry)) continue;
    const rawCode = cleanString(entry.code);
    if (!rawCode) continue;
    const existing = confMap.get(rawCode.toUpperCase());
    if (!existing) {
      warnings.push(
        `Kanban kodu bulunamadı: ${rawCode} (yeni eklemek için newKanbanItems kullanın).`,
      );
      continue;
    }

    const currentMeta = parseIssueMeta(existing);
    let working = { ...existing };
    const patch: Partial<ConfirmationImport> = {};
    const changes: string[] = [];

    let nextStage = currentMeta.stage;
    if (entry.stage !== undefined) {
      const parsedStage = normalizeKanbanStage(entry.stage);
      if (!parsedStage) {
        warnings.push(
          `${existing.code}: geçersiz Kanban aşaması "${cleanString(entry.stage)}".`,
        );
      } else if (parsedStage !== currentMeta.stage) {
        working = transitionIssueStage(working, parsedStage);
        nextStage = parsedStage;
        patch.status = working.status;
        patch.source = working.source;
        changes.push(`Aşama: ${currentMeta.stage} → ${parsedStage}`);
      }
    }

    const nextFloor =
      entry.floor !== undefined
        ? (normalizeIssueFloor(entry.floor) ?? currentMeta.floor)
        : currentMeta.floor;
    const nextPriority =
      entry.priority !== undefined
        ? (normalizeIssuePriority(entry.priority) ?? currentMeta.priority)
        : currentMeta.priority;

    if (
      nextFloor !== currentMeta.floor ||
      nextPriority !== currentMeta.priority
    ) {
      const nextSource = serializeIssueSource({
        floor: nextFloor,
        priority: nextPriority,
        stage: nextStage,
        origin: currentMeta.origin,
      });
      working.source = nextSource;
      patch.source = nextSource;
      if (nextFloor !== currentMeta.floor) changes.push(`Kat: ${nextFloor}`);
      if (nextPriority !== currentMeta.priority) {
        changes.push(`Öncelik: ${currentMeta.priority} → ${nextPriority}`);
      }
    }

    if (entry.discipline !== undefined) {
      const disc = normalizeIssueDiscipline(cleanString(entry.discipline));
      if (disc !== existing.discipline) {
        working.discipline = disc;
        patch.discipline = disc;
        changes.push(`Disiplin: ${disc}`);
      }
    }

    const owner = cleanString(entry.owner);
    if (owner && owner !== existing.owner) {
      working.owner = owner;
      patch.owner = owner;
      changes.push(`Sorumlu: ${owner}`);
    }

    if (entry.dueDate !== undefined) {
      const due = normalizeIsoDate(entry.dueDate);
      if (due && due !== existing.dueDate) {
        working.dueDate = due;
        patch.dueDate = due;
        changes.push(`Termin: ${due}`);
      }
    }

    const closingDoc = cleanString(entry.closingDocument);
    if (closingDoc && closingDoc !== existing.closingDocument) {
      working.closingDocument = closingDoc;
      patch.closingDocument = closingDoc;
      changes.push(`Kapanış belgesi: ${closingDoc}`);
    }

    const note = cleanString(entry.note ?? entry.appendNote);
    if (note && !working.decision.includes(note)) {
      const nextDecision = appendIssueNote(
        working.decision,
        note,
        'AI Saha Güncelleme',
        trDate,
      );
      if (nextDecision !== working.decision) {
        working.decision = nextDecision;
        patch.decision = nextDecision;
        changes.push(`Not eklendi: "${note}"`);
      }
    }

    if (changes.length > 0) {
      kanbanUpdates.push({
        code: existing.code,
        subject: existing.subject,
        patch,
        nextItem: working,
        changes,
      });
    }
  }

  // 4. New Kanban items
  const newKanbanItems: ConfirmationImport[] = [];
  const usedNewKanbanCodes = new Set<string>();
  const rawNewKanban = Array.isArray(updatesObj.newKanbanItems)
    ? updatesObj.newKanbanItems
    : [];
  for (const entry of rawNewKanban) {
    if (!isRecord(entry)) continue;
    const subject = cleanString(entry.subject);
    if (!subject) continue;

    const providedCode = cleanString(entry.code).toUpperCase();
    if (
      providedCode &&
      (confMap.has(providedCode) || usedNewKanbanCodes.has(providedCode))
    ) {
      warnings.push(
        `Yeni Kanban maddesinde verilen kod (${providedCode}) zaten kayıtlı — mevcut kart silinmemesi için atlandı.`,
      );
      continue;
    }

    const assignedCode =
      providedCode ||
      nextIssueCode([...currentState.confirmations, ...newKanbanItems], 'SH');
    usedNewKanbanCodes.add(assignedCode.toUpperCase());
    const stage = normalizeKanbanStage(entry.stage) ?? 'todo';
    const floor = normalizeIssueFloor(entry.floor) ?? inferIssueFloor(subject);
    const priority = normalizeIssuePriority(entry.priority) ?? 'Normal';
    const rawDisc = cleanString(entry.discipline);
    const discipline = rawDisc
      ? normalizeIssueDiscipline(rawDisc)
      : normalizeIssueDiscipline(subject);
    const note = cleanString(entry.note);
    const created: ConfirmationImport = {
      code: assignedCode,
      subject,
      discipline,
      owner: cleanString(entry.owner) || 'Saha Koordinasyonu',
      dueDate: normalizeIsoDate(entry.dueDate),
      status: stageToDbStatus(stage),
      source: serializeIssueSource({
        floor,
        priority,
        stage,
        origin: 'WhatsApp / AI Master',
      }),
      decision: note
        ? appendIssueNote('', note, 'AI Saha Güncelleme', trDate)
        : '',
      closingDocument: cleanString(entry.closingDocument),
    };
    const enriched = enrichIssue(created);
    created.discipline = enriched.disciplineKey;
    newKanbanItems.push(created);
  }

  // 5. Manpower entries
  const existingManpowerByDate = new Map(
    currentState.manpower.map((m) => [m.date, m]),
  );
  const manpowerEntries: DailyManpowerEntry[] = [];
  const rawManpower = Array.isArray(updatesObj.manpowerEntries)
    ? updatesObj.manpowerEntries
    : [];
  for (const entry of rawManpower) {
    if (!isRecord(entry)) continue;
    const date = normalizeIsoDate(entry.date);
    if (!date) {
      warnings.push('Puantaj kaydında geçersiz veya eksik tarih atlandı.');
      continue;
    }
    const prev = existingManpowerByDate.get(date);
    const rawTrades = isRecord(entry.trades) ? entry.trades : {};
    const numTrade = (key: keyof DailyManpowerEntry['trades']): number => {
      const val = clampNumber(rawTrades[key], 0, 5000);
      return val !== null ? val : (prev?.trades[key] ?? 0);
    };
    const hseScore =
      clampNumber(entry.hseScore, 0, 100) ?? prev?.hseScore ?? 80;
    const note = cleanString(entry.note) || prev?.note || '';
    manpowerEntries.push({
      date,
      weather: cleanString(entry.weather) || prev?.weather || 'Saha Kaydı',
      hseScore,
      trades: {
        kabaInce: numTrade('kabaInce'),
        seramikSap: numTrade('seramikSap'),
        mekanikHvac: numTrade('mekanikHvac'),
        elektrik: numTrade('elektrik'),
        sogukOda: numTrade('sogukOda'),
        isgYonetim: numTrade('isgYonetim'),
      },
      note,
    });
  }
  const mergedManpower = mergeManpowerLogs(
    manpowerEntries,
    currentState.manpower,
  );

  // 6. Procurement updates & new packages
  const procMap = new Map<string, ProcurementPackage>();
  for (const pkg of currentState.procurement) {
    procMap.set(pkg.code.trim().toUpperCase(), pkg);
  }
  const procurementUpdates: PlannedProcurementUpdate[] = [];
  const rawProcUpdates = Array.isArray(updatesObj.procurementUpdates)
    ? updatesObj.procurementUpdates
    : [];
  for (const entry of rawProcUpdates) {
    if (!isRecord(entry)) continue;
    const rawCode = cleanString(entry.code);
    if (!rawCode) continue;
    const existing = procMap.get(rawCode.toUpperCase());
    if (!existing) {
      warnings.push(`Tedarik paketi kodu bulunamadı: ${rawCode} (atlandı).`);
      continue;
    }
    const nextPkg: ProcurementPackage = {
      ...existing,
      linkedTaskCodes: [...existing.linkedTaskCodes],
    };
    const changes: string[] = [];

    if (entry.stage !== undefined) {
      const nextStage = normalizeProcurementStage(entry.stage);
      if (nextStage && nextStage !== existing.stage) {
        nextPkg.stage = nextStage;
        changes.push(`Aşama: ${existing.stage} → ${nextStage}`);
      }
    }
    if (entry.risk !== undefined) {
      const nextRisk = normalizeProcurementRisk(entry.risk);
      if (nextRisk && nextRisk !== existing.risk) {
        nextPkg.risk = nextRisk;
        changes.push(`Risk: ${existing.risk} → ${nextRisk}`);
      }
    }
    const supplier = cleanString(entry.supplier);
    if (supplier && supplier !== existing.supplier) {
      nextPkg.supplier = supplier;
      changes.push(`Tedarikçi: ${supplier}`);
    }
    if (entry.orderDate !== undefined) {
      const od = normalizeIsoDate(entry.orderDate);
      if (od && od !== existing.orderDate) {
        nextPkg.orderDate = od;
        changes.push(`Sipariş tarihi: ${od}`);
      }
    }
    if (entry.targetDelivery !== undefined) {
      const td = normalizeIsoDate(entry.targetDelivery);
      if (td && td !== existing.targetDelivery) {
        nextPkg.targetDelivery = td;
        changes.push(`Hedef teslim: ${td}`);
      }
    }
    if (entry.targetInstallEnd !== undefined) {
      const ti = normalizeIsoDate(entry.targetInstallEnd);
      if (ti && ti !== existing.targetInstallEnd) {
        nextPkg.targetInstallEnd = ti;
        changes.push(`Hedef montaj: ${ti}`);
      }
    }
    const budgetNote = cleanString(entry.budgetNote);
    if (budgetNote && budgetNote !== existing.budgetNote) {
      nextPkg.budgetNote = budgetNote;
      changes.push('Not güncellendi');
    }
    const fieldNote = cleanString(entry.fieldNote);
    if (fieldNote) {
      const merged = appendUniqueNote(existing.fieldNote, fieldNote, trDate);
      if (merged !== existing.fieldNote) {
        nextPkg.fieldNote = merged;
        changes.push(`Saha notu eklendi: "${fieldNote}"`);
      }
    }

    if (changes.length > 0) {
      procurementUpdates.push({
        code: existing.code,
        title: existing.title,
        nextPackage: nextPkg,
        changes,
      });
    }
  }

  const newProcurementPackages: ProcurementPackage[] = [];
  const usedNewProcCodes = new Set<string>();
  const rawNewProc = Array.isArray(updatesObj.newProcurementPackages)
    ? updatesObj.newProcurementPackages
    : [];
  let maxTedNum = 0;
  for (const pkg of currentState.procurement) {
    const m = /^TED-(\d+)$/i.exec(pkg.code.trim());
    if (m) {
      const n = Number.parseInt(m[1] ?? '0', 10);
      if (n > maxTedNum) maxTedNum = n;
    }
  }
  for (const entry of rawNewProc) {
    if (!isRecord(entry)) continue;
    const title = cleanString(entry.title);
    if (!title) continue;
    const providedCode = cleanString(entry.code).toUpperCase();
    if (
      providedCode &&
      (procMap.has(providedCode) || usedNewProcCodes.has(providedCode))
    ) {
      warnings.push(
        `Yeni tedarik paketi kodu (${providedCode}) zaten kayıtlı.`,
      );
      continue;
    }
    let code = providedCode;
    if (!code) {
      do {
        maxTedNum += 1;
        code = `TED-${String(maxTedNum).padStart(3, '0')}`;
      } while (procMap.has(code) || usedNewProcCodes.has(code));
    }
    usedNewProcCodes.add(code.toUpperCase());
    newProcurementPackages.push({
      code,
      title,
      discipline: cleanString(entry.discipline) || 'Tedarik / İhale',
      supplier: cleanString(entry.supplier) || 'Teklif / Değerlendirme',
      stage: normalizeProcurementStage(entry.stage) ?? 'tender',
      risk: normalizeProcurementRisk(entry.risk) ?? 'Yüksek',
      leadTimeWeeks: clampNumber(entry.leadTimeWeeks, 1, 104) ?? 4,
      orderDate: normalizeIsoDate(entry.orderDate),
      targetDelivery: normalizeIsoDate(entry.targetDelivery) ?? todayIso,
      targetInstallEnd: normalizeIsoDate(entry.targetInstallEnd) ?? todayIso,
      budgetNote: cleanString(entry.budgetNote),
      fieldNote: cleanString(entry.fieldNote),
      linkedTaskCodes: Array.isArray(entry.linkedTaskCodes)
        ? entry.linkedTaskCodes.filter(
            (c): c is string => typeof c === 'string',
          )
        : [],
    });
  }

  const mergedProcurement = mergeProcurementPackages(
    [
      ...procurementUpdates.map((u) => u.nextPackage),
      ...newProcurementPackages,
    ],
    currentState.procurement,
  );

  // 7. Document updates
  const docMap = new Map<string, DocumentImport>();
  for (const doc of currentState.documents) {
    docMap.set(doc.code.trim().toUpperCase(), doc);
  }
  const documentUpdates: PlannedDocumentUpdate[] = [];
  const incomingDriveLinks: Record<string, string> = {};
  const rawDocUpdates = Array.isArray(updatesObj.documentUpdates)
    ? updatesObj.documentUpdates
    : [];
  for (const entry of rawDocUpdates) {
    if (!isRecord(entry)) continue;
    const rawCode = cleanString(entry.code);
    if (!rawCode) continue;
    const existing = docMap.get(rawCode.toUpperCase());
    if (!existing) {
      warnings.push(`Belge kodu bulunamadı: ${rawCode} (atlandı).`);
      continue;
    }
    const metaPatch: PlannedDocumentUpdate['metaPatch'] = {};
    const changes: string[] = [];

    const revision = cleanString(entry.revision);
    if (revision && revision !== existing.revision) {
      metaPatch.revision = revision;
      changes.push(`Revizyon: ${existing.revision || '—'} → ${revision}`);
    }
    if (entry.date !== undefined) {
      const nextDate = normalizeIsoDate(entry.date);
      if (nextDate && nextDate !== existing.date) {
        metaPatch.date = nextDate;
        changes.push(`Tarih: ${nextDate}`);
      }
    }
    const status = cleanString(entry.status);
    if (status && status !== existing.status) {
      metaPatch.status = status;
      changes.push(`Durum: ${existing.status || '—'} → ${status}`);
    }
    const note = cleanString(entry.note);
    if (note) {
      const merged = appendUniqueNote(existing.note, note, trDate);
      if (merged !== existing.note) {
        metaPatch.note = merged;
        changes.push('Belge notu eklendi');
      }
    }
    let driveUrl: string | undefined;
    const rawUrl = cleanString(entry.driveUrl);
    if (rawUrl) {
      if (/^https?:\/\//i.test(rawUrl)) {
        if (rawUrl !== currentState.docDriveLinks[existing.code]) {
          driveUrl = rawUrl;
          incomingDriveLinks[existing.code] = rawUrl;
          changes.push('Drive bağlantısı eklendi');
        }
      } else {
        warnings.push(`${existing.code}: geçersiz Drive URL (${rawUrl}).`);
      }
    }
    if (changes.length > 0) {
      documentUpdates.push({
        code: existing.code,
        name: existing.name,
        metaPatch,
        ...(driveUrl ? { driveUrl } : {}),
        changes,
      });
    }
  }
  const mergedDocDriveLinks = mergeDocumentDriveLinks(
    incomingDriveLinks,
    currentState.docDriveLinks,
  );

  // 8. Optional AI Weekly Report
  let weeklyReport: ReportImport | null = null;
  if (isRecord(updatesObj.weeklyReport)) {
    const wr = updatesObj.weeklyReport;
    const generalNote = cleanString(wr.generalNote);
    const progressNote = cleanString(wr.progressNote);
    const teamNote = cleanString(wr.teamNote);
    const safetyQualityNote = cleanString(wr.safetyQualityNote);
    if (generalNote || progressNote || teamNote || safetyQualityNote) {
      const periodEnd = normalizeIsoDate(wr.periodEnd) ?? todayIso;
      const rawStart = normalizeIsoDate(wr.periodStart) ?? periodEnd;
      const periodStart = rawStart <= periodEnd ? rawStart : periodEnd;
      const code = generateUniqueWeeklyReportCode(
        periodEnd,
        currentState.reports,
      );
      weeklyReport = {
        code,
        periodStart,
        periodEnd,
        reportDate: normalizeIsoDate(wr.reportDate) ?? periodEnd,
        recordType: cleanString(wr.recordType) || 'Haftalık AI Raporu',
        generalNote,
        progressNote,
        teamNote,
        safetyQualityNote,
        sourceDocument: `${currentState.projectCode} AI Master Senkronizasyon (${trDate})`,
      };
    }
  }

  const totalChanges =
    (weeklyReport ? 1 : 0) +
    taskUpdates.length +
    roomUpdates.length +
    kanbanUpdates.length +
    newKanbanItems.length +
    manpowerEntries.length +
    procurementUpdates.length +
    newProcurementPackages.length +
    documentUpdates.length;

  return {
    schemaVersion,
    weeklyReport,
    taskUpdates,
    roomUpdates,
    kanbanUpdates,
    newKanbanItems,
    manpowerEntries,
    mergedManpower,
    procurementUpdates,
    newProcurementPackages,
    mergedProcurement,
    documentUpdates,
    mergedDocDriveLinks,
    warnings,
    totalChanges,
  };
}
