import { getPortalUrl } from './app-config.ts';
import { enrichIssue, kanbanStageLabel } from './field-issues.ts';
import { formatDate } from './format.ts';
import type {
  ConfirmationImport,
  DocumentImport,
  ReportImport,
  TaskImport,
} from './plan-import.ts';
import { PROCUREMENT_STAGES, type ProcurementPackage } from './procurement.ts';
import {
  analyzeRoomApprovals,
  computeRoomProgress,
  inferFloorKey,
  ROOM_FLOOR_KEYS,
  ROOM_FLOOR_LABELS,
  type RoomHandover,
} from './room-handover.ts';
import type { ScheduleResult } from './schedule.ts';
import { totalHeadcount, type DailyManpowerEntry } from './site-ops.ts';

export type FloorBreakdownMetric = {
  floorKey: string;
  label: string;
  total: number;
  avgPercent: number;
  delivered: number;
  missing: number;
};

export type WeeklyReportMetrics = {
  periodStart: string;
  periodEnd: string;
  overallProgress: number | null;
  completedTasks: number;
  inProgressTasks: number;
  delayedTasks: number;
  totalRooms: number;
  deliveredRooms: number;
  activeRooms: number;
  missingRooms: number;
  roomConflictCount: number;
  totalRoomPhotos: number;
  openPunchCount: number;
  openKanbanCount: number;
  criticalKanbanCount: number;
  closedKanbanCount: number;
  manpowerDaysCount: number;
  avgDailyHeadcount: number;
  totalManDays: number;
  avgHseScore: number | null;
  criticalProcurementCount: number;
  floorBreakdown: FloorBreakdownMetric[];
};

export type AutoWeeklyReportResult = {
  report: ReportImport;
  metrics: WeeklyReportMetrics;
  whatsAppText: string;
};

function sanitizeIsoDate(
  candidate: string | undefined,
  fallback: string,
): string {
  const clean = (candidate ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : fallback;
}

export function generateUniqueWeeklyReportCode(
  periodEnd: string,
  existingReports: ReportImport[],
): string {
  const cleanEnd = /^\d{4}-\d{2}-\d{2}$/.test(periodEnd.trim())
    ? periodEnd.trim()
    : new Date().toISOString().slice(0, 10);
  const base = `RAP-${cleanEnd.replaceAll('-', '')}-HAFTALIK`;
  const used = new Set(
    existingReports.map((item) => item.code.trim().toUpperCase()),
  );
  if (!used.has(base.toUpperCase())) {
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}-${suffix}`.toUpperCase())) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function formatWeeklyWhatsAppReport(
  report: ReportImport,
  metrics: WeeklyReportMetrics,
  projectName: string,
): string {
  const rangeLabel = `${formatDate(metrics.periodStart)} – ${formatDate(metrics.periodEnd)}`;
  const hseLabel =
    metrics.avgHseScore !== null ? `${metrics.avgHseScore}/100` : 'Kayıt yok';

  const floorLines = metrics.floorBreakdown
    .filter((row) => row.total > 0)
    .map(
      (row) =>
        `  • ${row.label}: Ort. %${row.avgPercent} (${row.delivered}/${row.total} teslim, ${row.missing} eksikli)`,
    );

  const portalUrl = getPortalUrl();
  const lines = [
    `*${projectName} — Haftalık Saha Raporu (${report.code})*`,
    `📅 *Dönem:* ${rangeLabel}`,
    '',
    `📊 *İş Programı:* %${metrics.overallProgress ?? 0} genel ilerleme · ${metrics.completedTasks} tamamlandı · ${metrics.inProgressTasks} devam · ${metrics.delayedTasks} gecikmeli`,
    `🏗️ *Mahal QA/QC (${metrics.totalRooms} mahal):* ${metrics.deliveredRooms} teslim · ${metrics.activeRooms} devam · ${metrics.missingRooms} eksikli · ${metrics.roomConflictCount} çakışma · ${metrics.openPunchCount} açık punch · ${metrics.totalRoomPhotos} fotoğraf`,
    ...(floorLines.length
      ? ['*Kat Bazlı Mahal İlerlemesi:*', ...floorLines]
      : []),
    `📋 *Kanban Koordinasyon:* ${metrics.openKanbanCount} açık (${metrics.criticalKanbanCount} kritik) · ${metrics.closedKanbanCount} kapatıldı`,
    `👷 *Saha Ekibi & İSG:* ${metrics.manpowerDaysCount} gün kayıt · Toplam ${metrics.totalManDays} adam-gün (Ort. ${metrics.avgDailyHeadcount} kişi/gün) · Ort. İSG: ${hseLabel}`,
    `📦 *Kritik Tedarik Riskleri:* ${metrics.criticalProcurementCount} kalem takip gerektiriyor`,
    '',
    '📝 *Dönem Özeti:*',
    report.generalNote,
    ...(portalUrl ? ['', `🔗 Canlı Saha Portalı: ${portalUrl}`] : []),
  ];

  return lines.join('\n');
}

export function buildAutoWeeklyReport(input: {
  projectCode: string;
  projectName: string;
  targetDate: string | null;
  periodStart: string;
  periodEnd: string;
  reportDate?: string;
  schedule: ScheduleResult;
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
  manpower: DailyManpowerEntry[];
  documents: DocumentImport[];
  existingReports: ReportImport[];
}): AutoWeeklyReportResult {
  const todayIso = new Date().toISOString().slice(0, 10);
  const rawStart = sanitizeIsoDate(input.periodStart, todayIso);
  const rawEnd = sanitizeIsoDate(input.periodEnd, todayIso);
  const periodStart = rawStart <= rawEnd ? rawStart : rawEnd;
  const periodEnd = rawStart <= rawEnd ? rawEnd : rawStart;
  const reportDate = sanitizeIsoDate(input.reportDate, periodEnd);

  const completedTasks = input.tasks.filter(
    (task) => task.status === 'Tamamlandı',
  ).length;
  const inProgressTasks = input.tasks.filter(
    (task) => task.status === 'Devam Ediyor',
  ).length;
  const delayedTasks = input.tasks.filter((task) => task.delayDays > 0).length;

  let deliveredRooms = 0;
  let activeRooms = 0;
  let missingRooms = 0;
  let roomConflictCount = 0;
  let totalRoomPhotos = 0;
  let openPunchCount = 0;
  const conflictRoomSummaries: string[] = [];

  const floorBuckets = new Map<
    string,
    {
      label: string;
      count: number;
      percentSum: number;
      delivered: number;
      missing: number;
    }
  >();
  for (const key of ROOM_FLOOR_KEYS) {
    floorBuckets.set(key, {
      label: ROOM_FLOOR_LABELS[key],
      count: 0,
      percentSum: 0,
      delivered: 0,
      missing: 0,
    });
  }

  for (const room of input.rooms) {
    const progress = computeRoomProgress(room);
    const approval = analyzeRoomApprovals(room);
    if (progress.status === 'Teslim Edildi') deliveredRooms += 1;
    else if (progress.status === 'Devam Ediyor') activeRooms += 1;
    else if (progress.status === 'Eksikli') missingRooms += 1;

    if (approval.hasConflict) {
      roomConflictCount += 1;
      if (conflictRoomSummaries.length < 5) {
        conflictRoomSummaries.push(
          `${room.code} (${room.name} · ${approval.conflictCount} çakışma)`,
        );
      }
    }
    totalRoomPhotos += approval.totalPhotos;
    openPunchCount += progress.openPunchCount;

    const fk = room.specs?.floorKey || inferFloorKey(room.floor);
    const key = fk || 'DİĞER';
    const existingBucket = floorBuckets.get(key) ?? {
      label: room.floor || 'Diğer Katlar',
      count: 0,
      percentSum: 0,
      delivered: 0,
      missing: 0,
    };
    existingBucket.count += 1;
    existingBucket.percentSum += progress.percent;
    if (progress.status === 'Teslim Edildi') existingBucket.delivered += 1;
    if (progress.status === 'Eksikli') existingBucket.missing += 1;
    floorBuckets.set(key, existingBucket);
  }

  const floorBreakdown: FloorBreakdownMetric[] = Array.from(
    floorBuckets.entries(),
  )
    .filter(([, bucket]) => bucket.count > 0)
    .map(([floorKey, bucket]) => ({
      floorKey,
      label: bucket.label,
      total: bucket.count,
      avgPercent: Math.round(bucket.percentSum / bucket.count),
      delivered: bucket.delivered,
      missing: bucket.missing,
    }));

  const enrichedKanban = input.confirmations.map(enrichIssue);
  const openKanban = enrichedKanban.filter(
    (entry) => entry.stage !== 'done' && entry.stage !== 'excluded',
  );
  const criticalKanban = openKanban.filter(
    (entry) => entry.priority === 'Kritik',
  );
  const reviewKanban = openKanban.filter((entry) => entry.stage === 'review');
  const closedKanban = enrichedKanban.filter((entry) => entry.stage === 'done');

  const sortedManpower = [...input.manpower].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const periodManpower = sortedManpower.filter(
    (entry) => entry.date >= periodStart && entry.date <= periodEnd,
  );
  const usedFallbackManpower =
    periodManpower.length === 0 && sortedManpower.length > 0;
  const effectiveManpower = usedFallbackManpower
    ? sortedManpower.slice(0, 7)
    : periodManpower;

  const manpowerDaysCount = effectiveManpower.length;
  let totalManDays = 0;
  let hseSum = 0;
  const tradeTotals = {
    kabaInce: 0,
    seramikSap: 0,
    mekanikHvac: 0,
    elektrik: 0,
    sogukOda: 0,
    isgYonetim: 0,
  };
  for (const entry of effectiveManpower) {
    totalManDays += totalHeadcount(entry);
    hseSum += entry.hseScore;
    tradeTotals.kabaInce += entry.trades.kabaInce;
    tradeTotals.seramikSap += entry.trades.seramikSap;
    tradeTotals.mekanikHvac += entry.trades.mekanikHvac;
    tradeTotals.elektrik += entry.trades.elektrik;
    tradeTotals.sogukOda += entry.trades.sogukOda;
    tradeTotals.isgYonetim += entry.trades.isgYonetim;
  }
  const avgDailyHeadcount =
    manpowerDaysCount > 0 ? Math.round(totalManDays / manpowerDaysCount) : 0;
  const avgHseScore =
    manpowerDaysCount > 0 ? Math.round(hseSum / manpowerDaysCount) : null;

  const atRiskProcurement = input.procurement.filter(
    (pkg) =>
      (pkg.risk === 'Kritik' || pkg.risk === 'Yüksek') &&
      pkg.stage !== 'installed',
  );
  const criticalProcurementCount = atRiskProcurement.filter(
    (pkg) => pkg.risk === 'Kritik',
  ).length;

  const metrics: WeeklyReportMetrics = {
    periodStart,
    periodEnd,
    overallProgress: input.schedule.overallProgress,
    completedTasks,
    inProgressTasks,
    delayedTasks,
    totalRooms: input.rooms.length,
    deliveredRooms,
    activeRooms,
    missingRooms,
    roomConflictCount,
    totalRoomPhotos,
    openPunchCount,
    openKanbanCount: openKanban.length,
    criticalKanbanCount: criticalKanban.length,
    closedKanbanCount: closedKanban.length,
    manpowerDaysCount,
    avgDailyHeadcount,
    totalManDays,
    avgHseScore,
    criticalProcurementCount,
    floorBreakdown,
  };

  const phaseSummaries = input.schedule.phases
    .slice(0, 8)
    .map(
      (phase) =>
        `• ${phase.name}: %${phase.progress ?? 0} (${phase.tasks.length} kalem${phase.delayDays > 0 ? `, +${phase.delayDays} iş günü sapma` : ''})`,
    );

  const floorProgressLines = floorBreakdown.map(
    (row) =>
      `• ${row.label}: Ort. %${row.avgPercent} (${row.delivered}/${row.total} teslim, ${row.missing} eksikli)`,
  );

  const procurementLines = atRiskProcurement.slice(0, 5).map((pkg) => {
    const stageLabel =
      PROCUREMENT_STAGES.find((s) => s.id === pkg.stage)?.shortLabel ??
      pkg.stage;
    return `• [${pkg.code}] ${pkg.title} — ${stageLabel} (Hedef teslim: ${formatDate(pkg.targetDelivery)})`;
  });

  const manpowerNotes = effectiveManpower.slice(0, 5).map((entry) => {
    const hc = totalHeadcount(entry);
    return `• ${formatDate(entry.date)}: ${hc} kişi · İSG ${entry.hseScore}/100${entry.note ? ` — ${entry.note}` : ''}`;
  });

  const criticalKanbanLines = criticalKanban
    .slice(0, 5)
    .map(
      (entry) =>
        `• [${entry.item.code}] ${entry.item.subject} (${entry.floor} · ${kanbanStageLabel(entry.stage)}${entry.item.owner ? ` · ${entry.item.owner}` : ''})`,
    );

  const code = generateUniqueWeeklyReportCode(periodEnd, input.existingReports);

  const approvedDocsCount = input.documents.filter((doc) =>
    doc.status.toLocaleLowerCase('tr-TR').includes('onay'),
  ).length;

  const generalNote = [
    `${input.projectName} (${input.projectCode}) ${formatDate(periodStart)} – ${formatDate(periodEnd)} haftalık saha özetidir.`,
    `Genel iş programı ilerlemesi %${metrics.overallProgress ?? 0} seviyesinde olup toplam ${input.tasks.length} iş kaleminin ${completedTasks} adedi tamamlanmış, ${inProgressTasks} adedi devam etmektedir (${delayedTasks} kalem gecikme takibinde).`,
    `Hedef teslim: ${formatDate(input.targetDate)} · Güncel tahmini bitiş: ${formatDate(input.schedule.forecastFinish)}.`,
    `${input.rooms.length} mahal QA/QC kapsamında ${deliveredRooms} mahal kesin teslim, ${activeRooms} mahal aktif kontrolde ve ${missingRooms} mahal eksik giderme sürecindedir; Kanban panosunda ${openKanban.length} açık (${criticalKanban.length} kritik) ve ${closedKanban.length} kapatılmış konu mevcuttur.`,
  ].join(' ');

  const progressNote = [
    'Faz Bazlı İlerleme:',
    ...(phaseSummaries.length
      ? phaseSummaries
      : ['• İş planı verisi bekleniyor.']),
    '',
    `Kat Bazlı Mahal Durumu (${input.rooms.length} Mahal):`,
    ...(floorProgressLines.length
      ? floorProgressLines
      : ['• Mahal kaydı bekleniyor.']),
    '',
    `Tedarik & İhale Riskleri (${atRiskProcurement.length} takip paketi) · Belgeler (${input.documents.length} toplam, ${approvedDocsCount} onaylı):`,
    ...(procurementLines.length
      ? procurementLines
      : ['• Aktif kritik tedarik riski bulunmuyor.']),
  ].join('\n');

  const teamNote = effectiveManpower.length
    ? [
        `${usedFallbackManpower ? 'Seçilen aralıkta günlük kayıt bulunmadığı için en güncel ' + manpowerDaysCount + ' puantaj günü baz alınmıştır.' : `Dönem içinde ${manpowerDaysCount} gün aktif puantaj kaydedilmiştir.`}`,
        `Toplam adam-gün: ${totalManDays} · Günlük ortalama saha mevcudu: ${avgDailyHeadcount} kişi.`,
        `Ekip Dağılımı (Adam-Gün): Kaba/İnce ${tradeTotals.kabaInce} · Seramik/Şap ${tradeTotals.seramikSap} · Mekanik/HVAC ${tradeTotals.mekanikHvac} · Elektrik ${tradeTotals.elektrik} · Soğuk Oda ${tradeTotals.sogukOda} · İSG/Yönetim ${tradeTotals.isgYonetim}.`,
        '',
        'Günlük Saha Gözlemleri:',
        ...manpowerNotes,
      ].join('\n')
    : 'Bu dönem için günlük puantaj kaydı henüz girilmemiştir.';

  const safetyQualityNote = [
    `Ortalama İSG Puanı: ${avgHseScore !== null ? `${avgHseScore}/100` : 'Kayıt yok'} · Açık Mahal Punch: ${openPunchCount} · Teyit/Kontrol Bekleyen Kanban: ${reviewKanban.length} · Yüklenen Saha Fotoğrafı: ${totalRoomPhotos}.`,
    roomConflictCount > 0
      ? `Mahal 4-Disiplin Çakışmaları (${roomConflictCount} mahal): ${conflictRoomSummaries.join('; ')}.`
      : 'Mahal 4-disiplin onay matrisinde aktif çakışma bulunmamaktadır.',
    '',
    `Öncelikli Kritik Kanban Konuları (${criticalKanban.length} kritik):`,
    ...(criticalKanbanLines.length
      ? criticalKanbanLines
      : ['• Açık kritik Kanban maddesi bulunmuyor.']),
  ].join('\n');

  const report: ReportImport = {
    code,
    periodStart,
    periodEnd,
    reportDate,
    recordType: 'Haftalık İlerleme Raporu',
    generalNote,
    progressNote,
    teamNote,
    safetyQualityNote,
    sourceDocument: 'Otomatik Haftalık Rapor Oluşturucu',
  };

  return {
    report,
    metrics,
    whatsAppText: formatWeeklyWhatsAppReport(
      report,
      metrics,
      input.projectName,
    ),
  };
}
