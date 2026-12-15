import { getPortalUrl } from './app-config.ts';
import type { AllowedEditorRecord } from './editor-access.ts';
import { enrichIssue, kanbanStageLabel } from './field-issues.ts';
import { formatDate, type View } from './format.ts';
import type { ConfirmationImport, TaskImport } from './plan-import.ts';
import { PROCUREMENT_STAGES, type ProcurementPackage } from './procurement.ts';
import {
  APPROVAL_ROLES,
  analyzeRoomApprovals,
  computeRoomProgress,
  getApprovalRoleMeta,
  type ApprovalRoleId,
  type RoomHandover,
} from './room-handover.ts';

export type DailyWebhookConfig = {
  enabled: boolean;
  webhookUrl: string;
  autoDailySend: boolean;
  notifyConflicts: boolean;
  notifyDeadlines48h: boolean;
  notifyProcurement: boolean;
  lastSentDate: string | null;
  lastSentAt: string | null;
};

export const DEFAULT_DAILY_WEBHOOK_CONFIG: DailyWebhookConfig = {
  enabled: false,
  webhookUrl: '',
  autoDailySend: false,
  notifyConflicts: true,
  notifyDeadlines48h: true,
  notifyProcurement: true,
  lastSentDate: null,
  lastSentAt: null,
};

const DAILY_WEBHOOK_STORAGE_KEY = 'santiye_daily_digest_webhook_v1';
const DAY_MS = 86_400_000;

export type DailyAlertCategory =
  | 'kanban_deadline'
  | 'room_conflict'
  | 'room_quorum'
  | 'procurement_risk'
  | 'task_delay';

export type DailyAlertItem = {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: DailyAlertCategory;
  code: string;
  title: string;
  detail: string;
  ownerLabel: string;
  targetRoleKeys: string[];
  dueDate: string | null;
  daysRemaining: number | null;
  targetView: View;
  roomCode?: string;
};

export type DailyRoleDigestGroup = {
  roleKey: string;
  roleTitle: string;
  emails: Array<{ email: string; label: string }>;
  items: DailyAlertItem[];
  criticalCount: number;
  warningCount: number;
};

export type DailyDigestResult = {
  generatedDate: string;
  criticalCount: number;
  warningCount: number;
  totalCount: number;
  countsByCategory: Record<DailyAlertCategory, number>;
  stats: {
    kanbanUrgentCount: number;
    roomConflictCount: number;
    roomQuorumCount: number;
    procurementRiskCount: number;
    delayedTasksTotalCount: number;
  };
  items: DailyAlertItem[];
  roleGroups: DailyRoleDigestGroup[];
};

const ROLE_GROUP_DEFINITIONS: ReadonlyArray<{
  roleKey: string;
  roleTitle: string;
}> = [
  { roleKey: 'proje_muduru', roleTitle: 'Proje Müdürü' },
  { roleKey: 'isveren', roleTitle: 'İşveren' },
  { roleKey: 'saha_koordinatoru', roleTitle: 'Saha Koordinatörü' },
  { roleKey: 'mekanik_koordinator', roleTitle: 'Mekanik Koordinatör' },
  { roleKey: 'tedarik_ihale', roleTitle: 'Tedarik & İhale' },
];

const SEVERITY_ORDER: Record<DailyAlertItem['severity'], number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

const CATEGORY_ORDER: Record<DailyAlertCategory, number> = {
  room_conflict: 0,
  kanban_deadline: 1,
  procurement_risk: 2,
  room_quorum: 3,
  task_delay: 4,
};

const APPROVAL_ROLE_TO_KEY: Record<ApprovalRoleId, string> = {
  site_coordinator: 'saha_koordinatoru',
  mechanical_coordinator: 'mekanik_koordinator',
  project_manager: 'proje_muduru',
  client: 'isveren',
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normTr(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase('tr-TR');
}

function parseStrictIsoDateUtcMs(
  value: string | null | undefined,
): number | null {
  if (!value) return null;
  const clean = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    Number.isNaN(ms) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

function resolveReferenceIsoDate(referenceDate?: string): {
  isoDate: string;
  utcMs: number;
} {
  const clean = (referenceDate ?? '').trim();
  const parsedMs = parseStrictIsoDateUtcMs(clean);
  if (parsedMs !== null) {
    return { isoDate: clean, utcMs: parsedMs };
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayMs = parseStrictIsoDateUtcMs(todayIso) ?? Date.now();
  return { isoDate: todayIso, utcMs: todayMs };
}

function computeDaysRemaining(
  dueDate: string | null | undefined,
  refMs: number,
): number | null {
  const dueMs = parseStrictIsoDateUtcMs(dueDate);
  if (dueMs === null) return null;
  return Math.round((dueMs - refMs) / DAY_MS);
}

function formatDueBadge(
  dueDate: string | null,
  daysRemaining: number | null,
): string {
  if (daysRemaining === null) {
    return dueDate ? `Termin: ${formatDate(dueDate)}` : 'Termin tarihi yok';
  }
  const formatted = formatDate(dueDate);
  if (daysRemaining < 0) {
    return `${Math.abs(daysRemaining)} gün gecikmiş (${formatted})`;
  }
  if (daysRemaining === 0) {
    return `Bugün son gün (${formatted})`;
  }
  if (daysRemaining === 1) {
    return `Yarın son gün (${formatted})`;
  }
  return `${daysRemaining} gün kaldı (${formatted})`;
}

function uniqueStrings(values: readonly string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function inferRoleKeysFromText(options: {
  text: string;
  forceProjectManager?: boolean;
  defaultFallback?: readonly string[];
}): string[] {
  const n = normTr(options.text);
  const keys: string[] = [];

  if (
    options.forceProjectManager ||
    n.includes('proje müdür') ||
    n.includes('proje mudur') ||
    n.includes('proje yönetic') ||
    n.includes('proje yonet')
  ) {
    keys.push('proje_muduru');
  }
  if (
    n.includes('işveren') ||
    n.includes('isveren') ||
    n.includes('müşteri') ||
    n.includes('musteri')
  ) {
    keys.push('isveren');
  }
  if (
    n.includes('saha') ||
    n.includes('şantiye') ||
    n.includes('santiye') ||
    n.includes('şef') ||
    n.includes('kaba') ||
    n.includes('ince') ||
    n.includes('seramik') ||
    n.includes('yalıtım') ||
    n.includes('yalitim') ||
    n.includes('çelik') ||
    n.includes('celik') ||
    n.includes('beton') ||
    n.includes('grout') ||
    n.includes('moloz') ||
    n.includes('isg') ||
    n.includes('duvar') ||
    n.includes('mimari')
  ) {
    keys.push('saha_koordinatoru');
  }
  if (
    n.includes('mekanik') ||
    n.includes('hvac') ||
    n.includes('sıhhi') ||
    n.includes('sihhi') ||
    n.includes('tesisat') ||
    n.includes('soğuk') ||
    n.includes('soguk') ||
    n.includes('soğutma') ||
    n.includes('sogutma') ||
    n.includes('dkp') ||
    n.includes('davlumbaz') ||
    n.includes('yangın') ||
    n.includes('yangin') ||
    n.includes('elektrik') ||
    n.includes('mep') ||
    n.includes('pimaş') ||
    n.includes('pimas') ||
    n.includes('gider') ||
    n.includes('drenaj') ||
    n.includes('asansör')
  ) {
    keys.push('mekanik_koordinator');
  }
  if (
    n.includes('tedarik') ||
    n.includes('satın') ||
    n.includes('satin') ||
    n.includes('ihale') ||
    n.includes('sipariş') ||
    n.includes('siparis') ||
    n.includes('rack') ||
    n.includes('asansör') ||
    n.includes('mutfak') ||
    n.includes('kapı paket') ||
    n.includes('cam bölme') ||
    n.includes('ekipman')
  ) {
    keys.push('tedarik_ihale');
  }

  if (keys.length === 0) {
    return uniqueStrings(
      options.defaultFallback ?? ['proje_muduru', 'saha_koordinatoru'],
    );
  }
  return uniqueStrings(keys);
}

function editorMatchesRoleGroup(
  editor: AllowedEditorRecord,
  groupKey: string,
): boolean {
  const rk = normTr(editor.roleKey);
  const rt = normTr(editor.roleTitle);
  const dr = editor.disciplineRole;

  switch (groupKey) {
    case 'proje_muduru':
      return (
        rk === 'proje_muduru' ||
        dr === 'project_manager' ||
        ((rk === '' || rk === 'diger') && dr === 'admin')
      );
    case 'isveren':
      return rk === 'isveren' || dr === 'client';
    case 'saha_koordinatoru':
      return (
        rk === 'saha_koordinatoru' ||
        rk === 'saha_gorevlisi' ||
        dr === 'site_coordinator'
      );
    case 'mekanik_koordinator':
      return rk === 'mekanik_koordinator' || dr === 'mechanical_coordinator';
    case 'tedarik_ihale':
      return (
        rk === 'tedarik_ihale' ||
        rt.includes('tedarik') ||
        rt.includes('ihale') ||
        rt.includes('satın') ||
        rt.includes('satin')
      );
    default:
      return false;
  }
}

export function normalizeWebhookConfig(raw: unknown): DailyWebhookConfig {
  if (!isPlainRecord(raw)) {
    return { ...DEFAULT_DAILY_WEBHOOK_CONFIG };
  }
  const cleanDate =
    typeof raw.lastSentDate === 'string' &&
    parseStrictIsoDateUtcMs(raw.lastSentDate) !== null
      ? raw.lastSentDate.trim()
      : null;
  const cleanAt =
    typeof raw.lastSentAt === 'string' && raw.lastSentAt.trim()
      ? raw.lastSentAt.trim()
      : null;

  return {
    enabled:
      typeof raw.enabled === 'boolean'
        ? raw.enabled
        : DEFAULT_DAILY_WEBHOOK_CONFIG.enabled,
    webhookUrl: typeof raw.webhookUrl === 'string' ? raw.webhookUrl.trim() : '',
    autoDailySend:
      typeof raw.autoDailySend === 'boolean'
        ? raw.autoDailySend
        : DEFAULT_DAILY_WEBHOOK_CONFIG.autoDailySend,
    notifyConflicts:
      typeof raw.notifyConflicts === 'boolean'
        ? raw.notifyConflicts
        : DEFAULT_DAILY_WEBHOOK_CONFIG.notifyConflicts,
    notifyDeadlines48h:
      typeof raw.notifyDeadlines48h === 'boolean'
        ? raw.notifyDeadlines48h
        : DEFAULT_DAILY_WEBHOOK_CONFIG.notifyDeadlines48h,
    notifyProcurement:
      typeof raw.notifyProcurement === 'boolean'
        ? raw.notifyProcurement
        : DEFAULT_DAILY_WEBHOOK_CONFIG.notifyProcurement,
    lastSentDate: cleanDate,
    lastSentAt: cleanAt,
  };
}

export function loadLocalWebhookConfig(): DailyWebhookConfig {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_DAILY_WEBHOOK_CONFIG };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_WEBHOOK_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_DAILY_WEBHOOK_CONFIG };
    }
    return normalizeWebhookConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_DAILY_WEBHOOK_CONFIG };
  }
}

export function saveLocalWebhookConfig(cfg: DailyWebhookConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeWebhookConfig(cfg);
    window.localStorage.setItem(
      DAILY_WEBHOOK_STORAGE_KEY,
      JSON.stringify(normalized),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function buildDailyDigest(input: {
  referenceDate?: string;
  rooms: readonly RoomHandover[];
  confirmations: readonly ConfirmationImport[];
  procurement: readonly ProcurementPackage[];
  tasks: readonly TaskImport[];
  editors?: readonly AllowedEditorRecord[];
}): DailyDigestResult {
  const { isoDate: generatedDate, utcMs: refMs } = resolveReferenceIsoDate(
    input.referenceDate,
  );
  const items: DailyAlertItem[] = [];

  // 1. Scan Kanban confirmations
  for (const confirmation of input.confirmations) {
    const enriched = enrichIssue(confirmation);
    if (enriched.stage === 'done' || enriched.stage === 'excluded') {
      continue;
    }

    const daysRemaining = computeDaysRemaining(confirmation.dueDate, refMs);
    const isOverdue = daysRemaining !== null && daysRemaining < 0;
    const isWithin48h =
      daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 2;
    const isCriticalBlocker = enriched.priority === 'Kritik';

    if (!isOverdue && !isWithin48h && !isCriticalBlocker) {
      continue;
    }

    const severity: DailyAlertItem['severity'] =
      isOverdue || isWithin48h || isCriticalBlocker ? 'critical' : 'warning';
    const stageText = kanbanStageLabel(enriched.stage);
    const dueText = formatDueBadge(confirmation.dueDate, daysRemaining);
    const ownerLabel = confirmation.owner.trim() || 'Atanacak';

    items.push({
      id: `kanban-${confirmation.code}`,
      severity,
      category: 'kanban_deadline',
      code: confirmation.code,
      title: confirmation.subject,
      detail: `${enriched.floor} · ${enriched.disciplineKey} · Aşama: ${stageText} · ${dueText}`,
      ownerLabel,
      targetRoleKeys: inferRoleKeysFromText({
        text: `${ownerLabel} ${enriched.disciplineKey} ${confirmation.discipline} ${confirmation.subject}`,
        forceProjectManager: severity === 'critical',
        defaultFallback: ['proje_muduru', 'saha_koordinatoru'],
      }),
      dueDate: confirmation.dueDate,
      daysRemaining,
      targetView: 'coordination',
    });
  }

  // 2. Scan Rooms (conflicts & 3/3 quorum bottlenecks)
  for (const room of input.rooms) {
    const approval = analyzeRoomApprovals(room);
    const progress = computeRoomProgress(room);

    if (approval.hasConflict) {
      const involvedRoleIds = uniqueStrings(
        approval.conflicts.flatMap((c) => c.involvedRoles),
      ) as ApprovalRoleId[];
      const involvedLabels = involvedRoleIds.map(
        (roleId) => getApprovalRoleMeta(roleId).label,
      );
      const conflictDetails = approval.conflicts
        .map((c) => `[Faz ${c.stageCode}] ${c.title}: ${c.detail}`)
        .join(' · ');

      const roleKeys = uniqueStrings([
        'proje_muduru',
        ...involvedRoleIds.map((roleId) => APPROVAL_ROLE_TO_KEY[roleId]),
        ...(involvedRoleIds.length === 0 ? ['saha_koordinatoru'] : []),
      ]);

      items.push({
        id: `room-conflict-${room.code}`,
        severity: 'critical',
        category: 'room_conflict',
        code: room.code,
        title: `${room.code} · ${room.name} (${approval.conflictCount} Çakışma)`,
        detail: conflictDetails,
        ownerLabel: involvedLabels.join(', ') || 'Onay Disiplinleri',
        targetRoleKeys: roleKeys,
        dueDate: null,
        daysRemaining: null,
        targetView: 'rooms',
        roomCode: room.code,
      });
    } else if (
      (approval.maxDistinctApprovers > 0 && approval.quorumStagesCount === 0) ||
      (progress.percent >= 75 && approval.maxDistinctApprovers === 0)
    ) {
      const activeStages = room.handovers.filter((stage) => {
        const analysis = approval.stageAnalyses[stage.code];
        return (
          analysis &&
          analysis.distinctApproverCount === approval.maxDistinctApprovers &&
          !analysis.quorumMet
        );
      });
      const activeStage =
        activeStages[activeStages.length - 1] ??
        room.handovers[room.handovers.length - 1];
      const activeAnalysis = activeStage
        ? approval.stageAnalyses[activeStage.code]
        : undefined;

      const signedRoleSet = new Set<ApprovalRoleId>(
        approval.maxDistinctApprovers > 0 && activeAnalysis
          ? activeAnalysis.approvedRoles.map((entry) => entry.role)
          : [],
      );
      const missingRoles = APPROVAL_ROLES.filter(
        (role) => !signedRoleSet.has(role.id),
      );
      const missingLabels = missingRoles.map((role) => role.label).join(', ');

      const detail =
        approval.maxDistinctApprovers === 0
          ? `Checklist ilerlemesi %${progress.percent} ancak henüz hiç disiplin imzası yok. Bekleyen roller: ${missingLabels}.`
          : missingRoles.length > 0
            ? `Faz ${activeStage?.code ?? ''} için 3/3 farklı kişi onayı eksik (${approval.maxDistinctApprovers}/3). İmza beklenen roller: ${missingLabels}.`
            : `Faz ${activeStage?.code ?? ''} geçişinde aynı kullanıcı birden fazla rol imzaladığı için 3 farklı kişi barajı (${approval.maxDistinctApprovers}/3) sağlanamadı.`;

      const targetRoleKeys =
        missingRoles.length > 0
          ? uniqueStrings(
              missingRoles.map((role) => APPROVAL_ROLE_TO_KEY[role.id]),
            )
          : APPROVAL_ROLES.map((role) => APPROVAL_ROLE_TO_KEY[role.id]);

      items.push({
        id: `room-quorum-${room.code}`,
        severity: 'warning',
        category: 'room_quorum',
        code: room.code,
        title: `${room.code} · ${room.name} (3/3 Onay Eksik · %${progress.percent})`,
        detail,
        ownerLabel: missingLabels || 'Bağımsız Onay Ekibi',
        targetRoleKeys,
        dueDate: null,
        daysRemaining: null,
        targetView: 'rooms',
        roomCode: room.code,
      });
    }
  }

  // 3. Scan Procurement packages
  for (const pkg of input.procurement) {
    if (pkg.stage === 'installed') continue;

    const daysRemaining = computeDaysRemaining(pkg.targetDelivery, refMs);
    let severity: DailyAlertItem['severity'] | null = null;
    if (
      pkg.risk === 'Kritik' &&
      (pkg.stage === 'tender' || pkg.stage === 'ordered')
    ) {
      severity = 'critical';
    } else if (
      daysRemaining !== null &&
      daysRemaining <= 14 &&
      pkg.stage !== 'delivered'
    ) {
      severity = 'warning';
    }

    if (!severity) continue;

    const stageLabel =
      PROCUREMENT_STAGES.find((entry) => entry.id === pkg.stage)?.label ??
      pkg.stage;
    const dueText = formatDueBadge(pkg.targetDelivery, daysRemaining);
    const noteSuffix = pkg.fieldNote.trim() ? ` · ${pkg.fieldNote.trim()}` : '';

    const roleKeys = uniqueStrings([
      'tedarik_ihale',
      ...(pkg.risk === 'Kritik' || severity === 'critical'
        ? ['proje_muduru']
        : []),
      ...(pkg.stage === 'tender' && pkg.risk === 'Kritik' ? ['isveren'] : []),
      ...inferRoleKeysFromText({
        text: `${pkg.discipline} ${pkg.title} ${pkg.supplier}`,
        defaultFallback: [],
      }),
    ]);

    items.push({
      id: `proc-${pkg.code}`,
      severity,
      category: 'procurement_risk',
      code: pkg.code,
      title: pkg.title,
      detail: `Aşama: ${stageLabel} · Risk: ${pkg.risk} · Termin: ${pkg.leadTimeWeeks} hafta · ${dueText}${noteSuffix}`,
      ownerLabel: pkg.supplier.trim() || pkg.discipline,
      targetRoleKeys: roleKeys,
      dueDate: pkg.targetDelivery || null,
      daysRemaining,
      targetView: 'procurement',
    });
  }

  // 4. Scan Tasks (total delayed count + top 15 with delayDays >= 5)
  const delayedIncompleteTasks = input.tasks.filter(
    (task) =>
      task.status !== 'Tamamlandı' &&
      task.status !== 'Hariç' &&
      task.delayDays > 0,
  );
  const delayedTasksTotalCount = delayedIncompleteTasks.length;

  const topDelayedTasks = delayedIncompleteTasks
    .filter((task) => task.delayDays >= 5)
    .sort((a, b) => {
      if (b.delayDays !== a.delayDays) return b.delayDays - a.delayDays;
      const aEnd = a.endDate ?? '9999-12-31';
      const bEnd = b.endDate ?? '9999-12-31';
      if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);
      return a.code.localeCompare(b.code, 'tr');
    })
    .slice(0, 15);

  for (const task of topDelayedTasks) {
    const daysRemaining = computeDaysRemaining(task.endDate, refMs);
    const isCritical = normTr(task.priority) === 'kritik';
    const progressText =
      task.progress !== null ? `%${task.progress}` : 'İlerleme yok';
    const endLabel = task.endDate
      ? `Hedef Bitiş: ${formatDate(task.endDate)}`
      : 'Tarih belirtilmemiş';

    items.push({
      id: `task-${task.code}`,
      severity: isCritical ? 'critical' : 'warning',
      category: 'task_delay',
      code: task.code,
      title: task.name,
      detail: `${task.phase} · +${task.delayDays} gün gecikme · ${task.status} (${progressText}) · ${endLabel}`,
      ownerLabel: task.owner.trim() || task.contractor.trim() || 'Planlama',
      targetRoleKeys: uniqueStrings([
        'proje_muduru',
        ...inferRoleKeysFromText({
          text: `${task.owner} ${task.contractor} ${task.phase} ${task.name}`,
          defaultFallback: ['saha_koordinatoru'],
        }),
      ]),
      dueDate: task.endDate,
      daysRemaining,
      targetView: 'plan',
    });
  }

  // 5. Sort items: critical -> warning -> info, earliest daysRemaining, category priority
  items.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;

    const aDays = a.daysRemaining ?? Number.POSITIVE_INFINITY;
    const bDays = b.daysRemaining ?? Number.POSITIVE_INFINITY;
    if (aDays !== bDays) return aDays - bDays;

    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;

    return a.code.localeCompare(b.code, 'tr');
  });

  // 6. Compute counts
  const countsByCategory: Record<DailyAlertCategory, number> = {
    kanban_deadline: 0,
    room_conflict: 0,
    room_quorum: 0,
    procurement_risk: 0,
    task_delay: 0,
  };
  let criticalCount = 0;
  let warningCount = 0;

  for (const item of items) {
    countsByCategory[item.category] += 1;
    if (item.severity === 'critical') criticalCount += 1;
    else if (item.severity === 'warning') warningCount += 1;
  }

  // 7. Build roleGroups
  const editors = input.editors ?? [];
  const roleGroups: DailyRoleDigestGroup[] = ROLE_GROUP_DEFINITIONS.map(
    (def) => {
      const seenEmails = new Set<string>();
      const matchedEmails: Array<{ email: string; label: string }> = [];
      for (const editor of editors) {
        if (!editorMatchesRoleGroup(editor, def.roleKey)) continue;
        const cleanEmail = editor.email.trim().toLowerCase();
        if (!cleanEmail || seenEmails.has(cleanEmail)) continue;
        seenEmails.add(cleanEmail);
        matchedEmails.push({
          email: editor.email.trim(),
          label: editor.label.trim() || editor.email.trim(),
        });
      }

      const groupItems = items.filter((item) =>
        item.targetRoleKeys.includes(def.roleKey),
      );
      return {
        roleKey: def.roleKey,
        roleTitle: def.roleTitle,
        emails: matchedEmails,
        items: groupItems,
        criticalCount: groupItems.filter((i) => i.severity === 'critical')
          .length,
        warningCount: groupItems.filter((i) => i.severity === 'warning').length,
      };
    },
  );

  return {
    generatedDate,
    criticalCount,
    warningCount,
    totalCount: items.length,
    countsByCategory,
    stats: {
      kanbanUrgentCount: countsByCategory.kanban_deadline,
      roomConflictCount: countsByCategory.room_conflict,
      roomQuorumCount: countsByCategory.room_quorum,
      procurementRiskCount: countsByCategory.procurement_risk,
      delayedTasksTotalCount,
    },
    items,
    roleGroups,
  };
}

function severityTag(severity: DailyAlertItem['severity']): string {
  if (severity === 'critical') return 'KRİTİK';
  if (severity === 'warning') return 'UYARI';
  return 'BİLGİ';
}

export function formatDailyDigestWhatsApp(
  digest: DailyDigestResult,
  projectName: string,
): string {
  const dateLabel = formatDate(digest.generatedDate);
  const lines: string[] = [
    `*${projectName} — Günlük Uyarı & Takip Özeti (${dateLabel})*`,
    `🚨 *${digest.criticalCount} Kritik* · ⚠️ *${digest.warningCount} Uyarı* · Toplam ${digest.totalCount} aktif kayıt`,
    '',
    `• Onay Çakışması: ${digest.stats.roomConflictCount} mahal`,
    `• 48s Termin / Kritik Kanban: ${digest.stats.kanbanUrgentCount} kayıt`,
    `• 3/3 Onay Bekleyen Mahal: ${digest.stats.roomQuorumCount} mahal`,
    `• Tedarik Riski: ${digest.stats.procurementRiskCount} paket`,
    `• Gecikmeli Takvim Görevi: ${digest.stats.delayedTasksTotalCount} kalem`,
  ];

  if (digest.items.length === 0) {
    lines.push('', '✅ Bugün için kritik blokaj veya acil uyarı bulunmuyor.');
  } else {
    lines.push('', '*Öncelikli Eylemler:*');
    const visible = digest.items.slice(0, 12);
    for (const item of visible) {
      const dueStr =
        item.daysRemaining !== null
          ? item.daysRemaining < 0
            ? ` · ${Math.abs(item.daysRemaining)}g gecikme`
            : item.daysRemaining === 0
              ? ' · BUGÜN'
              : ` · ${item.daysRemaining}g`
          : '';
      lines.push(
        `• [${severityTag(item.severity)}] *${item.code}* — ${item.title}${dueStr} (${item.ownerLabel})`,
      );
    }
    if (digest.items.length > visible.length) {
      lines.push(
        `… ve +${digest.items.length - visible.length} ek uyarı portalda listeleniyor.`,
      );
    }
  }

  const portalUrl = getPortalUrl();
  if (portalUrl) {
    lines.push('', `🔗 Canlı Saha Portalı: ${portalUrl}`);
  }
  return lines.join('\n');
}

export function buildDailyDigestMailto(
  email: string,
  label: string,
  items: DailyAlertItem[],
  projectName: string,
): string {
  const cleanEmail = email.trim().replaceAll(/[\r\n\s]/g, '');
  const criticalCount = items.filter((i) => i.severity === 'critical').length;
  const warningCount = items.filter((i) => i.severity === 'warning').length;
  const subject = `[${projectName}] Günlük Saha Uyarı Özeti (${criticalCount} Kritik, ${warningCount} Uyarı)`;

  const greetingName = label.trim() || 'Ekip Üyesi';
  const bodyLines: string[] = [
    `Merhaba ${greetingName},`,
    '',
    `${projectName} projesi günlük koordinasyon ve aksiyon özetiniz:`,
    `Kritik: ${criticalCount} · Uyarı: ${warningCount} · Toplam: ${items.length}`,
    '',
  ];

  if (items.length === 0) {
    bodyLines.push('Şu an rolünüze atanmış aktif uyarı bulunmamaktadır.');
  } else {
    const capped = items.slice(0, 20);
    for (const item of capped) {
      bodyLines.push(
        `- [${severityTag(item.severity)}] ${item.code}: ${item.title}`,
      );
      bodyLines.push(`  Detay: ${item.detail}`);
    }
    if (items.length > capped.length) {
      bodyLines.push(
        `... ve +${items.length - capped.length} ek madde için portalı kontrol edin.`,
      );
    }
  }

  const portalUrl = getPortalUrl();
  if (portalUrl) {
    bodyLines.push('', `Canlı Portal: ${portalUrl}`);
  }

  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
}

export function buildDailyWebhookPayload(
  digest: DailyDigestResult,
  projectName: string,
) {
  const portalUrl = getPortalUrl();
  return {
    text: formatDailyDigestWhatsApp(digest, projectName),
    projectName,
    generatedDate: digest.generatedDate,
    summary: {
      criticalCount: digest.criticalCount,
      warningCount: digest.warningCount,
      totalCount: digest.totalCount,
      countsByCategory: digest.countsByCategory,
      stats: digest.stats,
    },
    topAlerts: digest.items.slice(0, 15).map((item) => ({
      id: item.id,
      severity: item.severity,
      category: item.category,
      code: item.code,
      title: item.title,
      detail: item.detail,
      ownerLabel: item.ownerLabel,
      dueDate: item.dueDate,
      daysRemaining: item.daysRemaining,
      targetView: item.targetView,
      roomCode: item.roomCode ?? null,
    })),
    roleSummaries: digest.roleGroups.map((group) => ({
      roleKey: group.roleKey,
      roleTitle: group.roleTitle,
      emails: group.emails.map((e) => e.email),
      criticalCount: group.criticalCount,
      warningCount: group.warningCount,
      totalCount: group.items.length,
    })),
    portalUrl,
    timestamp: new Date().toISOString(),
  };
}

export async function sendDailyDigestWebhook(
  webhookUrl: string,
  digest: DailyDigestResult,
  projectName: string,
): Promise<void> {
  const cleanUrl = webhookUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error(
      'Webhook URL adresi http:// veya https:// ile başlamalıdır.',
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    throw new Error('Geçerli bir webhook URL adresi girin.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      'Webhook URL adresi http:// veya https:// ile başlamalıdır.',
    );
  }

  const payload = buildDailyWebhookPayload(digest, projectName);
  const response = await fetch(parsed.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const suffix = bodyText.trim() ? ` (${bodyText.trim().slice(0, 120)})` : '';
    throw new Error(
      `Webhook gönderimi başarısız oldu: HTTP ${response.status}${suffix}`,
    );
  }
}
