import { getPortalUrl } from './app-config.ts';
import { enrichIssue, kanbanStageLabel } from './field-issues.ts';
import { formatDate } from './format.ts';
import { downloadXlsxFile, type MiniXlsxSheet } from './mini-xlsx.ts';
import type { ConfirmationImport, TaskImport } from './plan-import.ts';
import { PROCUREMENT_STAGES, type ProcurementPackage } from './procurement.ts';
import {
  analyzeRoomApprovals,
  computeRoomProgress,
  type RoomHandover,
} from './room-handover.ts';
import type { ScheduleResult } from './schedule.ts';

export function buildWhatsAppExecutiveSummary(input: {
  projectName: string;
  targetDate: string | null;
  schedule: ScheduleResult;
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
}): string {
  const enrichedIssues = input.confirmations.map(enrichIssue);
  const openIssues = enrichedIssues.filter(
    (item) => item.stage !== 'done' && item.stage !== 'excluded',
  );
  const criticalIssues = openIssues.filter(
    (item) => item.priority === 'Kritik',
  );
  const closedIssues = enrichedIssues.filter((item) => item.stage === 'done');

  let roomConflicts = 0;
  let roomCompleted = 0;
  let totalPhotos = 0;
  for (const room of input.rooms) {
    const progress = computeRoomProgress(room);
    if (progress.status === 'Teslim Edildi') roomCompleted += 1;
    const approval = analyzeRoomApprovals(room);
    if (approval.hasConflict) roomConflicts += 1;
    totalPhotos += approval.totalPhotos;
  }

  const criticalProcurement = input.procurement.filter(
    (pkg) => pkg.risk === 'Kritik' && pkg.stage !== 'installed',
  );

  const today = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const portalUrl = getPortalUrl();

  const lines = [
    `*${input.projectName} — Yönetici Saha Özeti (${today})*`,
    '',
    `📊 *Genel İlerleme:* %${input.schedule.overallProgress ?? 0} (${input.tasks.length} görev)`,
    `🎯 *Hedef Teslim:* ${formatDate(input.targetDate)} (Tahmini: ${formatDate(input.schedule.forecastFinish)})`,
    `🏗️ *Mahal QA/QC:* ${input.rooms.length} mahal · ${roomCompleted} kesin teslim · ${roomConflicts} çakışmalı mahal · ${totalPhotos} saha fotoğrafı`,
    `📋 *Şantiye Kanban:* ${openIssues.length} açık (${criticalIssues.length} kritik) · ${closedIssues.length} kapatıldı`,
    '',
    '🚨 *Öncelikli Kritik Konular:*',
    ...criticalIssues
      .slice(0, 5)
      .map(
        (entry, idx) =>
          `${idx + 1}. [${entry.item.code}] ${entry.item.subject} (${entry.floor} · ${kanbanStageLabel(entry.stage)})`,
      ),
    '',
    '📦 *Kritik Uzun Terminli Tedarikler:*',
    ...criticalProcurement.slice(0, 4).map((pkg) => {
      const stageLabel =
        PROCUREMENT_STAGES.find((s) => s.id === pkg.stage)?.shortLabel ??
        pkg.stage;
      return `• [${pkg.code}] ${pkg.title} — ${stageLabel} (Hedef: ${formatDate(pkg.targetDelivery)})`;
    }),
    ...(portalUrl ? ['', `🔗 Canlı Saha Portalı: ${portalUrl}`] : []),
  ];

  return lines.join('\n');
}

export function buildExecutiveWorkbookSheets(input: {
  projectCode: string;
  projectName: string;
  targetDate: string | null;
  schedule: ScheduleResult;
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
}): MiniXlsxSheet[] {
  const enriched = input.confirmations.map(enrichIssue);
  const openCount = enriched.filter(
    (e) => e.stage !== 'done' && e.stage !== 'excluded',
  ).length;
  const criticalCount = enriched.filter(
    (e) =>
      e.priority === 'Kritik' && e.stage !== 'done' && e.stage !== 'excluded',
  ).length;
  const conflictRoomsCount = input.rooms.filter(
    (r) => analyzeRoomApprovals(r).hasConflict,
  ).length;

  const summarySheet: MiniXlsxSheet = {
    name: 'Yonetici_Ozeti',
    headers: ['Gösterge', 'Değer'],
    colWidths: [28, 48],
    rows: [
      ['Proje', input.projectName],
      ['Proje Kodu', input.projectCode],
      ['Rapor Tarihi', new Date().toISOString().slice(0, 10)],
      ['Hedef Teslim', formatDate(input.targetDate)],
      ['Tahmini Bitiş', formatDate(input.schedule.forecastFinish)],
      ['Genel İlerleme (%)', input.schedule.overallProgress ?? 0],
      ['Toplam Mahal', input.rooms.length],
      ['Çakışmalı Mahal Sayısı', conflictRoomsCount],
      ['Açık Kanban Konusu', openCount],
      ['Kritik Açık Konu', criticalCount],
      ['Tedarik Paketi Sayısı', input.procurement.length],
    ],
  };

  const roomsSheet: MiniXlsxSheet = {
    name: 'Mahaller_4_Disiplin',
    headers: [
      'Mahal Kodu',
      'Mahal Adı',
      'Kat',
      'Alan (m²)',
      'Rejim',
      'Durum',
      'İlerleme (%)',
      'Açık Punch',
      'Farklı Onaylayan (Max/3)',
      'Saha Koord. (Faz 1-2)',
      'Mekanik Koord. (Faz 1-2)',
      'Proje Müdürü (Faz 1-2)',
      'İşveren (Faz 1-2)',
      'Çakışma',
      'Fotoğraf Sayısı',
    ],
    colWidths: [15, 30, 22, 10, 14, 14, 12, 11, 18, 18, 18, 18, 16, 12, 14],
    rows: input.rooms.map((room) => {
      const progress = computeRoomProgress(room);
      const approval = analyzeRoomApprovals(room);
      const stage12 = approval.stageAnalyses['1-2'];
      const roleDecision = (roleId: string) =>
        stage12?.entries.find((e) => e.role === roleId)?.decision ?? 'Bekliyor';
      return [
        room.code,
        room.name,
        room.floor,
        room.areaSqm ?? '',
        room.regime,
        progress.status,
        progress.percent,
        progress.openPunchCount,
        `${approval.maxDistinctApprovers}/3`,
        roleDecision('site_coordinator'),
        roleDecision('mechanical_coordinator'),
        roleDecision('project_manager'),
        roleDecision('client'),
        approval.hasConflict ? `VAR (${approval.conflictCount})` : 'Yok',
        approval.totalPhotos,
      ];
    }),
  };

  const kanbanSheet: MiniXlsxSheet = {
    name: 'Saha_Kanban',
    headers: [
      'Kod',
      'Disiplin',
      'Kat',
      'Öncelik',
      'Aşama',
      'Konu',
      'Sorumlu',
      'Termin',
      'Son Not',
      'Kapanış Kanıtı',
    ],
    colWidths: [12, 22, 16, 10, 15, 48, 22, 12, 44, 24],
    rows: enriched.map((entry) => [
      entry.item.code,
      entry.disciplineKey,
      entry.floor,
      entry.priority,
      kanbanStageLabel(entry.stage),
      entry.item.subject,
      entry.item.owner,
      entry.item.dueDate ?? '',
      entry.notes[entry.notes.length - 1] ?? '',
      entry.item.closingDocument,
    ]),
  };

  const procurementSheet: MiniXlsxSheet = {
    name: 'Tedarik_Ihale',
    headers: [
      'Kod',
      'Paket',
      'Disiplin',
      'Tedarikçi',
      'Aşama',
      'Risk',
      'Termin (Hafta)',
      'Sipariş Tarihi',
      'Hedef Teslim',
      'Hedef Montaj Bitiş',
      'Not',
    ],
    colWidths: [10, 40, 20, 24, 16, 10, 14, 14, 14, 16, 42],
    rows: input.procurement.map((pkg) => [
      pkg.code,
      pkg.title,
      pkg.discipline,
      pkg.supplier,
      PROCUREMENT_STAGES.find((s) => s.id === pkg.stage)?.label ?? pkg.stage,
      pkg.risk,
      pkg.leadTimeWeeks,
      pkg.orderDate ?? '',
      pkg.targetDelivery,
      pkg.targetInstallEnd,
      pkg.fieldNote,
    ]),
  };

  return [summarySheet, roomsSheet, kanbanSheet, procurementSheet];
}

export function exportExecutiveWorkbookXlsx(input: {
  projectCode: string;
  projectName: string;
  targetDate: string | null;
  schedule: ScheduleResult;
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
}): void {
  const sheets = buildExecutiveWorkbookSheets(input);
  const stamp = new Date().toISOString().slice(0, 10);
  downloadXlsxFile(
    `${input.projectCode}_Yonetici_Raporu_${stamp}.xlsx`,
    sheets,
  );
}
