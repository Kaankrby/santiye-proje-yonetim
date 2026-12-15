import { APP_NAME, DEFAULT_PROJECT_CODE } from './app-config.ts';
import {
  buildArchiveMonthFolder,
  formatArchiveDateStamp,
  sanitizeDriveSegment,
} from './drive-folders.ts';
import {
  buildExecutiveWorkbookSheets,
  buildWhatsAppExecutiveSummary,
} from './executive-export.ts';
import { enrichIssue, kanbanStageLabel } from './field-issues.ts';
import { formatDate, type DisplayDocument } from './format.ts';
import type { MiniXlsxSheet } from './mini-xlsx.ts';
import type {
  ConfirmationImport,
  ReportImport,
  TaskImport,
} from './plan-import.ts';
import type { ProcurementPackage } from './procurement.ts';
import type { RoomHandover } from './room-handover.ts';
import type { ScheduleResult } from './schedule.ts';
import { totalHeadcount, type DailyManpowerEntry } from './site-ops.ts';

export function buildSiteReportMarkdown(
  report: ReportImport,
  projectName: string,
): {
  dateStamp: string;
  monthFolder: string;
  fileName: string;
  content: string;
} {
  const dateStamp = formatArchiveDateStamp(
    report.reportDate || report.periodEnd || report.periodStart,
  );
  const monthFolder = buildArchiveMonthFolder(dateStamp);
  const safeCode = sanitizeDriveSegment(report.code, 'Rapor', 44);
  const fileName = `${dateStamp}_${safeCode}.md`;

  const lines = [
    `# ${projectName} — Saha Raporu (${report.code})`,
    '',
    `- **Arşiv Tarihi:** ${dateStamp}`,
    `- **Rapor Kodu:** ${report.code}`,
    `- **Kayıt Türü:** ${report.recordType || 'Saha Raporu'}`,
    `- **Dönem:** ${formatDate(report.periodStart)} – ${formatDate(report.periodEnd)}`,
    `- **Rapor Tarihi:** ${report.reportDate ? formatDate(report.reportDate) : 'Belirtilmedi'}`,
    `- **Kaynak Belge:** ${report.sourceDocument || 'Canlı Portal Kaydı'}`,
    '',
    '## 1. Dönem Özeti',
    report.generalNote?.trim() || 'Belirtilmedi.',
    '',
    '## 2. Fiziksel İlerleme Notu',
    report.progressNote?.trim() || 'Belirtilmedi.',
    '',
    '## 3. Saha Ekibi & Taşeron Durumu',
    report.teamNote?.trim() || 'Belirtilmedi.',
    '',
    '## 4. İSG, Kalite & Koordinasyon Notu',
    report.safetyQualityNote?.trim() || 'Belirtilmedi.',
    '',
    '---',
    `_Bu rapor ${APP_NAME} tarafından Google Drive (03_Saha_Raporlari) arşivine tarihli olarak aktarılmıştır._`,
  ];

  return {
    dateStamp,
    monthFolder,
    fileName,
    content: lines.join('\n'),
  };
}

export function buildManpowerReportMarkdown(
  entry: DailyManpowerEntry,
  allEntries: DailyManpowerEntry[],
  projectName: string,
): {
  dateStamp: string;
  monthFolder: string;
  fileName: string;
  content: string;
} {
  const dateStamp = formatArchiveDateStamp(entry.date);
  const monthFolder = buildArchiveMonthFolder(dateStamp);
  const fileName = `${dateStamp}_Gunluk_Puantaj_ISG.md`;
  const dailyTotal = totalHeadcount(entry);
  const recentSeven = [...allEntries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);
  const weeklyManDays = recentSeven.reduce(
    (sum, item) => sum + totalHeadcount(item),
    0,
  );

  const lines = [
    `# ${projectName} — Günlük Saha Puantajı & İSG Özeti (${dateStamp})`,
    '',
    `- **Tarih:** ${formatDate(dateStamp)} (${dateStamp})`,
    `- **Toplam Saha Kadrosu:** ${dailyTotal} kişi`,
    `- **Son 7 Kayıt Adam-Gün Toplamı:** ${weeklyManDays} adam-gün`,
    `- **Hava Durumu:** ${entry.weather || 'Belirtilmedi'}`,
    `- **İSG Saha Skoru:** ${entry.hseScore}/100`,
    '',
    '## Ekip Dağılımı',
    '| Disiplin / Taşeron Grubu | Kişi Sayısı |',
    '| --- | ---: |',
    `| Kaba & İnce İşler | ${entry.trades.kabaInce} |`,
    `| Seramik & Şap | ${entry.trades.seramikSap} |`,
    `| Mekanik & HVAC | ${entry.trades.mekanikHvac} |`,
    `| Elektrik | ${entry.trades.elektrik} |`,
    `| Soğuk Oda | ${entry.trades.sogukOda} |`,
    `| İSG & Şantiye Yönetimi | ${entry.trades.isgYonetim} |`,
    `| **TOPLAM** | **${dailyTotal}** |`,
    '',
    '## Günlük Saha Notu',
    entry.note?.trim() || 'Günlük saha puantaj kaydı.',
    '',
    '---',
    `_${APP_NAME} · Otomatik Tarihli Drive Arşivi (03_Saha_Raporlari)_`,
  ];

  return {
    dateStamp,
    monthFolder,
    fileName,
    content: lines.join('\n'),
  };
}

export function buildKanbanArchiveBundle(input: {
  projectCode: string;
  projectName: string;
  confirmations: ConfirmationImport[];
  dateStamp?: string;
}): {
  dateStamp: string;
  monthFolder: string;
  mdFileName: string;
  markdown: string;
  xlsxFileName: string;
  xlsxSheets: MiniXlsxSheet[];
} {
  const dateStamp = formatArchiveDateStamp(input.dateStamp);
  const monthFolder = buildArchiveMonthFolder(dateStamp);
  const enriched = input.confirmations.map(enrichIssue);

  const stageCounts = {
    todo: enriched.filter((e) => e.stage === 'todo').length,
    in_progress: enriched.filter((e) => e.stage === 'in_progress').length,
    review: enriched.filter((e) => e.stage === 'review').length,
    done: enriched.filter((e) => e.stage === 'done').length,
    excluded: enriched.filter((e) => e.stage === 'excluded').length,
  };
  const openItems = enriched.filter(
    (e) => e.stage !== 'done' && e.stage !== 'excluded',
  );
  const criticalOpen = openItems.filter((e) => e.priority === 'Kritik');

  const mdLines = [
    `# ${input.projectName} — Şantiye Kanban & Teyit Özeti (${dateStamp})`,
    '',
    `- **Tarih:** ${dateStamp}`,
    `- **Proje Kodu:** ${input.projectCode}`,
    `- **Toplam Konu:** ${enriched.length}`,
    `- **Açık Konular:** ${openItems.length} (Kritik: ${criticalOpen.length})`,
    `- **Aşama Dağılımı:** Bekleyen / Yapılacak: ${stageCounts.todo} · Sahada Devam: ${stageCounts.in_progress} · Teyit / Onayda: ${stageCounts.review} · Kapatıldı: ${stageCounts.done} · Hariç: ${stageCounts.excluded}`,
    '',
    `## Öncelikli Kritik Açık Konular (${criticalOpen.length})`,
    ...(criticalOpen.length > 0
      ? criticalOpen.map(
          (entry, idx) =>
            `${idx + 1}. **[${entry.item.code}]** ${entry.item.subject} — _${entry.disciplineKey} · ${entry.floor} · ${kanbanStageLabel(entry.stage)} · Sorumlu: ${entry.item.owner || '-'} · Termin: ${entry.item.dueDate || '-'}_`,
        )
      : ['- Açık kritik konu bulunmuyor.']),
    '',
    `## Tüm Açık & Kapatılan Konular Özeti (${enriched.length})`,
    '| Kod | Disiplin | Kat | Öncelik | Aşama | Konu | Sorumlu | Termin | Son Not |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...enriched.map((entry) => {
      const lastNote = (entry.notes[entry.notes.length - 1] ?? '')
        .replace(/\|/g, '/')
        .replace(/\s+/g, ' ')
        .trim();
      const subj = entry.item.subject
        .replace(/\|/g, '/')
        .replace(/\s+/g, ' ')
        .trim();
      return `| ${entry.item.code} | ${entry.disciplineKey} | ${entry.floor} | ${entry.priority} | ${kanbanStageLabel(entry.stage)} | ${subj} | ${entry.item.owner || '-'} | ${entry.item.dueDate ?? '-'} | ${lastNote || '-'} |`;
    }),
  ];

  const summarySheet: MiniXlsxSheet = {
    name: 'Ozet',
    headers: ['Gösterge', 'Değer'],
    colWidths: [30, 40],
    rows: [
      ['Proje', input.projectName],
      ['Proje Kodu', input.projectCode],
      ['Rapor Tarihi', dateStamp],
      ['Toplam Konu', enriched.length],
      ['Açık Konu', openItems.length],
      ['Kritik Açık Konu', criticalOpen.length],
      ['Bekleyen / Yapılacak', stageCounts.todo],
      ['Sahada Devam', stageCounts.in_progress],
      ['Teyit / Onayda', stageCounts.review],
      ['Kapatıldı', stageCounts.done],
      ['Hariç', stageCounts.excluded],
    ],
  };

  const criticalSheet: MiniXlsxSheet = {
    name: 'Acik_Kritik_Konular',
    headers: [
      'Kod',
      'Disiplin',
      'Kat',
      'Aşama',
      'Konu',
      'Sorumlu',
      'Termin',
      'Son Saha Notu',
    ],
    colWidths: [12, 22, 16, 16, 52, 22, 12, 46],
    rows: criticalOpen.map((entry) => [
      entry.item.code,
      entry.disciplineKey,
      entry.floor,
      kanbanStageLabel(entry.stage),
      entry.item.subject,
      entry.item.owner,
      entry.item.dueDate ?? '',
      entry.notes[entry.notes.length - 1] ?? '',
    ]),
  };

  const allSheet: MiniXlsxSheet = {
    name: 'Tum_Kanban_Konulari',
    headers: [
      'Kod',
      'Disiplin',
      'Kat',
      'Öncelik',
      'Aşama',
      'Durum',
      'Konu',
      'Sorumlu',
      'Termin',
      'Son Not',
      'Kapanış Belgesi',
    ],
    colWidths: [12, 22, 16, 10, 16, 14, 48, 22, 12, 44, 24],
    rows: enriched.map((entry) => [
      entry.item.code,
      entry.disciplineKey,
      entry.floor,
      entry.priority,
      kanbanStageLabel(entry.stage),
      entry.item.status,
      entry.item.subject,
      entry.item.owner,
      entry.item.dueDate ?? '',
      entry.notes[entry.notes.length - 1] ?? '',
      entry.item.closingDocument,
    ]),
  };

  return {
    dateStamp,
    monthFolder,
    mdFileName: `${dateStamp}_Saha_Kanban_Ozeti.md`,
    markdown: mdLines.join('\n'),
    xlsxFileName: `${dateStamp}_Saha_Kanban_Raporu.xlsx`,
    xlsxSheets: [summarySheet, criticalSheet, allSheet],
  };
}

export function buildDocumentsRegisterBundle(input: {
  projectCode: string;
  projectName: string;
  documents: DisplayDocument[];
  dateStamp?: string;
}): {
  dateStamp: string;
  monthFolder: string;
  mdFileName: string;
  markdown: string;
  xlsxFileName: string;
  xlsxSheets: MiniXlsxSheet[];
} {
  const dateStamp = formatArchiveDateStamp(input.dateStamp);
  const monthFolder = buildArchiveMonthFolder(dateStamp);

  const byStatus = new Map<string, number>();
  for (const doc of input.documents) {
    const status = doc.status || 'Belirtilmedi';
    byStatus.set(status, (byStatus.get(status) ?? 0) + 1);
  }

  const mdLines = [
    `# ${input.projectName} — Belge & Revizyon Kütüğü (${dateStamp})`,
    '',
    `- **Tarih:** ${dateStamp}`,
    `- **Proje Kodu:** ${input.projectCode}`,
    `- **Toplam Belge / Pafta:** ${input.documents.length}`,
    `- **Durum Dağılımı:** ${Array.from(byStatus.entries())
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ')}`,
    '',
    '| Belge Kodu | Belge Adı | Disiplin | Revizyon | Tarih | Durum | Dosya Adı | İlişkili Görev |',
    '| --- | --- | --- | --- | --- | --- | --- | ---: |',
    ...input.documents.map((doc) => {
      const cleanName = doc.name
        .replace(/\|/g, '/')
        .replace(/\s+/g, ' ')
        .trim();
      const cleanFile = (doc.fileName || '-')
        .replace(/\|/g, '/')
        .replace(/\s+/g, ' ')
        .trim();
      return `| ${doc.code} | ${cleanName} | ${doc.discipline || '-'} | ${doc.revision || '-'} | ${doc.date || '-'} | ${doc.status || '-'} | ${cleanFile} | ${doc.relatedTasks?.length ?? 0} |`;
    }),
  ];

  const summarySheet: MiniXlsxSheet = {
    name: 'Ozet',
    headers: ['Gösterge', 'Değer'],
    colWidths: [28, 42],
    rows: [
      ['Proje', input.projectName],
      ['Proje Kodu', input.projectCode],
      ['Kütük Tarihi', dateStamp],
      ['Toplam Belge Sayısı', input.documents.length],
      ...Array.from(byStatus.entries()).map(([status, count]) => [
        `Durum: ${status}`,
        count,
      ]),
    ],
  };

  const docsSheet: MiniXlsxSheet = {
    name: 'Belgeler_ve_Revizyonlar',
    headers: [
      'Belge Kodu',
      'Belge Adı',
      'Tür',
      'Disiplin',
      'Revizyon',
      'Belge Tarihi',
      'Durum',
      'Dosya Adı',
      'İlişkili Görevler',
      'Not',
    ],
    colWidths: [14, 38, 16, 18, 12, 14, 16, 36, 26, 48],
    rows: input.documents.map((doc) => [
      doc.code,
      doc.name,
      doc.type,
      doc.discipline ?? '',
      doc.revision,
      doc.date,
      doc.status,
      doc.fileName ?? '',
      (doc.relatedTasks ?? []).join(', '),
      doc.note ?? '',
    ]),
  };

  return {
    dateStamp,
    monthFolder,
    mdFileName: `${dateStamp}_Belge_ve_Revizyon_Listesi.md`,
    markdown: mdLines.join('\n'),
    xlsxFileName: `${dateStamp}_Belge_ve_Revizyon_Listesi.xlsx`,
    xlsxSheets: [summarySheet, docsSheet],
  };
}

export function buildExecutiveArchiveBundle(input: {
  projectCode: string;
  projectName: string;
  targetDate: string | null;
  schedule: ScheduleResult;
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
  dateStamp?: string;
}): {
  dateStamp: string;
  monthFolder: string;
  mdFileName: string;
  markdown: string;
  xlsxFileName: string;
  xlsxSheets: MiniXlsxSheet[];
} {
  const dateStamp = formatArchiveDateStamp(input.dateStamp);
  const monthFolder = buildArchiveMonthFolder(dateStamp);
  const safeCode = sanitizeDriveSegment(
    input.projectCode,
    DEFAULT_PROJECT_CODE,
    28,
  );

  const summaryText = buildWhatsAppExecutiveSummary({
    projectName: input.projectName,
    targetDate: input.targetDate,
    schedule: input.schedule,
    tasks: input.tasks,
    rooms: input.rooms,
    confirmations: input.confirmations,
    procurement: input.procurement,
  });

  const xlsxSheets = buildExecutiveWorkbookSheets({
    projectCode: input.projectCode,
    projectName: input.projectName,
    targetDate: input.targetDate,
    schedule: input.schedule,
    rooms: input.rooms,
    confirmations: input.confirmations,
    procurement: input.procurement,
  });

  const markdown = [
    `# ${input.projectName} — Yönetici Raporu (${dateStamp})`,
    '',
    summaryText,
    '',
    '---',
    `_Ekli \`.xlsx\` dosyasında Özet, ${input.rooms.length} Mahal 4 Disiplin Onay Matrisi, Saha Kanbanı ve Uzun Terminli Tedarik sayfaları yer alır._`,
  ].join('\n');

  return {
    dateStamp,
    monthFolder,
    mdFileName: `${dateStamp}_${safeCode}_Yonetici_Ozeti.md`,
    markdown,
    xlsxFileName: `${dateStamp}_${safeCode}_Yonetici_Raporu.xlsx`,
    xlsxSheets,
  };
}
