import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import {
  APP_SUBTITLE,
  DEFAULT_PROJECT_LOCATION,
  DEFAULT_PROJECT_NAME,
  resolvePublicAssetUrl,
} from '../lib/app-config.ts';
import {
  buildAssigneeOptions,
  findMatchingAssigneeValue,
} from '../lib/assignees.ts';
import {
  applyWhiteLabelToHtml,
  applyWhiteLabelToManifestJson,
  resolveWhiteLabelMetadata,
} from '../lib/white-label-meta.ts';
import {
  DEFAULT_CHAT_NOTIFICATION_PREFS,
  urlBase64ToUint8Array,
} from '../lib/chat-notifications.ts';

import {
  buildBoqWorkbookSheets,
  computeBoqProgress,
  formatBoqWhatsAppSummary,
} from '../lib/boq-progress.ts';
import {
  buildDailyDigest,
  buildDailyWebhookPayload,
  normalizeWebhookConfig,
} from '../lib/daily-digest.ts';
import {
  DOCUMENT_CATALOG_SCHEMA_VERSION,
  buildDocumentsRegisterCsv,
  buildRevisionBumpPatch,
  nextDocumentCode,
  parseDocumentsCatalogJson,
  serializeDocumentsCatalogJson,
  suggestNextRevision,
} from '../lib/documents-ops.ts';
import {
  buildDocumentsRegisterBundle,
  buildExecutiveArchiveBundle,
  buildKanbanArchiveBundle,
  buildManpowerReportMarkdown,
  buildSiteReportMarkdown,
} from '../lib/drive-archive.ts';
import {
  buildArchiveMonthFolder,
  buildRoomDriveFloorFolder,
  buildRoomDriveFolderName,
  collectRoomPhotoStats,
  formatArchiveDateStamp,
  sanitizeDriveSegment,
} from '../lib/drive-folders.ts';
import {
  PREDEFINED_EDITOR_ROLES,
  canMutateEditorEntry,
  inferRoleKeyFromTitle,
  isValidEditorEmail,
  normalizeEditorEmail,
  resolveEditorRole,
} from '../lib/editor-access.ts';
import {
  ISSUE_DISCIPLINES,
  SAMPLE_FIELD_ISSUES_CATALOG,
  appendIssueNote,
  buildDriveImagePreviewUrls,
  extractDriveFileIdFromUrl,
  extractIssueDrivePhotos,
  getLatestIssueNoteSnippet,
  nextIssueCode,
  parseIssueMeta,
  parseIssueNoteEntries,
  serializeIssueSource,
  transitionIssueStage,
} from '../lib/field-issues.ts';
import { buildDocuments, getReportSummary } from '../lib/format.ts';
import { buildXlsxBytes } from '../lib/mini-xlsx.ts';
import {
  buildMyFieldDeskSummary,
  resolveApprovalRoleForProfile,
} from '../lib/my-field-desk.ts';
import {
  BUILT_IN_PERMISSION_PROFILES,
  canReadModule,
  canWriteModule,
  defaultModulesForAccessLevel,
  firstReadableView,
  hasAnyWritePermission,
  normalizeAccessLevel,
  normalizeModulePermissions,
  normalizePermissionProfiles,
  slugifyProfileId,
  summarizeModulePermissions,
  toDbAccessLevel,
} from '../lib/permissions.ts';
import { CONFIRMATION_STATUSES, parsePlanFile } from '../lib/plan-import.ts';
import {
  AI_PROVIDER_META as AI_PROVIDER_CATALOG,
  AI_PROVIDER_ORDER,
  buildAiProviderRequest,
  extractAiProviderText,
} from '../lib/ai-providers.ts';
import {
  buildLocalAiChatAnswer,
  buildChatTriagePrompt,
  extractAiMentionQuestion,
  filterMessagesForTriage,
  isLiveAiConfigured,
  normalizeAiChatConfig,
} from '../lib/ai-chat-engine.ts';
import {
  buildAuthRedirectUrl,
  isValidAuthEmail,
  normalizeAuthEmail,
  parseDeepLinkFromSearch,
} from '../lib/supabase-live.ts';
import {
  applyChatMessageEdit,
  applyChatMessageSoftDelete,
  buildBroadcastMirrorMessage,
  buildDefaultChatChannels,
  CHAT_DELETE_WINDOW_MS,
  CHAT_EDIT_WINDOW_MS,
  formatChatCountdown,
  getChatMessageActionPolicy,
  canActorReadChatChannel,
  canActorWriteChatChannel,
  createDemoChatState,
  extractChatEntityRefs,
  parseManpowerFromChatText,
} from '../lib/site-chat.ts';
import {
  DEFAULT_PROCUREMENT_PACKAGES,
  loadProcurementPackages,
  procurementProgressPercent,
} from '../lib/procurement.ts';
import {
  applyOrthoSnap,
  buildMeasurementSummaryText,
  computeCalibrationFromTwoPoints,
  computePolygonMetrics,
  computePolylineMetrics,
  computeSegmentLengthMeters,
  detectIsoPaperLabel,
  extractScaleDenominatorFromText,
  findNearestVectorVertex,
  formatMeasureArea,
  formatMeasureLength,
  resolveDrawingScale,
} from '../lib/drawing-measure.ts';
import {
  computeVisibleSheetBounds,
  isVisibleBoundsCoveredByTile,
  renderPdfViewportTile,
} from '../lib/pdf-vector-renderer.ts';
import {
  DRAWING_CATALOG_SCHEMA_VERSION,
  DRAWING_FLOORS,
  REVIT_MAIN_CATEGORIES,
  clampHotspotPercent,
  compareDrawingSheetCodes,
  extractMetadataAndHotspotsFromPdfTextItems,
  findNearestRoomHotspot,
  inferRevitSheetGrouping,
  isDemoDrawingSheet,
  isLegacyDriveSeedSheet,
  isLocalPublicDrawingPath,
  mergeProjectDrawings,
  parseDrawingCatalogManifest,
  resolveDrawingAssetUrl,
  serializeDrawingCatalogManifest,
  stripDemoDrawingSheets,
} from '../lib/project-drawings.ts';
import {
  DEMO_PROJECT_PROFILE,
  PROJECT_PROFILE_SCHEMA_VERSION,
  createEmptyProjectProfile,
  isSafeCoverImageUrl,
  loadLocalProjectProfile,
  mergeProjectProfile,
  normalizeProjectProfile,
  parseProjectProfileJson,
  resolveHeroCopy,
  serializeProjectProfileJson,
} from '../lib/project-profile.ts';
import { buildQrMatrix, buildQrSvgDataUri } from '../lib/qr-svg.ts';
import {
  buildBulkKanbanSyncFromRooms,
  buildConfirmationPatchFromPunchUpdate,
  buildKanbanConfirmationFromPunch,
  buildPunchFromKanbanConfirmation,
  buildPunchPatchFromConfirmationUpdate,
  findLinkedConfirmationForPunch,
  findLinkedPunchForConfirmation,
  findUnsyncedOpenRoomPunches,
  formatPunchLinkTag,
  parsePunchLinkFromConfirmation,
} from '../lib/punch-kanban-sync.ts';
import {
  canActorSignDiscipline,
  getActorAssignedRole,
} from '../lib/role-access.ts';
import {
  APPROVAL_ROLES,
  ROOM_CATALOG_SCHEMA_VERSION,
  analyzeRoomApprovals,
  analyzeStageApprovals,
  buildRoomCatalogFromSeeds,
  buildRoomDeepLinkUrl,
  canActorFastTrackHandover,
  canApproveHandover,
  computeRoomProgress,
  createDefaultRoomHandover,
  defaultRoomSpecs,
  nextRoomCode,
  normalizeRoomChecklistWithTemplate,
  parseRoomCatalogManifest,
  parseRoomSpecs,
  resolveRoomByCode,
  serializeRoomCatalogManifest,
  sortRoomsByFloorAndCode,
} from '../lib/room-handover.ts';
import {
  addBusinessDays,
  buildScheduleForecast,
  businessDayDifference,
  businessDaysInclusive,
  filterScheduleByTasks,
} from '../lib/schedule.ts';
import {
  mergeDocumentDriveLinks,
  mergeManpowerLogs,
  mergeProcurementPackages,
  mergeProjectDrawings as mergeProjectDrawingsFromStateMerge,
  mergeRoomHandoverConflict,
} from '../lib/state-merge.ts';
import {
  DEFAULT_MANPOWER_LOG,
  loadManpowerLog,
  totalHeadcount,
} from '../lib/site-ops.ts';
import { DEFAULT_DRAWING_SHEETS } from '../lib/sample-drawings-catalog.ts';
import { SAMPLE_ROOM_SEEDS } from '../lib/sample-rooms-catalog.ts';
import {
  buildAutoWeeklyReport,
  generateUniqueWeeklyReportCode,
} from '../lib/weekly-report.ts';
import {
  AI_MASTER_SCHEMA_VERSION,
  buildAiMasterPrompt,
  buildAiMasterTemplate,
  extractJsonFromAiText,
  planAiMasterMerge,
} from '../lib/ai-master-sync.ts';

const root = path.resolve(import.meta.dirname, '..');
const hasErrors = (result) =>
  result.issues.some((issue) => issue.severity === 'error');

// 1. Real template files (JSON & CSV)
const jsonText = await fs.readFile(
  path.join(root, 'templates', 'IS_PLANI_SABLONU_V1.json'),
  'utf8',
);
const jsonResult = await parsePlanFile(
  new File([jsonText], 'IS_PLANI_SABLONU_V1.json', {
    type: 'application/json',
  }),
);
assert.equal(hasErrors(jsonResult), false);
assert.ok(jsonResult.data);
assert.equal(jsonResult.data.project.code, 'DEMO-KARMA-001');
assert.equal(jsonResult.data.tasks.length, 3);
assert.equal(jsonResult.data.documents.length, 1);
assert.equal(jsonResult.data.confirmations.length, 1);
assert.equal(jsonResult.data.reports.length, 1);

const csvText = await fs.readFile(
  path.join(root, 'templates', 'IS_PLANI_SABLONU_V1.csv'),
  'utf8',
);
const csvResult = await parsePlanFile(
  new File([csvText], 'IS_PLANI_SABLONU_V1.csv', { type: 'text/csv' }),
);
assert.equal(hasErrors(csvResult), false);
assert.ok(csvResult.data);
assert.equal(csvResult.data.project.code, 'DEMO-CSV-001');
assert.equal(csvResult.data.tasks.length, 2);

// Optional XLSX smoke check if read-excel-file/browser supports Node ArrayBuffer
try {
  const xlsxBytes = await fs.readFile(
    path.join(root, 'public', 'IS_PLANI_SABLONU_V1.xlsx'),
  );
  const xlsxResult = await parsePlanFile(
    new File([xlsxBytes], 'IS_PLANI_SABLONU_V1.xlsx'),
  );
  assert.equal(hasErrors(xlsxResult), false);
  assert.ok(xlsxResult.data);
  assert.ok(xlsxResult.data.tasks.length > 0);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.log(`Skipping Node XLSX check (${message})`);
}

// 2. Turkish DD.MM.YYYY date normalization & validation rules in parsePlanFile
const turkishJson = JSON.stringify({
  PROJE: [
    {
      ProjeKodu: 'TR-001',
      ProjeAdi: 'Türkçe Tarih Testi',
      BaslangicTarihi: '03.08.2026',
      HedefTarihi: '15.09.2026',
    },
  ],
  PLAN: [
    {
      Faz: 'Faz 1',
      FazSira: 1,
      GorevKodu: 'T-01',
      IsKalemi: 'Hazırlık',
      Baslangic: '03.08.2026',
      Bitis: '07.08.2026',
      GercekBaslangic: '04.08.2026',
      Durum: 'Devam Ediyor',
      Ilerleme: 50,
      GecikmeGun: 1,
    },
  ],
  BELGELER: [
    {
      BelgeKodu: 'B-01',
      BelgeAdi: 'Plan Paftası',
      BelgeTarihi: '01.08.2026',
    },
  ],
  TEYITLER: [
    {
      TeyitKodu: 'TYT-01',
      Konu: 'Bağlantı onayı',
      SonTarih: '10.08.2026',
      Durum: 'Açık',
    },
  ],
});
const turkishResult = await parsePlanFile(new File([turkishJson], 'tr.json'));
assert.equal(hasErrors(turkishResult), false);
assert.equal(turkishResult.data?.project.startDate, '2026-08-03');
assert.equal(turkishResult.data?.project.targetDate, '2026-09-15');
assert.equal(turkishResult.data?.tasks[0]?.startDate, '2026-08-03');
assert.equal(turkishResult.data?.tasks[0]?.actualStartDate, '2026-08-04');
assert.equal(turkishResult.data?.documents[0]?.date, '2026-08-01');
assert.equal(turkishResult.data?.confirmations[0]?.dueDate, '2026-08-10');

const makeJsonFile = (payload, name = 'test.json') =>
  new File([JSON.stringify(payload)], name, { type: 'application/json' });

const invalidCases = [
  // Invalid calendar dates (31.02.2026, 2026-99-01)
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        Baslangic: '31.02.2026',
        Bitis: '05.03.2026',
        Durum: 'Planlandı',
      },
    ],
  }),
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        Baslangic: '2026-99-01',
        Durum: 'Planlandı',
      },
    ],
  }),
  // Reversed dates
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        Baslangic: '2026-08-10',
        Bitis: '2026-08-05',
        Durum: 'Planlandı',
      },
    ],
  }),
  // Duplicate GorevKodu
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      { Faz: 'F', GorevKodu: 'G1', IsKalemi: 'A', Durum: 'Planlandı' },
      { Faz: 'F', GorevKodu: 'G1', IsKalemi: 'B', Durum: 'Planlandı' },
    ],
  }),
  // Missing dependency target
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        Bagimliliklar: 'MISSING-1',
        Durum: 'Planlandı',
      },
    ],
  }),
  // Invalid Durum
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [{ Faz: 'F', GorevKodu: 'G1', IsKalemi: 'A', Durum: 'Bilinmeyen' }],
  }),
  // Out-of-range Ilerleme
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        Ilerleme: 101,
        Durum: 'Planlandı',
      },
    ],
  }),
  // Out-of-range GecikmeGun
  makeJsonFile({
    PROJE: [{ ProjeKodu: 'P1', ProjeAdi: 'P' }],
    PLAN: [
      {
        Faz: 'F',
        GorevKodu: 'G1',
        IsKalemi: 'A',
        GecikmeGun: 400,
        Durum: 'Planlandı',
      },
    ],
  }),
  // Over 5 MB file limit
  new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.json'),
];

for (const badFile of invalidCases) {
  const result = await parsePlanFile(badFile);
  assert.equal(hasErrors(result), true, `Expected errors for ${badFile.name}`);
  assert.equal(result.data, null);
}

// 3. Business day math
// 2026-08-07 is Friday; +1 business day skips weekend -> Monday 2026-08-10
assert.equal(addBusinessDays('2026-08-07', 1), '2026-08-10');
// 2026-08-10 is Monday; -1 business day -> Friday 2026-08-07
assert.equal(addBusinessDays('2026-08-10', -1), '2026-08-07');
assert.equal(businessDaysInclusive('2026-08-03', '2026-08-09'), 5);
assert.equal(businessDayDifference('2026-08-07', '2026-08-11'), 2);
assert.equal(businessDayDifference('2026-08-11', '2026-08-07'), -2);

// 4. Schedule forecast, dependency propagation, cycles, and filtering
const baseTask = (overrides) => ({
  phase: 'Faz 1',
  phaseOrder: 1,
  code: 'T-1',
  name: 'Görev',
  description: '',
  owner: '',
  contractor: '',
  startDate: '2026-08-03',
  endDate: '2026-08-07',
  actualStartDate: null,
  actualEndDate: null,
  progress: 0,
  status: 'Planlandı',
  priority: 'Normal',
  delayDays: 0,
  dependencies: [],
  sourceDocument: '',
  revision: '',
  note: '',
  ...overrides,
});

const schedule = buildScheduleForecast(
  [
    // Predecessor delayed by 2 business days: Fri Aug 7 -> Tue Aug 11
    baseTask({
      code: 'T1',
      startDate: '2026-08-03',
      endDate: '2026-08-07',
      delayDays: 2,
      status: 'Devam Ediyor',
      progress: 40,
    }),
    // Unstarted Finish-to-Start successor planned Mon Aug 10 .. Fri Aug 14 (5 business days)
    // Should shift to start Wed Aug 12 (next business day after Aug 11) and finish Tue Aug 18 (+2 variance)
    baseTask({
      code: 'T2',
      startDate: '2026-08-10',
      endDate: '2026-08-14',
      dependencies: ['T1'],
    }),
    // Already started task (actualStartDate set) should NOT be shifted by predecessor
    baseTask({
      code: 'T3',
      startDate: '2026-08-10',
      endDate: '2026-08-14',
      actualStartDate: '2026-08-10',
      dependencies: ['T1'],
      status: 'Devam Ediyor',
      progress: 20,
    }),
    // Overlapping task (plannedStart <= pred.plannedEnd) should NOT be shifted as FS
    baseTask({
      code: 'T4',
      startDate: '2026-08-05',
      endDate: '2026-08-14',
      dependencies: ['T1'],
    }),
    // Completed task past plannedEnd is never marked late
    baseTask({
      code: 'T5',
      startDate: '2026-07-01',
      endDate: '2026-07-03',
      actualStartDate: '2026-07-01',
      actualEndDate: '2026-07-03',
      progress: 100,
      status: 'Tamamlandı',
    }),
  ],
  { today: '2026-08-04' },
);

const byCode = new Map(schedule.tasks.map((item) => [item.task.code, item]));
assert.equal(byCode.get('T1')?.forecastEnd, '2026-08-11');
assert.equal(byCode.get('T1')?.varianceDays, 2);
assert.equal(byCode.get('T1')?.isLate, true);

assert.equal(byCode.get('T2')?.forecastStart, '2026-08-12');
assert.equal(byCode.get('T2')?.forecastEnd, '2026-08-18');
assert.equal(byCode.get('T2')?.varianceDays, 2);
assert.equal(byCode.get('T2')?.isLate, true);

assert.equal(byCode.get('T3')?.forecastStart, '2026-08-10');
assert.equal(byCode.get('T3')?.forecastEnd, '2026-08-14');
assert.equal(byCode.get('T4')?.forecastStart, '2026-08-05');
assert.equal(byCode.get('T4')?.forecastEnd, '2026-08-14');
assert.equal(byCode.get('T5')?.isLate, false);

// Late task projection from today
const overrunSchedule = buildScheduleForecast(
  [
    baseTask({
      code: 'LATE-1',
      startDate: '2026-08-03',
      endDate: '2026-08-07',
      progress: 0,
      status: 'Devam Ediyor',
    }),
  ],
  { today: '2026-08-12' },
);
assert.equal(overrunSchedule.tasks[0]?.isLate, true);
assert.equal(overrunSchedule.tasks[0]?.forecastEnd, '2026-08-18');

// Cyclic dependency guard (A -> B -> A) must terminate cleanly
const cyclicSchedule = buildScheduleForecast(
  [
    baseTask({
      code: 'CYC-A',
      startDate: '2026-08-03',
      endDate: '2026-08-07',
      dependencies: ['CYC-B'],
    }),
    baseTask({
      code: 'CYC-B',
      startDate: '2026-08-10',
      endDate: '2026-08-14',
      dependencies: ['CYC-A'],
    }),
  ],
  { today: '2026-08-03' },
);
assert.equal(cyclicSchedule.tasks.length, 2);

// filterScheduleByTasks keeps dependency-propagated forecast dates when predecessor is filtered out
const filtered = filterScheduleByTasks(schedule, new Set(['T2']));
assert.equal(filtered.tasks.length, 1);
assert.equal(filtered.tasks[0]?.task.code, 'T2');
assert.equal(filtered.tasks[0]?.forecastStart, '2026-08-12');
assert.equal(filtered.tasks[0]?.forecastEnd, '2026-08-18');
assert.equal(filtered.forecastFinish, '2026-08-18');

// 5. getReportSummary selects latest report regardless of input order
const rOlder = {
  code: 'RAP-01',
  periodStart: '2026-08-01',
  periodEnd: '2026-08-07',
  reportDate: null,
  recordType: 'Haftalık',
  generalNote: '',
  progressNote: '',
  teamNote: '',
  safetyQualityNote: '',
  sourceDocument: '',
};
const rNewer = {
  ...rOlder,
  code: 'RAP-02',
  periodStart: '2026-08-08',
  periodEnd: '2026-08-14',
};
assert.equal(getReportSummary([rOlder, rNewer])?.code, 'RAP-02');
assert.equal(getReportSummary([rNewer, rOlder])?.code, 'RAP-02');
assert.equal(getReportSummary([]), null);

// 6. 5-Phase Room QA/QC & Hold-Point tests
const freshRoom = createDefaultRoomHandover({
  code: 'M-201',
  name: 'Börek Üretim Holü',
  floor: '2. Normal Kat / +9.00',
  areaSqm: 210,
  regime: 'Islak Üretim',
});
assert.equal(freshRoom.checklist.length, 20);
assert.equal(freshRoom.handovers.length, 4);
assert.equal(computeRoomProgress(freshRoom).status, 'Planlandı');

// Phase 1->2 transition blocked until Phase 1 items are all complete and punch-free
const stage12 = freshRoom.handovers[0];
assert.ok(stage12);
assert.equal(canApproveHandover(freshRoom, stage12).allowed, false);

// Mark all Phase 1 items Uygun -> Phase 1->2 becomes allowed
freshRoom.checklist = freshRoom.checklist.map((item) =>
  item.phase === 1 ? { ...item, status: 'Uygun' } : item,
);
assert.equal(canApproveHandover(freshRoom, stage12).allowed, true);
assert.equal(computeRoomProgress(freshRoom).status, 'Devam Ediyor');

// Adding an open Phase 1 punch item re-locks Phase 1->2 and marks room Eksikli
freshRoom.punchList = [
  {
    id: 'p-1',
    phase: 1,
    description: 'Gider kotu ayarı',
    owner: 'Mekanik',
    dueDate: '2026-09-01',
    status: 'Açık',
    closingNote: '',
    createdAt: '2026-08-29',
  },
];
assert.equal(canApproveHandover(freshRoom, stage12).allowed, false);
assert.equal(computeRoomProgress(freshRoom).status, 'Eksikli');

// Closing punch item and completing all 5 phases unlocks Final Handover (4-5)
freshRoom.punchList[0].status = 'Kapatıldı';
freshRoom.checklist = freshRoom.checklist.map((item) => ({
  ...item,
  status: item.code === '4.2' ? 'Uygulanmaz' : 'Uygun',
}));
const finalStage = freshRoom.handovers[3];
assert.ok(finalStage);
assert.equal(canApproveHandover(freshRoom, finalStage).allowed, true);
freshRoom.handovers[3].decision = 'Kesin Teslim';
const finalProgress = computeRoomProgress(freshRoom);
assert.equal(finalProgress.percent, 100);
assert.equal(finalProgress.applicable, 19);
assert.equal(finalProgress.status, 'Teslim Edildi');

// 7. Sample 8-room catalog integrity & finish matrix
const TEST_TARGET_FINISH_DATE = '2026-12-15';
const sampleCatalog = buildRoomCatalogFromSeeds(SAMPLE_ROOM_SEEDS);
assert.equal(SAMPLE_ROOM_SEEDS.length, 8);
assert.equal(sampleCatalog.length, 8);
assert.equal(new Set(sampleCatalog.map((room) => room.code)).size, 8);
assert.equal(nextRoomCode([freshRoom]), 'M-202');

// Zero PU concrete floor finishes anywhere in the sample catalog
for (const seed of SAMPLE_ROOM_SEEDS) {
  assert.equal(
    /\bPU\b|poliüretan beton/i.test(seed.floorFinish),
    false,
    `Unexpected PU floor finish on ${seed.code}: ${seed.floorFinish}`,
  );
}

// Verify specific floor finishes by profile/room
const anaDepo = sampleCatalog.find((room) => room.code === 'PRJ/001/001');
assert.ok(anaDepo?.specs);
assert.equal(anaDepo.specs.profile, 'basement-storage');
assert.match(anaDepo.specs.floorFinish, /Sertleştiricili/i);

const coldStorage = sampleCatalog.find((room) => room.code === 'PRJ/103/001');
assert.ok(coldStorage?.specs);
assert.equal(coldStorage.specs.profile, 'cold-room');
assert.match(coldStorage.specs.floorFinish, /Seramik/i);
assert.match(coldStorage.specs.floorFinish, /XPS/i);

const managementOffice = sampleCatalog.find(
  (room) => room.code === 'PRJ/301/001',
);
assert.ok(managementOffice?.specs);
assert.equal(managementOffice.specs.profile, 'roof-office');
assert.match(
  managementOffice.specs.floorFinish,
  /Yükseltilmiş Döşeme \+ Karo Halı/i,
);

const cookingLine = sampleCatalog.find((room) => room.code === 'PRJ/102/001');
assert.ok(cookingLine?.specs);
assert.equal(cookingLine.specs.profile, 'cooking-bakery');
assert.match(cookingLine.specs.mepSummary, /UL300|DKP|davlumbaz/i);

// Bodrum non-cold rooms exclude liquid waterproofing
for (const room of sampleCatalog) {
  if (
    room.specs?.floorKey === '-01 FFL' &&
    room.specs.profile !== 'cold-room'
  ) {
    assert.equal(
      /Sürme Su Yalıtımı/i.test(room.specs.floorFinish),
      false,
      `Bodrum room ${room.code} still mentions Sürme Su Yalıtımı`,
    );
    const waterproofingItem = room.checklist.find((item) =>
      /su yalıtımı/i.test(item.title),
    );
    if (waterproofingItem) {
      assert.equal(waterproofingItem.status, 'Uygulanmaz');
    }
  }
}

// 8. Unified Field Issues & Kanban Model (6 sample items: 2 ACL + 4 SH)
assert.equal(SAMPLE_FIELD_ISSUES_CATALOG.length, 6);
assert.equal(
  new Set(SAMPLE_FIELD_ISSUES_CATALOG.map((item) => item.code)).size,
  6,
);
for (const issue of SAMPLE_FIELD_ISSUES_CATALOG) {
  assert.ok(
    CONFIRMATION_STATUSES.includes(issue.status),
    `Invalid confirmation status on ${issue.code}: ${issue.status}`,
  );
  const meta = parseIssueMeta(issue);
  assert.ok(
    ISSUE_DISCIPLINES.includes(meta.disciplineKey),
    `Unexpected discipline on ${issue.code}: ${meta.disciplineKey}`,
  );
  assert.equal(
    meta.disciplineKey,
    issue.discipline,
    `Discipline mismatch on ${issue.code}: expected ${issue.discipline}, got ${meta.disciplineKey}`,
  );
}
assert.equal(
  parseIssueMeta(
    SAMPLE_FIELD_ISSUES_CATALOG.find((item) => item.code === 'ACL-001'),
  ).disciplineKey,
  'İnce İşler',
);
assert.equal(
  parseIssueMeta(
    SAMPLE_FIELD_ISSUES_CATALOG.find((item) => item.code === 'SH-003'),
  ).disciplineKey,
  'Kaba İnşaat',
);

// Stage round-trip: todo -> in_progress (keeps DB 'Açık') -> review -> done
let sampleIssue = SAMPLE_FIELD_ISSUES_CATALOG.find(
  (item) => item.code === 'ACL-002',
);
assert.ok(sampleIssue);
sampleIssue = transitionIssueStage(sampleIssue, 'in_progress');
assert.equal(sampleIssue.status, 'Açık');
assert.equal(parseIssueMeta(sampleIssue).stage, 'in_progress');
sampleIssue = transitionIssueStage(sampleIssue, 'review');
assert.equal(sampleIssue.status, 'Teyit Bekliyor');
sampleIssue = transitionIssueStage(sampleIssue, 'done');
assert.equal(sampleIssue.status, 'Kapatıldı');
const notedDecision = appendIssueNote(
  sampleIssue.decision,
  'Koridor açıldı',
  'saha-ekibi',
);
assert.match(
  notedDecision,
  /\[\d{2}\.\d{2}\.\d{4} · saha-ekibi\]: Koridor açıldı/,
);

// 8b. Kanban Drive photo extraction & grouped note parsing
assert.equal(
  extractDriveFileIdFromUrl(
    'https://drive.google.com/file/d/1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y/view?usp=drivesdk',
  ),
  '1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y',
);
assert.equal(
  extractDriveFileIdFromUrl(
    'https://drive.google.com/open?id=1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y',
  ),
  '1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y',
);
assert.equal(
  extractDriveFileIdFromUrl(
    'https://lh3.googleusercontent.com/d/1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y=w800',
  ),
  '1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y',
);
assert.equal(
  extractDriveFileIdFromUrl(
    'https://drive.google.com/file/d/1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y/view).',
  ),
  '1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y',
);
assert.equal(
  extractDriveFileIdFromUrl(
    'https://drive.google.com/drive/folders/1MGWbv7OvPva1m2xHcq2xMDJpCdNnSjTW',
  ),
  null,
);
assert.deepEqual(
  buildDriveImagePreviewUrls('1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y', 480),
  [
    'https://lh3.googleusercontent.com/d/1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y=w480',
    'https://drive.google.com/thumbnail?id=1Z6tjRjDBXcaJ61cItZNxnLoKD8FF3W1y&sz=w480',
  ],
);

const paftaDecision = [
  '[23.12.2026 · Enes]: [Pafta 101-03 · %68.4, %51.2] · Saha Notu · Mahal: TSF/335/202 · Gider kapağı eksik',
  'Drive Fotoğraflar:',
  '- https://drive.google.com/file/d/111111111111/view',
  '- https://drive.google.com/file/d/222222222222/view',
].join('\n');
const paftaEntries = parseIssueNoteEntries(paftaDecision);
assert.equal(paftaEntries.length, 1);
assert.equal(
  paftaEntries[0].displayText,
  '[23.12.2026 · Enes]: [Pafta 101-03 · %68.4, %51.2] · Saha Notu · Mahal: TSF/335/202 · Gider kapağı eksik',
);
assert.equal(paftaEntries[0].photos.length, 2);
assert.equal(paftaEntries[0].photos[0].fileId, '111111111111');
assert.equal(paftaEntries[0].photos[1].fileId, '222222222222');
assert.equal(
  getLatestIssueNoteSnippet(paftaDecision),
  '[Pafta 101-03 · %68.4, %51.2] · Saha Notu · Mahal: TSF/335/202 · Gider kapağı eksik',
);

const directUploadEntries = parseIssueNoteEntries(
  '[23.12.2026 · Enes]: Eğim doğrulandı · Fotoğraf (Drive): https://drive.google.com/file/d/333333333333/view',
);
assert.equal(directUploadEntries.length, 1);
assert.equal(
  directUploadEntries[0].displayText,
  '[23.12.2026 · Enes]: Eğim doğrulandı',
);
assert.equal(directUploadEntries[0].photos.length, 1);
assert.equal(directUploadEntries[0].photos[0].fileId, '333333333333');

const punchSyncEntries = parseIssueNoteEntries(
  '[23.12.2026 · Enes]: TSF/335/202 mahal eksik fotoğrafı: Kapak · https://drive.google.com/file/d/444444444444/view',
);
assert.equal(punchSyncEntries.length, 1);
assert.equal(
  punchSyncEntries[0].displayText,
  '[23.12.2026 · Enes]: TSF/335/202 mahal eksik fotoğrafı: Kapak',
);
assert.equal(punchSyncEntries[0].photos.length, 1);
assert.equal(punchSyncEntries[0].photos[0].fileId, '444444444444');

const folderOnlyEntries = parseIssueNoteEntries(
  '[23.12.2026 · Enes]: Arşiv klasörü https://drive.google.com/drive/folders/1MGWbv7OvPva1m2xHcq2xMDJpCdNnSjTW',
);
assert.equal(folderOnlyEntries.length, 1);
assert.equal(folderOnlyEntries[0].photos.length, 0);
assert.deepEqual(folderOnlyEntries[0].folderLinks, [
  'https://drive.google.com/drive/folders/1MGWbv7OvPva1m2xHcq2xMDJpCdNnSjTW',
]);

const dedupedIssuePhotos = extractIssueDrivePhotos({
  decision: paftaDecision,
  closingDocument:
    'Kanıt: https://drive.google.com/file/d/222222222222/view https://drive.google.com/file/d/555555555555/view',
});
assert.deepEqual(
  dedupedIssuePhotos.map((p) => p.fileId),
  ['111111111111', '222222222222', '555555555555'],
);

// 9. Generic Schedule Delay & Dependency Cascade Forecast
const scheduleDelayInput = [
  baseTask({
    phase: '01 · Kaba Yapı',
    code: 'TASK-A',
    name: 'Alt kat kaba imalatlar',
    startDate: '2026-09-01',
    endDate: '2026-09-07',
    status: 'Devam Ediyor',
    progress: 60,
    delayDays: 3,
  }),
  baseTask({
    phase: '02 · İnce İşler',
    code: 'TASK-B',
    name: 'Zemin şap ve seramik kaplama',
    startDate: '2026-09-08',
    endDate: '2026-09-15',
    dependencies: ['TASK-A'],
    status: 'Planlandı',
    progress: 0,
    delayDays: 0,
  }),
];

const delayedSchedule = buildScheduleForecast(scheduleDelayInput);
const delayedTaskB = delayedSchedule.tasks.find(
  (item) => item.task.code === 'TASK-B',
);
assert.ok(delayedTaskB);
assert.ok(
  delayedTaskB.forecastStart && delayedTaskB.forecastStart >= '2026-09-10',
  `Expected TASK-B forecastStart to shift after delayed TASK-A, got ${delayedTaskB.forecastStart}`,
);
assert.ok(
  delayedTaskB.forecastEnd &&
    delayedTaskB.forecastEnd >= delayedTaskB.forecastStart,
);

// 10. 4-Discipline Room Approvals, 3 Distinct Users Quorum, Conflicts & Photos
assert.equal(APPROVAL_ROLES.length, 4);
const multiRoom = createDefaultRoomHandover({
  code: 'M-APPROVAL-TEST',
  name: 'Örnek Islak Hacim Test',
  floor: 'Zemin Kat',
  areaSqm: 120,
  regime: 'Islak Üretim',
});
multiRoom.checklist = multiRoom.checklist.map((item) =>
  item.phase === 1 ? { ...item, status: 'Uygun' } : item,
);
const stageForTest = multiRoom.handovers[0];
assert.ok(stageForTest);

// Require 3 distinct logged-in users when requireQuorum is enabled
assert.equal(
  canApproveHandover(multiRoom, stageForTest, { requireQuorum: true }).allowed,
  false,
);

// Same logged-in user signing 2 roles counts as 1 distinct user & warns
stageForTest.disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Denetçi 1',
    approverEmail: 'denetci1@example.com',
    updatedAt: '2026-12-09T10:00:00Z',
    note: 'Saha kontrolü tamam',
    photos: [
      {
        id: 'ph-1',
        dataUrl: 'data:image/jpeg;base64,AAA',
        caption: 'Saha foto',
        addedBy: 'Denetçi 1',
        addedAt: '2026-12-09T10:00:00Z',
      },
    ],
  },
  {
    role: 'mechanical_coordinator',
    decision: 'Onaylandı',
    approverName: 'Denetçi 1',
    approverEmail: 'denetci1@example.com',
    updatedAt: '2026-12-09T10:05:00Z',
    note: 'Mekanik kontrolü tamam',
    photos: [],
  },
];
const dupAnalysis = analyzeStageApprovals(stageForTest);
assert.equal(dupAnalysis.distinctApproverCount, 1);
assert.equal(dupAnalysis.hasDuplicateActor, true);
assert.equal(dupAnalysis.quorumMet, false);
assert.equal(dupAnalysis.hasConflict, true);
assert.equal(
  canApproveHandover(multiRoom, stageForTest, { requireQuorum: true }).allowed,
  false,
);

// Approve vs Reject conflict immediately blocks stage even with 3 other approvers
stageForTest.disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Saha Koordinatörü',
    approverEmail: 'saha-koord@example.com',
    updatedAt: '2026-12-09T10:00:00Z',
    note: 'Uygun',
    photos: [],
  },
  {
    role: 'mechanical_coordinator',
    decision: 'Red / Çakışma',
    approverName: 'Mekanik Sorumlu',
    approverEmail: 'mekanik@example.com',
    updatedAt: '2026-12-09T10:10:00Z',
    note: 'Gider kotu 2 cm yüksek',
    photos: [
      {
        id: 'ph-2',
        dataUrl: 'data:image/jpeg;base64,BBB',
        caption: 'Gider kotu',
        addedBy: 'Mekanik Sorumlu',
        addedAt: '2026-12-09T10:10:00Z',
      },
    ],
  },
  {
    role: 'project_manager',
    decision: 'Onaylandı',
    approverName: 'Proje Yöneticisi',
    approverEmail: 'pm@example.com',
    updatedAt: '2026-12-09T10:15:00Z',
    note: 'Uygun',
    photos: [],
  },
  {
    role: 'client',
    decision: 'Onaylandı',
    approverName: 'İşveren Temsilcisi',
    approverEmail: 'isveren@example.com',
    updatedAt: '2026-12-09T10:20:00Z',
    note: 'Uygun',
    photos: [],
  },
];
const conflictAnalysis = analyzeStageApprovals(stageForTest);
assert.equal(conflictAnalysis.hasCriticalConflict, true);
assert.equal(conflictAnalysis.quorumMet, false);
assert.equal(canApproveHandover(multiRoom, stageForTest).allowed, false);
assert.equal(analyzeRoomApprovals(multiRoom).hasConflict, true);
assert.equal(analyzeRoomApprovals(multiRoom).totalPhotos, 1);

// Resolving conflict -> 3 distinct logged-in approvers + 0 rejections unlocks quorum
stageForTest.disciplineApprovals[1].decision = 'Onaylandı';
stageForTest.approvalNotes = [
  {
    id: 'dn-1',
    role: 'mechanical_coordinator',
    authorName: 'Mekanik Sorumlu',
    authorEmail: 'mekanik@example.com',
    text: 'Gider kotu düzeltildi',
    createdAt: '2026-12-09T11:00:00Z',
    photos: [
      {
        id: 'ph-3',
        dataUrl: 'data:image/jpeg;base64,CCC',
        caption: 'Düzeltme kanıtı',
        addedBy: 'Mekanik Sorumlu',
        addedAt: '2026-12-09T11:00:00Z',
      },
    ],
  },
];
const cleanAnalysis = analyzeStageApprovals(stageForTest);
assert.equal(cleanAnalysis.distinctApproverCount, 4);
assert.equal(cleanAnalysis.quorumMet, true);
assert.equal(cleanAnalysis.hasConflict, false);
assert.equal(
  canApproveHandover(multiRoom, stageForTest, { requireQuorum: true }).allowed,
  true,
);
assert.equal(analyzeRoomApprovals(multiRoom).totalPhotos, 2);

// Documents preserve discipline, fileName, note & relatedTasks for clickable detail view
const builtDocs = buildDocuments([
  {
    code: 'DOC-001',
    name: 'Mekanik Rev.04',
    discipline: 'Mekanik',
    revision: 'Rev.04',
    date: '2026-12-09',
    status: 'Onaylı',
    relatedTasks: ['MEK-001', 'MEK-009'],
    fileName: 'mekanik_rev04.pdf',
    note: 'Yağ tutucu ve DKP kotları güncellendi',
  },
]);
assert.equal(builtDocs[0]?.discipline, 'Mekanik');
assert.equal(builtDocs[0]?.fileName, 'mekanik_rev04.pdf');
assert.equal(builtDocs[0]?.note, 'Yağ tutucu ve DKP kotları güncellendi');
assert.deepEqual(builtDocs[0]?.relatedTasks, ['MEK-001', 'MEK-009']);

// 11. QR SVG generator, discipline role lock, procurement tracker & manpower log
const qrUrl = 'https://proje.example.com/?room=PRJ%2F101%2F001';
const qrMatrix = buildQrMatrix(qrUrl);
assert.ok(qrMatrix.length >= 21);
assert.equal(qrMatrix.length, qrMatrix[0].length);
// Top-left finder pattern center (3,3) must always be dark
assert.equal(qrMatrix[3][3], true);
const qrUri = buildQrSvgDataUri(qrUrl);
assert.ok(qrUri.startsWith('data:image/svg+xml;charset=utf-8,'));
assert.ok(decodeURIComponent(qrUri).includes('<svg'));

const roleConfig = {
  enforced: true,
  assignments: [
    { email: 'saha@example.com', role: 'site_coordinator' },
    { email: 'mekanik@example.com', role: 'mechanical_coordinator' },
    { email: 'pm@example.com', role: 'admin' },
  ],
};
assert.equal(
  getActorAssignedRole('saha@example.com', roleConfig),
  'site_coordinator',
);
assert.equal(
  canActorSignDiscipline('saha@example.com', 'site_coordinator', roleConfig)
    .allowed,
  true,
);
assert.equal(
  canActorSignDiscipline(
    'saha@example.com',
    'mechanical_coordinator',
    roleConfig,
  ).allowed,
  false,
);
assert.equal(
  canActorSignDiscipline('pm@example.com', 'client', roleConfig).allowed,
  true,
);
assert.equal(
  canActorSignDiscipline('unknown@example.com', 'client', roleConfig).allowed,
  false,
);
assert.equal(
  canActorSignDiscipline('unknown@example.com', 'client', {
    ...roleConfig,
    enforced: false,
  }).allowed,
  true,
);

assert.equal(DEFAULT_PROCUREMENT_PACKAGES.length, 5);
assert.equal(procurementProgressPercent('tender'), 20);
assert.equal(procurementProgressPercent('installed'), 100);

assert.ok(DEFAULT_MANPOWER_LOG.length >= 4);
assert.ok(totalHeadcount(DEFAULT_MANPOWER_LOG[0]) > 20);

const xlsxOut = buildXlsxBytes([
  {
    name: 'Yonetici_Ozeti',
    headers: ['Gösterge', 'Değer'],
    rows: [
      ['Proje', 'Örnek Şantiye'],
      ['İlerleme', 64],
    ],
    colWidths: [20, 30],
  },
  {
    name: 'Mahaller_4_Disiplin',
    headers: ['Kod', 'Mahal Adı'],
    rows: [['PRJ/101/001', 'Islak Üretim Bölümü']],
  },
]);
// ZIP local file header signature PK\x03\x04
assert.equal(xlsxOut[0], 0x50);
assert.equal(xlsxOut[1], 0x4b);
assert.equal(xlsxOut[2], 0x03);
assert.equal(xlsxOut[3], 0x04);
const xlsxAscii = Buffer.from(xlsxOut).toString('utf8');
assert.ok(xlsxAscii.includes('Yonetici_Ozeti'));
assert.ok(xlsxAscii.includes('Mahaller_4_Disiplin'));
assert.ok(xlsxAscii.includes('Islak Üretim Bölümü'));

// 12. Overhead natural gas & fire/sprinkler piping must NEVER lock Phase 1 (must be post-ceramic Phase 4)
const allSampleRooms = buildRoomCatalogFromSeeds(SAMPLE_ROOM_SEEDS);
for (const room of allSampleRooms) {
  const phase1Items = room.checklist.filter((item) => item.phase === 1);
  for (const item of phase1Items) {
    assert.equal(
      /doğalgaz borulama/i.test(item.title),
      false,
      `Phase 1 item ${room.code}/${item.code} must not require natural gas piping`,
    );
    assert.equal(
      /sprinkler/i.test(item.title),
      false,
      `Phase 1 item ${room.code}/${item.code} must not require sprinkler piping`,
    );
  }
}

const cookingRooms = allSampleRooms.filter(
  (room) => room.specs?.profile === 'cooking-bakery',
);
assert.ok(cookingRooms.length > 0);
for (const room of cookingRooms) {
  const item44 = room.checklist.find((i) => i.code === '4.4');
  const item45 = room.checklist.find((i) => i.code === '4.5');
  assert.equal(item44?.phase, 4);
  assert.match(item44?.title ?? '', /Doğalgaz borulaması/i);
  assert.equal(item45?.phase, 4);
  assert.match(item45?.title ?? '', /Yangın\/sprinkler borulaması/i);
}

// Legacy cooking-bakery migration preserves saved statuses & moves UL300 4.4 -> 4.5 while inserting post-ceramic gas 4.4
const legacyCooking = structuredClone(cookingRooms[0]);
legacyCooking.checklist = legacyCooking.checklist
  .filter((i) => i.code !== '4.5')
  .map((i) => {
    if (i.code === '1.5') {
      return {
        ...i,
        title:
          'Doğalgaz borulaması, selenoid vana interlock altyapısı ve kaba/ince sıva tamamlandı',
        status: 'Uygun',
      };
    }
    if (i.code === '4.4') {
      return {
        ...i,
        title:
          'Davlumbaz UL300 ıslak kimyasal yangın söndürme ve gaz/elektrik kesme interlock’u bağlandı',
        status: 'Uygun',
        note: 'UL300 teyitli',
      };
    }
    return i;
  });
const migratedCooking = normalizeRoomChecklistWithTemplate(legacyCooking);
assert.equal(
  /Doğalgaz borulaması/i.test(
    migratedCooking.checklist.find((i) => i.code === '1.5')?.title ?? '',
  ),
  false,
);
assert.equal(
  migratedCooking.checklist.find((i) => i.code === '1.5')?.status,
  'Uygun',
);
assert.match(
  migratedCooking.checklist.find((i) => i.code === '4.4')?.title ?? '',
  /Doğalgaz borulaması/i,
);
assert.equal(
  migratedCooking.checklist.find((i) => i.code === '4.4')?.status,
  'Bekliyor',
);
assert.equal(
  migratedCooking.checklist.find((i) => i.code === '4.5')?.status,
  'Uygun',
);
assert.equal(
  migratedCooking.checklist.find((i) => i.code === '4.5')?.note,
  'UL300 teyitli',
);

// 13. Editor & admin access normalization, email validation & mutation guards
assert.equal(
  normalizeEditorEmail('  Yonetici@EXAMPLE.com '),
  'yonetici@example.com',
);
for (const validEmail of [
  'yonetici@example.com',
  'mekanik@example.com',
  'saha@example.com',
  'elektrik@example.com',
  'ince@example.com',
]) {
  assert.equal(isValidEditorEmail(validEmail), true);
}
for (const badEmail of ['', 'abc', 'a@b', 'a b@example.com']) {
  assert.equal(isValidEditorEmail(badEmail), false);
}

const singleAdminEditors = [
  {
    email: 'yonetici@example.com',
    label: 'Proje Yöneticisi',
    isAdmin: true,
    createdAt: '2026-08-30T19:26:26Z',
  },
  {
    email: 'mekanik@example.com',
    label: 'Mekanik Koordinatör',
    isAdmin: false,
    createdAt: '2026-12-14T09:00:00Z',
  },
];
assert.equal(
  canMutateEditorEntry(
    singleAdminEditors,
    'yonetici@example.com',
    'yonetici@example.com',
    'delete',
  ).allowed,
  false,
);
assert.equal(
  canMutateEditorEntry(
    singleAdminEditors,
    'yonetici@example.com',
    'yonetici@example.com',
    'demote',
  ).allowed,
  false,
);
assert.equal(
  canMutateEditorEntry(
    singleAdminEditors,
    'yonetici@example.com',
    'other-admin@example.com',
    'delete',
  ).allowed,
  false,
);
assert.equal(
  canMutateEditorEntry(
    singleAdminEditors,
    'yonetici@example.com',
    'other-admin@example.com',
    'demote',
  ).allowed,
  false,
);
assert.equal(
  canMutateEditorEntry(
    singleAdminEditors,
    'mekanik@example.com',
    'yonetici@example.com',
    'delete',
  ).allowed,
  true,
);

const twoAdminsEditors = [
  ...singleAdminEditors,
  {
    email: 'saha@example.com',
    label: 'Saha Koordinatörü',
    isAdmin: true,
    createdAt: '2026-12-14T09:00:00Z',
  },
];
assert.equal(
  canMutateEditorEntry(
    twoAdminsEditors,
    'saha@example.com',
    'yonetici@example.com',
    'demote',
  ).allowed,
  true,
);

// 13. Google Drive room folder naming, Turkish transliteration, and photo stats
assert.equal(
  sanitizeDriveSegment('YÖNETİM KURULU / (ÖZEL)', 'Mahal'),
  'YONETIM_KURULU_OZEL',
);
assert.equal(
  buildRoomDriveFloorFolder('-01 FFL', 'Bodrum (-01 FFL)'),
  '-01_Bodrum_Kat',
);
assert.equal(
  buildRoomDriveFloorFolder('00 FFL', 'Zemin (00 FFL)'),
  '00_Zemin_Kat',
);
assert.equal(
  buildRoomDriveFloorFolder('01 FFL', '1. Kat (01 FFL)'),
  '01_1_Kat',
);
assert.equal(
  buildRoomDriveFloorFolder('02 FFL', '2. Kat (02 FFL)'),
  '02_2_Kat',
);
assert.equal(
  buildRoomDriveFloorFolder('03 FFL', '3. Kat / Çatı (03 FFL)'),
  '03_Cati_Ofis_Kati',
);
assert.equal(buildRoomDriveFloorFolder('', ''), 'Genel_Kat');

assert.equal(
  buildRoomDriveFolderName('PRJ/102/001', 'PİŞİRME'),
  'PRJ_102_001_PISIRME',
);
assert.equal(
  buildRoomDriveFolderName('PRJ/201/001', 'PAKETLEME PLANLAMA ODASI'),
  'PRJ_201_001_PAKETLEME_PLANLAMA_ODASI',
);
assert.equal(
  buildRoomDriveFolderName('PRJ/301/001', 'YÖNETİM KURULU ODASI'),
  'PRJ_301_001_YONETIM_KURULU_ODASI',
);

const statsRoom = createDefaultRoomHandover({
  code: 'PRJ/101/001',
  name: 'ISLAK ÜRETİM',
  floor: 'Zemin Kat (00 FFL)',
  areaSqm: 96,
  regime: 'Islak Üretim',
  profile: 'wet-production',
});
statsRoom.checklist[0].photos = [
  {
    id: 'p1',
    dataUrl: 'data:image/jpeg;base64,AA==',
    caption: 'synced photo',
    addedBy: 'Denetçi',
    addedAt: '2026-12-14T09:00:00Z',
    driveStatus: 'synced',
    driveUrl: 'https://drive.google.com/file/d/abc/view',
    driveFolderUrl: 'https://drive.google.com/drive/folders/fold1',
  },
  {
    id: 'p2',
    dataUrl: 'data:image/jpeg;base64,BB==',
    caption: 'failed photo',
    addedBy: 'Denetçi',
    addedAt: '2026-12-14T09:05:00Z',
    driveStatus: 'failed',
    driveError: 'abv is not defined',
  },
];
statsRoom.punchList.push({
  id: 'punch-stat',
  phase: 2,
  description: 'Test eksik',
  owner: 'Ekip',
  dueDate: null,
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-12-14',
  photos: [
    {
      id: 'p3',
      dataUrl: 'data:image/jpeg;base64,CC==',
      caption: 'local photo',
      addedBy: 'Denetçi',
      addedAt: '2026-12-14T09:10:00Z',
      driveStatus: 'local',
    },
  ],
});
const drivePhotoStats = collectRoomPhotoStats(statsRoom);
assert.equal(drivePhotoStats.total, 3);
assert.equal(drivePhotoStats.synced, 1);
assert.equal(drivePhotoStats.unsynced, 2);
assert.equal(drivePhotoStats.failed, 1);
assert.equal(
  drivePhotoStats.firstDriveFolderUrl,
  'https://drive.google.com/drive/folders/fold1',
);

// 14. Dated Google Drive archive bundles (Reports, Manpower, Kanban, Documents, Executive)
assert.equal(formatArchiveDateStamp('2026-12-09T14:30:00Z'), '2026-12-09');
assert.equal(buildArchiveMonthFolder('2026-12-09'), '2026-12');

const siteMd = buildSiteReportMarkdown(
  {
    code: 'RAP-20261209-SAHA',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-09',
    reportDate: '2026-12-09',
    recordType: 'Durum Revizyonu',
    generalNote: 'Genel özet notu.',
    progressNote: 'İlerleme notu.',
    teamNote: 'Ekip notu.',
    safetyQualityNote: 'İSG notu.',
    sourceDocument: 'Saha tespiti',
  },
  'Örnek Şantiye',
);
assert.equal(siteMd.dateStamp, '2026-12-09');
assert.equal(siteMd.monthFolder, '2026-12');
assert.equal(siteMd.fileName, '2026-12-09_RAP-20261209-SAHA.md');
assert.ok(siteMd.content.includes('Örnek Şantiye — Saha Raporu'));

const manpowerMd = buildManpowerReportMarkdown(
  DEFAULT_MANPOWER_LOG[0],
  DEFAULT_MANPOWER_LOG,
  'Örnek Şantiye',
);
assert.equal(manpowerMd.dateStamp, DEFAULT_MANPOWER_LOG[0].date);
assert.ok(manpowerMd.fileName.endsWith('_Gunluk_Puantaj_ISG.md'));
assert.ok(manpowerMd.content.includes('**TOPLAM**'));

const kanbanBundle = buildKanbanArchiveBundle({
  projectCode: 'PROJE-001',
  projectName: 'Örnek Şantiye',
  confirmations: SAMPLE_FIELD_ISSUES_CATALOG,
  dateStamp: '2026-12-14',
});
assert.equal(kanbanBundle.monthFolder, '2026-12');
assert.equal(kanbanBundle.mdFileName, '2026-12-14_Saha_Kanban_Ozeti.md');
assert.equal(kanbanBundle.xlsxFileName, '2026-12-14_Saha_Kanban_Raporu.xlsx');
assert.equal(kanbanBundle.xlsxSheets.length, 3);
const kanbanXlsx = buildXlsxBytes(kanbanBundle.xlsxSheets);
assert.equal(kanbanXlsx[0], 0x50);
assert.equal(kanbanXlsx[1], 0x4b);

const docsBundle = buildDocumentsRegisterBundle({
  projectCode: 'PROJE-001',
  projectName: 'Örnek Şantiye',
  documents: buildDocuments([
    {
      code: 'DOC-001',
      name: 'Örnek Pafta',
      discipline: 'Mimari',
      revision: 'Rev.02',
      date: '2026-12-01',
      status: 'Güncel',
      relatedTasks: ['T-01'],
      fileName: 'pafta.dwg',
      note: 'Revize edildi',
    },
  ]),
  dateStamp: '2026-12-14',
});
assert.equal(docsBundle.mdFileName, '2026-12-14_Belge_ve_Revizyon_Listesi.md');
assert.equal(
  docsBundle.xlsxFileName,
  '2026-12-14_Belge_ve_Revizyon_Listesi.xlsx',
);
assert.equal(docsBundle.xlsxSheets.length, 2);
const docsXlsx = buildXlsxBytes(docsBundle.xlsxSheets);
assert.equal(docsXlsx[0], 0x50);
assert.equal(docsXlsx[1], 0x4b);

const execBundle = buildExecutiveArchiveBundle({
  projectCode: 'PROJE-001',
  projectName: 'Örnek Şantiye',
  targetDate: TEST_TARGET_FINISH_DATE,
  schedule,
  tasks: [],
  rooms: [statsRoom],
  confirmations: SAMPLE_FIELD_ISSUES_CATALOG,
  procurement: DEFAULT_PROCUREMENT_PACKAGES,
  dateStamp: '2026-12-14',
});
assert.equal(execBundle.monthFolder, '2026-12');
assert.equal(
  execBundle.xlsxFileName,
  '2026-12-14_PROJE-001_Yonetici_Raporu.xlsx',
);
assert.equal(execBundle.xlsxSheets.length, 4);
const execXlsx = buildXlsxBytes(execBundle.xlsxSheets);
assert.equal(execXlsx[0], 0x50);
assert.equal(execXlsx[1], 0x4b);

// 15. Zero-deletion hardening (Drive v2.2 no-delete, Supabase schema & lossless state merge)
const bridgeGs = await fs.readFile(
  path.join(root, 'deploy/google-drive-photo-bridge.gs'),
  'utf8',
);
assert.equal(/\.setTrashed\s*\(/.test(bridgeGs), false);
assert.equal(bridgeGs.includes('setTrashed'), false);
assert.equal(bridgeGs.includes('trashMatchingFiles_'), false);
assert.ok(bridgeGs.includes("version: '2.2'"));
assert.ok(bridgeGs.includes('setupFolders'));
assert.ok(bridgeGs.includes("service: 'santiye-drive-bridge'"));
assert.ok(bridgeGs.includes('noDeleteMode: true'));
assert.ok(bridgeGs.includes('resolveUniqueFileName_'));

const [pageTsx, driveUploadTs, schemaSql] = await Promise.all([
  fs.readFile(path.join(root, 'app/page.tsx'), 'utf8'),
  fs.readFile(path.join(root, 'lib/drive-upload.ts'), 'utf8'),
  fs.readFile(path.join(root, 'supabase/schema.sql'), 'utf8'),
]);
assert.equal(pageTsx.includes('replaceExisting'), false);
assert.equal(driveUploadTs.includes('replaceExisting'), false);
assert.ok(
  schemaSql.includes('create table if not exists public.project_app_state'),
);
assert.ok(schemaSql.includes('revoke delete on'));

// Lossless manpower merge keeps unique dates from both sides
const mergedManpower = mergeManpowerLogs(
  [DEFAULT_MANPOWER_LOG[0]],
  [
    {
      ...DEFAULT_MANPOWER_LOG[1],
      date: '2026-12-15',
      note: 'Yeni saha günü',
    },
  ],
);
assert.equal(mergedManpower.length, 2);
assert.equal(mergedManpower[0].date, '2026-12-15');

// Lossless procurement merge preserves packages added on secondary side
const mergedProc = mergeProcurementPackages(
  [DEFAULT_PROCUREMENT_PACKAGES[0]],
  [
    {
      ...DEFAULT_PROCUREMENT_PACKAGES[1],
      code: 'TED-099',
      title: 'Ek saha paketi',
    },
  ],
);
assert.equal(mergedProc.length, 2);
assert.ok(mergedProc.some((item) => item.code === 'TED-099'));

// Lossless document Drive links merge preserves every link
const mergedLinks = mergeDocumentDriveLinks(
  { 'DOC-01': 'https://drive.google.com/file/d/server111111/view' },
  {
    'DOC-01': 'https://drive.google.com/file/d/local000000/view',
    'DOC-02': 'https://drive.google.com/file/d/local222222/view',
  },
);
assert.equal(
  mergedLinks['DOC-01'],
  'https://drive.google.com/file/d/server111111/view',
);
assert.equal(
  mergedLinks['DOC-02'],
  'https://drive.google.com/file/d/local222222/view',
);

// Lossless room conflict merge combines photos, notes, discipline approvals & punch items
const conflictServerRoom = structuredClone(statsRoom);
conflictServerRoom.version = 12;
conflictServerRoom.handovers[0].disciplineApprovals = [
  {
    role: 'mechanical_coordinator',
    decision: 'Onaylandı',
    approverName: 'Mekanik Koordinatör',
    approverEmail: 'mekanik@example.com',
    updatedAt: '2026-12-14T10:00:00Z',
    note: 'Mekanik uygun',
    photos: [],
  },
];
conflictServerRoom.handovers[0].approvalNotes = [
  {
    id: 'note-server-1',
    role: 'mechanical_coordinator',
    authorName: 'Mekanik Koordinatör',
    authorEmail: 'mekanik@example.com',
    text: 'Test basıncı doğrulandı',
    createdAt: '2026-12-14T10:01:00Z',
    photos: [],
  },
];

const conflictLocalRoom = structuredClone(statsRoom);
conflictLocalRoom.version = 11;
conflictLocalRoom.checklist[0].status = 'Uygun';
conflictLocalRoom.checklist[0].note = 'Sahada seramik kontrol edildi';
conflictLocalRoom.checklist[0].photos = [
  ...(conflictServerRoom.checklist[0].photos ?? []),
  {
    id: 'p-local-new',
    dataUrl: 'data:image/jpeg;base64,DD==',
    caption: 'Yeni eklenen saha fotoğrafı',
    addedBy: 'Saha Koordinatörü',
    addedAt: '2026-12-14T10:05:00Z',
    driveStatus: 'synced',
    driveUrl: 'https://drive.google.com/file/d/newphoto123/view',
  },
];
conflictLocalRoom.handovers[0].disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Saha Koordinatörü',
    approverEmail: 'saha@example.com',
    updatedAt: '2026-12-14T10:06:00Z',
    note: 'Saha uygun',
    photos: [],
  },
];
conflictLocalRoom.handovers[0].approvalNotes = [
  {
    id: 'note-local-2',
    role: 'site_coordinator',
    authorName: 'Saha Koordinatörü',
    authorEmail: 'saha@example.com',
    text: 'Saha fotoğrafı eklendi',
    createdAt: '2026-12-14T10:06:30Z',
    photos: [],
  },
];
conflictLocalRoom.punchList.push({
  id: 'punch-local-2',
  phase: 2,
  description: 'Local eklenen eksik',
  owner: 'Saha Ekibi',
  dueDate: null,
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-12-14',
});

const mergedConflictRoom = mergeRoomHandoverConflict(
  conflictServerRoom,
  conflictLocalRoom,
);
assert.equal(mergedConflictRoom.version, 12);
assert.equal(mergedConflictRoom.checklist[0].status, 'Uygun');
assert.equal(
  mergedConflictRoom.checklist[0].note,
  'Sahada seramik kontrol edildi',
);
assert.equal(mergedConflictRoom.checklist[0].photos?.length, 3);
assert.equal(mergedConflictRoom.handovers[0].disciplineApprovals?.length, 2);
assert.equal(mergedConflictRoom.handovers[0].approvalNotes?.length, 2);
assert.equal(mergedConflictRoom.punchList.length, 2);

// =========================================================================
// 11. Auto Weekly Report Generator + AI Master Sync (Zero-Deletion Tests)
// =========================================================================

// 11a. Unique report code generation avoids collisions & preserves existing reports
assert.equal(
  generateUniqueWeeklyReportCode('2026-12-14', []),
  'RAP-20261214-HAFTALIK',
);
assert.equal(
  generateUniqueWeeklyReportCode('2026-12-14', [
    {
      code: 'RAP-20261214-HAFTALIK',
      periodStart: '2026-12-08',
      periodEnd: '2026-12-14',
      reportDate: '2026-12-14',
      recordType: 'Haftalık İlerleme Raporu',
      generalNote: 'Önceki rapor',
      progressNote: '',
      teamNote: '',
      safetyQualityNote: '',
      sourceDocument: '',
    },
  ]),
  'RAP-20261214-HAFTALIK-2',
);

const sampleTaskSet = [
  {
    phase: 'Kaba & Altyapı',
    phaseOrder: 1,
    code: 'PRJ-T01',
    name: 'Bodrum şap imalatı',
    description: '',
    owner: 'Saha Şefi',
    contractor: 'Taşeron A',
    startDate: '2026-12-01',
    endDate: '2026-12-10',
    actualStartDate: null,
    actualEndDate: null,
    progress: 50,
    status: 'Devam Ediyor',
    priority: 'Yüksek',
    delayDays: 0,
    dependencies: [],
    sourceDocument: 'BLG-001',
    revision: 'R01',
    note: 'İlk saha notu',
  },
  {
    phase: 'Kaba & Altyapı',
    phaseOrder: 1,
    code: 'PRJ-T02',
    name: 'Zemin kuru duvar örümü',
    description: '',
    owner: 'Mimari Ekip',
    contractor: 'Taşeron B',
    startDate: '2026-12-02',
    endDate: '2026-12-15',
    actualStartDate: null,
    actualEndDate: null,
    progress: 20,
    status: 'Planlandı',
    priority: 'Normal',
    delayDays: 0,
    dependencies: [],
    sourceDocument: 'BLG-001',
    revision: 'R01',
    note: 'Dokunulmayan görev notu',
  },
];

const sampleDocs = [
  {
    code: 'BLG-001',
    name: 'Zemin Kat Mimari Revizyon',
    discipline: 'Mimari',
    revision: 'R01',
    date: '2026-12-01',
    status: 'Onaylandı',
    relatedTasks: ['PRJ-T01'],
    fileName: 'PRJ_Zemin_R01.pdf',
    note: 'İlk revizyon notu',
  },
  {
    code: 'BLG-002',
    name: 'Mekanik P&ID',
    discipline: 'Mekanik',
    revision: 'R00',
    date: '2026-11-20',
    status: 'Taslak',
    relatedTasks: [],
    fileName: 'PRJ_Mek.pdf',
    note: '',
  },
];

const sampleSchedule = buildScheduleForecast(sampleTaskSet);
const roomsWithRichState = allSampleRooms.map((room, index) => {
  if (index === 0) {
    return structuredClone({
      ...mergedConflictRoom,
      code: room.code,
      name: room.name,
      floor: room.floor,
    });
  }
  return room;
});

const weeklyAuto = buildAutoWeeklyReport({
  projectCode: 'PROJE-001',
  projectName: 'Örnek Şantiye Projesi',
  targetDate: TEST_TARGET_FINISH_DATE,
  periodStart: '2026-12-05',
  periodEnd: '2026-12-12',
  schedule: sampleSchedule,
  tasks: sampleTaskSet,
  rooms: roomsWithRichState,
  confirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
  manpower: [...DEFAULT_MANPOWER_LOG],
  documents: sampleDocs,
  existingReports: [],
});

assert.equal(weeklyAuto.report.code, 'RAP-20261212-HAFTALIK');
assert.equal(weeklyAuto.metrics.totalRooms, allSampleRooms.length);
assert.equal(weeklyAuto.metrics.totalRoomPhotos, 4);
assert.ok(weeklyAuto.metrics.manpowerDaysCount >= 4);
assert.ok(weeklyAuto.report.generalNote.includes('Örnek Şantiye Projesi'));
assert.ok(weeklyAuto.report.progressNote.includes('Faz Bazlı İlerleme'));
assert.ok(weeklyAuto.report.teamNote.includes('Toplam adam-gün'));
assert.ok(weeklyAuto.report.safetyQualityNote.includes('İSG Puanı'));
assert.ok(weeklyAuto.whatsAppText.includes('*Örnek Şantiye Projesi'));

// 11b. Master Template strips ALL base64 photo dataUrl strings while keeping sample rooms & catalogs
const masterPkg = buildAiMasterTemplate({
  project: {
    code: 'PROJE-001',
    name: 'Örnek Şantiye Projesi',
    location: 'İstanbul',
    targetDate: TEST_TARGET_FINISH_DATE,
  },
  tasks: sampleTaskSet,
  rooms: roomsWithRichState,
  confirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
  manpower: [...DEFAULT_MANPOWER_LOG],
  documents: sampleDocs,
  docDriveLinks: { 'BLG-001': 'https://drive.google.com/file/d/doc1/view' },
  reports: [weeklyAuto.report],
});
assert.equal(masterPkg.schemaVersion, AI_MASTER_SCHEMA_VERSION);
assert.equal(masterPkg.referenceCatalog.rooms.length, allSampleRooms.length);
assert.equal(masterPkg.referenceCatalog.tasks.length, 2);
assert.equal(
  JSON.stringify(masterPkg).includes('data:image/'),
  false,
  'Master JSON must strip heavy base64 image blobs',
);

const aiPrompt = buildAiMasterPrompt({
  projectCode: 'PROJE-001',
  projectName: 'Örnek Şantiye Projesi',
  targetDate: TEST_TARGET_FINISH_DATE,
  todayIso: '2026-12-14',
});
assert.ok(aiPrompt.includes(AI_MASTER_SCHEMA_VERSION));
assert.ok(aiPrompt.includes('PROJE-001'));

// 11c. extractJsonFromAiText supports fenced markdown blocks & prose wrappers
const rawJsonParse = extractJsonFromAiText(
  '{"schemaVersion":"santiye-ai-master-v1","updates":{}}',
);
assert.equal(rawJsonParse.ok, true);

const fencedAiOutput = [
  'Merhaba, bu haftaki saha notlarına göre güncelleme paketi aşağıdadır:',
  '```json',
  JSON.stringify(
    {
      schemaVersion: AI_MASTER_SCHEMA_VERSION,
      updates: {
        weeklyReport: {
          periodStart: '2026-12-08',
          periodEnd: '2026-12-14',
          generalNote: 'AI tarafından özetlenen haftalık dönem raporu.',
          progressNote: 'Bodrum şap imalatı ilerledi.',
          teamNote: 'Toplam 38 kişilik ekip sahada çalıştı.',
          safetyQualityNote: 'İSG denetiminde açık risk bulunmadı.',
        },
        taskUpdates: [
          {
            code: 'PRJ-T01',
            status: 'Tamamlandı',
            progress: 100,
            note: 'Şap kürlenme tamamlandı.',
          },
          {
            code: 'PRJ-T02',
            startDate: '2026-12-20',
            endDate: '2026-12-10',
          },
          {
            code: 'NON-EXISTENT-TASK',
            progress: 50,
          },
        ],
        roomUpdates: [
          {
            code: roomsWithRichState[0].code,
            checklistUpdates: [
              {
                code: roomsWithRichState[0].checklist[1].code,
                status: 'Uygun',
                note: 'Lazer kot kontrolü olumlu.',
              },
            ],
            handoverUpdates: [
              {
                code: '1-2',
                decision: 'Uygun',
                note: 'WhatsApp teyidi sonrası Faz 1-2 onaylandı.',
              },
            ],
            newPunchItems: [
              {
                phase: 2,
                description: 'Kapı eşik mastic derzi çekilecek',
                owner: 'İnce İşler Ekibi',
              },
            ],
            punchClosures: [
              {
                idOrDescription: 'Local eklenen eksik',
                closingNote: 'Saha ekibi tarafından giderildi.',
              },
            ],
            fieldNote:
              '14.12 WhatsApp toplantısında fotoğraf ve kotlar teyit edildi.',
          },
          {
            code: 'NON-EXISTENT-ROOM',
            fieldNote: 'Atlanmalı',
          },
        ],
        kanbanUpdates: [
          {
            code: 'ACL-001',
            stage: 'review',
            priority: 'Kritik',
            note: 'Numune epoksi test sonucu paylaşıldı.',
          },
          {
            code: 'UNKNOWN-SH',
            note: 'Bilinmeyen kod',
          },
        ],
        newKanbanItems: [
          {
            subject: 'Bodrum pompa odası vantilasyon menfezi teyidi',
            discipline: 'Mekanik & HVAC',
            floor: 'Bodrum Kat',
            priority: 'Yüksek',
            stage: 'todo',
            owner: 'Mekanik Ekip',
            note: 'WhatsApp grubundan eklendi.',
          },
          {
            code: 'ACL-001',
            subject: 'Mevcut kodla çakışan sahte ekleme atlanmalı',
          },
        ],
        manpowerEntries: [
          {
            date: '2026-12-14',
            weather: '14°C · Açık',
            hseScore: 92,
            trades: {
              kabaInce: 10,
              seramikSap: 12,
              mekanikHvac: 6,
              elektrik: 5,
              sogukOda: 4,
              isgYonetim: 3,
            },
            note: 'Zemin yalıtım + 1. kat panel montajı paralel devam ediyor.',
          },
        ],
        procurementUpdates: [
          {
            code: 'TED-001',
            stage: 'ordered',
            supplier: 'Asansör Firması A.Ş.',
            orderDate: '2026-12-14',
            fieldNote: 'Sözleşme imzalandı, avans onaylandı.',
          },
        ],
        newProcurementPackages: [
          {
            title: 'Gıda Hijyenik LED Armatür Paketi',
            discipline: 'Elektrik',
            risk: 'Normal',
            stage: 'tender',
          },
        ],
        documentUpdates: [
          {
            code: 'BLG-002',
            revision: 'R01',
            status: 'Onaylandı',
            note: 'P&ID vana listesi güncellendi.',
            driveUrl: 'https://drive.google.com/file/d/pidr01/view',
          },
        ],
      },
    },
    null,
    2,
  ),
  '```',
  'Ek sorularınız olursa haber verin.',
].join('\n');

const extractedFenced = extractJsonFromAiText(fencedAiOutput);
assert.equal(extractedFenced.ok, true);
assert.equal(extractJsonFromAiText('geçersiz metin yok json').ok, false);

const targetRoomBefore = roomsWithRichState[0];
const acl001Before = SAMPLE_FIELD_ISSUES_CATALOG.find(
  (c) => c.code === 'ACL-001',
);
assert.ok(acl001Before);

const mergePlan = planAiMasterMerge(extractedFenced.data, {
  projectCode: 'PROJE-001',
  tasks: sampleTaskSet,
  rooms: roomsWithRichState,
  confirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
  manpower: [...DEFAULT_MANPOWER_LOG],
  documents: sampleDocs,
  docDriveLinks: { 'BLG-001': 'https://drive.google.com/file/d/doc1/view' },
  reports: [weeklyAuto.report],
  todayIso: '2026-12-14',
});

// Warnings caught non-destructively without crashing valid updates
assert.ok(mergePlan.warnings.some((w) => w.includes('NON-EXISTENT-TASK')));
assert.ok(mergePlan.warnings.some((w) => w.includes('PRJ-T02'))); // inverted date rejected
assert.ok(mergePlan.warnings.some((w) => w.includes('NON-EXISTENT-ROOM')));
assert.ok(mergePlan.warnings.some((w) => w.includes('UNKNOWN-SH')));
assert.ok(mergePlan.warnings.some((w) => w.includes('ACL-001'))); // duplicate explicit code skipped

// Task update: PRJ-T01 updated & appended note; PRJ-T02 invalid date skipped
assert.equal(mergePlan.taskUpdates.length, 1);
assert.equal(mergePlan.taskUpdates[0].code, 'PRJ-T01');
assert.equal(mergePlan.taskUpdates[0].patch.status, 'Tamamlandı');
assert.equal(mergePlan.taskUpdates[0].patch.progress, 100);
assert.ok(
  mergePlan.taskUpdates[0].patch.note?.includes('İlk saha notu') &&
    mergePlan.taskUpdates[0].patch.note?.includes('Şap kürlenme tamamlandı.'),
  'Existing task note must be preserved when AI adds new note',
);

// Room update: ALL photos, disciplineApprovals, prior notes & untouched checklist/punch preserved!
assert.equal(mergePlan.roomUpdates.length, 1);
const updatedRoom = mergePlan.roomUpdates[0].nextRoom;
assert.equal(
  updatedRoom.checklist[0].photos?.length,
  targetRoomBefore.checklist[0].photos?.length,
  'Existing checklist photos MUST stay intact',
);
assert.equal(updatedRoom.checklist[1].status, 'Uygun');
assert.equal(
  updatedRoom.handovers[0].disciplineApprovals?.length,
  targetRoomBefore.handovers[0].disciplineApprovals?.length,
  'Existing 4-discipline approvals MUST stay intact',
);
assert.equal(
  updatedRoom.handovers[0].approvalNotes?.length,
  (targetRoomBefore.handovers[0].approvalNotes?.length ?? 0) + 1,
  'AI fieldNote must append without deleting existing approvalNotes',
);
assert.ok(
  updatedRoom.punchList.some(
    (p) => p.description === 'Local eklenen eksik' && p.status === 'Kapatıldı',
  ),
);
assert.ok(
  updatedRoom.punchList.some(
    (p) =>
      p.description === 'Kapı eşik mastic derzi çekilecek' &&
      p.status === 'Açık',
  ),
);
assert.ok(updatedRoom.punchList.length >= 3);

// Kanban updates & new Kanban items
assert.equal(mergePlan.kanbanUpdates.length, 1);
assert.equal(mergePlan.kanbanUpdates[0].nextItem.status, 'Teyit Bekliyor');
assert.ok(
  mergePlan.kanbanUpdates[0].nextItem.decision.includes(
    acl001Before.decision.split('\n')[0] ?? '',
  ) &&
    mergePlan.kanbanUpdates[0].nextItem.decision.includes(
      'Numune epoksi test sonucu paylaşıldı.',
    ),
  'Existing Kanban notes must be preserved when AI appends a note',
);
assert.equal(mergePlan.newKanbanItems.length, 1);
assert.equal(mergePlan.newKanbanItems[0].code, 'SH-005');

// Manpower & Procurement & Documents & Weekly Report (zero-deletion merge checks)
assert.equal(
  mergePlan.mergedManpower.length,
  DEFAULT_MANPOWER_LOG.length + 1,
  'Adding a manpower day must preserve all prior dates',
);
assert.equal(
  mergePlan.mergedProcurement.length,
  DEFAULT_PROCUREMENT_PACKAGES.length + 1,
  'Adding/updating procurement packages must preserve all prior packages',
);
assert.equal(mergePlan.procurementUpdates[0].nextPackage.stage, 'ordered');
assert.equal(mergePlan.documentUpdates.length, 1);
assert.equal(
  mergePlan.mergedDocDriveLinks['BLG-001'],
  'https://drive.google.com/file/d/doc1/view',
  'Existing document Drive links must remain preserved',
);
assert.equal(
  mergePlan.mergedDocDriveLinks['BLG-002'],
  'https://drive.google.com/file/d/pidr01/view',
);
assert.ok(mergePlan.weeklyReport);
assert.equal(mergePlan.weeklyReport.code, 'RAP-20261214-HAFTALIK');

// 12. Editor Role Catalog & Resolution (presets + custom 'diger')
assert.ok(PREDEFINED_EDITOR_ROLES.length >= 10);
assert.ok(PREDEFINED_EDITOR_ROLES.some((role) => role.key === 'diger'));

const pmRole = resolveEditorRole('proje_muduru');
assert.equal(pmRole.roleKey, 'proje_muduru');
assert.equal(pmRole.roleTitle, 'Proje Müdürü');
assert.equal(pmRole.defaultDisciplineRole, 'project_manager');

const mechRole = resolveEditorRole('mekanik_koordinator');
assert.equal(mechRole.roleKey, 'mekanik_koordinator');
assert.equal(mechRole.defaultDisciplineRole, 'mechanical_coordinator');

const customDuty = resolveEditorRole('diger', '  Soğutma Süpervizörü  ');
assert.equal(customDuty.roleKey, 'diger');
assert.equal(customDuty.roleTitle, 'Soğutma Süpervizörü');
assert.equal(customDuty.defaultDisciplineRole, null);

const emptyCustomDuty = resolveEditorRole('diger', '   ');
assert.equal(emptyCustomDuty.roleKey, 'diger');
assert.equal(emptyCustomDuty.roleTitle, 'Proje Ekibi Üyesi');
assert.equal(emptyCustomDuty.defaultDisciplineRole, null);

assert.equal(inferRoleKeyFromTitle('isveren'), 'isveren');
assert.equal(
  inferRoleKeyFromTitle(undefined, 'Mimari & İnce İşler Koordinatörü'),
  'mimari_koordinator',
);
assert.equal(inferRoleKeyFromTitle('unknown_key', 'Harita Mühendisi'), 'diger');

// 13. Starter Drawings Catalog (2 architectural demo SVG plans with validated hotspots)
assert.equal(Array.isArray(DEFAULT_DRAWING_SHEETS), true);
assert.equal(DEFAULT_DRAWING_SHEETS.length, 2);
assert.equal(DRAWING_FLOORS.length, 6);

const demoSheetCodes = DEFAULT_DRAWING_SHEETS.map((sheet) => sheet.code).sort();
assert.deepEqual(demoSheetCodes, ['101-01', '101-02']);

const repoRootDir = decodeURIComponent(new URL('..', import.meta.url).pathname);
const sampleRoomCodes = new Set(SAMPLE_ROOM_SEEDS.map((room) => room.code));

for (const sheet of DEFAULT_DRAWING_SHEETS) {
  assert.equal(isLocalPublicDrawingPath(sheet.storagePath), true);
  await fs.access(path.join(repoRootDir, 'public', sheet.storagePath));
  assert.equal(
    Array.isArray(sheet.roomHotspots) && sheet.roomHotspots.length > 0,
    true,
  );
  for (const hotspot of sheet.roomHotspots ?? []) {
    assert.equal(hotspot.xPercent >= 0 && hotspot.xPercent <= 100, true);
    assert.equal(hotspot.yPercent >= 0 && hotspot.yPercent <= 100, true);
    assert.equal(sampleRoomCodes.has(hotspot.roomCode), true);
  }
}

assert.equal(
  resolvePublicAssetUrl('vendor/pdfjs/pdf.min.mjs', '/'),
  '/vendor/pdfjs/pdf.min.mjs',
);
assert.equal(
  resolvePublicAssetUrl('vendor/pdfjs/pdf.min.mjs', '/santiye-proje-yonetim/'),
  '/santiye-proje-yonetim/vendor/pdfjs/pdf.min.mjs',
);
assert.equal(
  resolveDrawingAssetUrl(
    'demo-drawings/101-02_zemin_kat_plani.svg',
    {},
    '/santiye-proje-yonetim/',
  ),
  '/santiye-proje-yonetim/demo-drawings/101-02_zemin_kat_plani.svg',
);
assert.equal(
  resolveDrawingAssetUrl(
    'uploads/live.webp',
    { 'uploads/live.webp': 'https://cdn.example.com/live.webp' },
    '/santiye-proje-yonetim/',
  ),
  'https://cdn.example.com/live.webp',
);

// 14. Drawing Hotspot Clamping & Zero-Deletion mergeProjectDrawings
assert.equal(clampHotspotPercent(-12), 0.5);
assert.equal(clampHotspotPercent(108), 99.5);
assert.equal(clampHotspotPercent(Number.NaN), 50);
assert.equal(clampHotspotPercent(42.3456), 42.35);
assert.equal(mergeProjectDrawings, mergeProjectDrawingsFromStateMerge);

const existingSheetA = {
  id: 'sheet-mim-101-01',
  code: 'MIM-101-01',
  title: 'Bodrum Mimari Plan',
  floor: '-01 FFL',
  discipline: 'Mimari',
  revision: 'C01',
  updatedAt: '2026-12-10T10:00:00Z',
  storagePath: 'proje-001/v1/MIM-101-01.webp',
  thumbStoragePath: 'proje-001/v1/MIM-101-01_thumb.webp',
  width: 3200,
  height: 2261,
  fileSizeKb: 431,
  sourcePdfName: 'S407-C01.pdf',
  sourcePageNumber: 1,
  driveUrl: 'https://drive.google.com/file/d/older-c01/view',
  roomHotspots: [
    {
      roomCode: 'prj/101/001',
      xPercent: 73.8,
      yPercent: 84.67,
      roomName: 'ISLAK ÜRETİM',
    },
  ],
  pins: [
    {
      id: 'pin-existing-1',
      xPercent: 45,
      yPercent: 52,
      title: 'Gider kotu kontrolü',
      note: 'İlk saha tespiti',
      category: 'Saha Notu',
      roomCode: 'PRJ/101/001',
      author: 'saha',
      createdAt: '2026-12-10T11:00:00Z',
      updatedAt: '2026-12-10T11:00:00Z',
      resolved: false,
      resolvedAt: null,
    },
  ],
  revisions: [
    {
      revision: 'C01',
      storagePath: 'proje-001/v1/MIM-101-01.webp',
      thumbStoragePath: 'proje-001/v1/MIM-101-01_thumb.webp',
      width: 3200,
      height: 2261,
      fileSizeKb: 431,
      sourcePdfName: 'S407-C01.pdf',
      sourcePageNumber: 1,
      driveUrl: 'https://drive.google.com/file/d/older-c01/view',
      uploadedBy: 'Sistem',
      uploadedAt: '2026-12-10T10:00:00Z',
    },
  ],
};

const existingSheetB = {
  ...existingSheetA,
  id: 'sheet-mim-101-02',
  code: 'MIM-101-02',
  title: 'Zemin Mimari Plan',
  floor: '00 FFL',
  storagePath: 'proje-001/v1/MIM-101-02.webp',
  thumbStoragePath: 'proje-001/v1/MIM-101-02_thumb.webp',
  roomHotspots: [{ roomCode: 'PRJ/102/001', xPercent: 47.87, yPercent: 47.24 }],
  pins: [],
  revisions: [
    {
      revision: 'C01',
      storagePath: 'proje-001/v1/MIM-101-02.webp',
      uploadedBy: 'Sistem',
      uploadedAt: '2026-12-10T10:00:00Z',
    },
  ],
};

const uploadedRevisionC02 = {
  id: 'sheet-mim-101-01',
  code: 'mim-101-01',
  title: 'Bodrum Mimari Plan (Rev C02)',
  floor: '-01 FFL',
  discipline: 'Mimari',
  revision: 'C02',
  updatedAt: '2026-12-14T15:00:00Z',
  storagePath: 'uploads/MIM-101-01/C02_20261214_p1.webp',
  thumbStoragePath: 'uploads/MIM-101-01/C02_20261214_p1_thumb.webp',
  width: 3200,
  height: 2261,
  fileSizeKb: 410,
  sourcePdfName: 'S407-C02.pdf',
  sourcePageNumber: 1,
  roomHotspots: [
    {
      roomCode: 'PRJ/201/001',
      xPercent: 65.26,
      yPercent: 72.53,
      roomName: 'AMBALAJ HOLÜ',
    },
  ],
  pins: [
    {
      id: 'pin-existing-1',
      xPercent: 45,
      yPercent: 52,
      title: 'Gider kotu kontrolü',
      category: 'Saha Notu',
      author: 'saha',
      createdAt: '2026-12-10T11:00:00Z',
      updatedAt: '2026-12-14T14:30:00Z',
      resolved: true,
      resolvedBy: 'saha',
      resolvedAt: '2026-12-14T14:30:00Z',
    },
    {
      id: 'pin-new-2',
      xPercent: 180,
      yPercent: -5,
      title: 'Yeni şaft geçişi notu',
      category: 'Çakışma',
      author: 'mekanik',
      createdAt: '2026-12-14T15:05:00Z',
      resolved: false,
      resolvedAt: null,
    },
  ],
  revisions: [
    {
      revision: 'C02',
      storagePath: 'uploads/MIM-101-01/C02_20261214_p1.webp',
      thumbStoragePath: 'uploads/MIM-101-01/C02_20261214_p1_thumb.webp',
      width: 3200,
      height: 2261,
      fileSizeKb: 410,
      sourcePdfName: 'S407-C02.pdf',
      sourcePageNumber: 1,
      uploadedBy: 'saha',
      uploadedAt: '2026-12-14T15:00:00Z',
    },
  ],
};

const mergedDrawings = mergeProjectDrawings(
  [uploadedRevisionC02],
  [existingSheetA, existingSheetB],
);
assert.equal(
  mergedDrawings.length,
  2,
  'Untouched existing sheets must be preserved',
);
const mergedMim101 = mergedDrawings.find(
  (s) => s.code.toUpperCase() === 'MIM-101-01',
);
assert.ok(mergedMim101);
assert.equal(mergedMim101.revision, 'C02');
assert.equal(
  mergedMim101.revisions.length,
  2,
  'Older revisions must remain preserved',
);
assert.equal(mergedMim101.revisions[0].revision, 'C02');
assert.equal(mergedMim101.revisions[1].revision, 'C01');
assert.equal(
  mergedMim101.roomHotspots.length,
  2,
  'Existing & new hotspots must union cleanly',
);
assert.equal(mergedMim101.pins.length, 2, 'All field pins must be preserved');
const resolvedPin1 = mergedMim101.pins.find((p) => p.id === 'pin-existing-1');
assert.equal(resolvedPin1?.resolved, true);
assert.equal(resolvedPin1?.note, 'İlk saha tespiti');
const clampedNewPin = mergedMim101.pins.find((p) => p.id === 'pin-new-2');
assert.equal(clampedNewPin?.xPercent, 99.5);
assert.equal(clampedNewPin?.yPercent, 0.5);

// 15. BOQ Progress across 8-room sample catalog & XLSX export
const expectedTotalCatalogArea =
  Math.round(
    SAMPLE_ROOM_SEEDS.reduce((sum, seed) => sum + (seed.areaSqm ?? 0), 0) * 10,
  ) / 10;
const boqCatalogSummary = computeBoqProgress(allSampleRooms);
assert.equal(boqCatalogSummary.totalRooms, 8);
assert.equal(boqCatalogSummary.totalAreaSqm, expectedTotalCatalogArea);
assert.equal(boqCatalogSummary.trades.length, 9);
assert.deepEqual(
  boqCatalogSummary.trades.map((trade) => trade.id),
  [
    'wall_plaster',
    'screed_concrete',
    'waterproofing_insulation',
    'ceramic_floor',
    'hardened_concrete',
    'raised_floor_carpet',
    'cold_room_panel',
    'mep_overhead',
    'final_handover',
  ],
);
assert.equal(boqCatalogSummary.floors.length, 5);

const basementStorageRooms = allSampleRooms.filter(
  (room) => room.specs?.profile === 'basement-storage',
);
assert.ok(basementStorageRooms.length > 0);
const expectedBasementStorageArea =
  Math.round(
    basementStorageRooms.reduce((sum, room) => sum + (room.areaSqm ?? 0), 0) *
      10,
  ) / 10;
const basementStorageCompleted = structuredClone(basementStorageRooms);
basementStorageCompleted[0].checklist =
  basementStorageCompleted[0].checklist.map((item) =>
    item.code === '2.2' || item.code === '2.4' || item.code === '3.1'
      ? { ...item, status: 'Uygun' }
      : item,
  );
const basementStorageBoq = computeBoqProgress(basementStorageCompleted);
const basementHardenedTrade = basementStorageBoq.trades.find(
  (trade) => trade.id === 'hardened_concrete',
);
const basementCeramicTrade = basementStorageBoq.trades.find(
  (trade) => trade.id === 'ceramic_floor',
);
assert.ok(basementHardenedTrade);
assert.equal(basementHardenedTrade.roomCount, basementStorageRooms.length);
assert.equal(basementHardenedTrade.scopeAreaSqm, expectedBasementStorageArea);
assert.equal(
  basementHardenedTrade.completedSqm,
  Math.round((basementStorageCompleted[0].areaSqm ?? 0) * 10) / 10,
);
assert.equal(basementCeramicTrade?.roomCount, 0);
assert.equal(basementCeramicTrade?.scopeAreaSqm, 0);

const catalogHardenedTrade = boqCatalogSummary.trades.find(
  (trade) => trade.id === 'hardened_concrete',
);
assert.ok(
  (catalogHardenedTrade?.scopeAreaSqm ?? 0) >= expectedBasementStorageArea,
);
const bodrumBoqFloor = boqCatalogSummary.floors.find(
  (floor) => floor.floorKey === '-01 FFL',
);
assert.ok(
  (bodrumBoqFloor?.altFloorTotalSqm ?? 0) >= expectedBasementStorageArea,
);

const roofOfficeRooms = allSampleRooms.filter(
  (room) =>
    room.specs?.floorKey === '03 FFL' && room.specs?.profile === 'roof-office',
);
assert.ok(roofOfficeRooms.length > 0);
const expectedRoofOfficeArea =
  Math.round(
    roofOfficeRooms.reduce((sum, room) => sum + (room.areaSqm ?? 0), 0) * 10,
  ) / 10;
const roofOfficeCompleted = structuredClone(roofOfficeRooms);
roofOfficeCompleted[0].checklist = roofOfficeCompleted[0].checklist.map(
  (item) =>
    item.code === '2.3' || item.code === '2.4' || item.code === '3.1'
      ? { ...item, status: 'Uygun' }
      : item,
);
const roofOfficeBoq = computeBoqProgress(roofOfficeCompleted);
const raisedFloorTrade = roofOfficeBoq.trades.find(
  (trade) => trade.id === 'raised_floor_carpet',
);
assert.ok(raisedFloorTrade);
assert.equal(raisedFloorTrade.roomCount, roofOfficeRooms.length);
assert.equal(raisedFloorTrade.scopeAreaSqm, expectedRoofOfficeArea);
assert.equal(
  raisedFloorTrade.completedSqm,
  Math.round((roofOfficeCompleted[0].areaSqm ?? 0) * 10) / 10,
);
const roofBoqFloor = boqCatalogSummary.floors.find(
  (floor) => floor.floorKey === '03 FFL',
);
assert.ok((roofBoqFloor?.altFloorTotalSqm ?? 0) >= expectedRoofOfficeArea);

const ceramicCatalogRooms = allSampleRooms.filter((room) => {
  const profile = room.specs?.profile ?? '';
  const floorFinish = room.specs?.floorFinish ?? '';
  return (
    profile === 'wet-production' ||
    profile === 'cooking-bakery' ||
    profile === 'cold-room' ||
    profile === 'dry-production' ||
    profile === 'social-wet' ||
    /seramik/i.test(floorFinish)
  );
});
assert.ok(ceramicCatalogRooms.length > 0);
const expectedCeramicArea =
  Math.round(
    ceramicCatalogRooms.reduce((sum, room) => sum + (room.areaSqm ?? 0), 0) *
      10,
  ) / 10;
const catalogCeramicTrade = boqCatalogSummary.trades.find(
  (trade) => trade.id === 'ceramic_floor',
);
assert.equal(catalogCeramicTrade?.roomCount, ceramicCatalogRooms.length);
assert.equal(catalogCeramicTrade?.scopeAreaSqm, expectedCeramicArea);
assert.equal(boqCatalogSummary.ceramicTotalSqm, expectedCeramicArea);

const ceramicSample = structuredClone(ceramicCatalogRooms[0]);
ceramicSample.checklist = ceramicSample.checklist.map((item) =>
  item.code === '3.1' ? { ...item, status: 'Uygun' } : item,
);
const ceramicSampleBoq = computeBoqProgress([ceramicSample]);
assert.equal(
  ceramicSampleBoq.ceramicCompletedSqm,
  Math.round((ceramicSample.areaSqm ?? 0) * 10) / 10,
);

const boqWorkbookSheets = buildBoqWorkbookSheets(
  boqCatalogSummary,
  'Örnek Şantiye',
);
assert.equal(boqWorkbookSheets.length, 3);
assert.deepEqual(
  boqWorkbookSheets.map((sheet) => sheet.name),
  ['Hakedis_Ozeti', 'Taseron_Is_Paketleri', 'Kat_Bazli_Metraj'],
);
const boqXlsxBytes = buildXlsxBytes(boqWorkbookSheets);
assert.equal(boqXlsxBytes[0], 0x50);
assert.equal(boqXlsxBytes[1], 0x4b);
assert.equal(boqXlsxBytes[2], 0x03);
assert.equal(boqXlsxBytes[3], 0x04);
const boqXlsxAscii = Buffer.from(boqXlsxBytes).toString('utf8');
assert.ok(boqXlsxAscii.includes('Hakedis_Ozeti'));
assert.ok(boqXlsxAscii.includes('Taseron_Is_Paketleri'));
assert.ok(boqXlsxAscii.includes('Kat_Bazli_Metraj'));
const boqWhatsApp = formatBoqWhatsAppSummary(
  boqCatalogSummary,
  'Örnek Şantiye',
);
assert.ok(boqWhatsApp.includes('Örnek Şantiye'));
assert.ok(boqWhatsApp.includes('9 İş Paketi Hakediş Durumu'));

// 16. My Field Desk Summary (mekanik_koordinator vs isveren)
const roomConflict = structuredClone(allSampleRooms[0]);
roomConflict.checklist = roomConflict.checklist.map((item) =>
  item.phase === 1 ? { ...item, status: 'Uygun' } : item,
);
roomConflict.handovers[0].disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Saha Koordinatörü',
    approverEmail: 'saha@example.com',
    updatedAt: '2026-12-13T10:00:00Z',
    note: 'Saha uygun',
    photos: [],
  },
  {
    role: 'mechanical_coordinator',
    decision: 'Red / Çakışma',
    approverName: 'Mekanik Koordinatör',
    approverEmail: 'mekanik@example.com',
    updatedAt: '2026-12-13T11:00:00Z',
    note: 'Süzgeç kotu çakışması',
    photos: [],
  },
];

const roomReadyForMech = structuredClone(allSampleRooms[1]);
roomReadyForMech.checklist = roomReadyForMech.checklist.map((item) =>
  item.phase === 1 ? { ...item, status: 'Uygun' } : item,
);
roomReadyForMech.handovers[0].disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Saha Koordinatörü',
    approverEmail: 'saha@example.com',
    updatedAt: '2026-12-13T12:00:00Z',
    note: 'Saha uygun',
    photos: [],
  },
];

const roomSignedByMech = structuredClone(allSampleRooms[2]);
roomSignedByMech.checklist = roomSignedByMech.checklist.map((item) =>
  item.phase === 1 ? { ...item, status: 'Uygun' } : item,
);
roomSignedByMech.handovers[0].disciplineApprovals = [
  {
    role: 'mechanical_coordinator',
    decision: 'Onaylandı',
    approverName: 'Mekanik Koordinatör',
    approverEmail: 'mekanik@example.com',
    updatedAt: '2026-12-13T13:00:00Z',
    note: 'Mekanik tamam',
    photos: [],
  },
];

const roomDelivered = structuredClone(allSampleRooms[3]);
roomDelivered.checklist = roomDelivered.checklist.map((item) => ({
  ...item,
  status: 'Uygun',
}));
roomDelivered.handovers[3].decision = 'Kesin Teslim';
roomDelivered.handovers[3].disciplineApprovals = [
  {
    role: 'site_coordinator',
    decision: 'Onaylandı',
    approverName: 'Saha Koordinatörü',
    approverEmail: 'saha@example.com',
    updatedAt: '2026-12-12T09:00:00Z',
    note: 'Uygun',
    photos: [],
  },
  {
    role: 'mechanical_coordinator',
    decision: 'Onaylandı',
    approverName: 'Mekanik Koordinatör',
    approverEmail: 'mekanik@example.com',
    updatedAt: '2026-12-12T09:10:00Z',
    note: 'Uygun',
    photos: [],
  },
  {
    role: 'project_manager',
    decision: 'Onaylandı',
    approverName: 'Proje Yöneticisi',
    approverEmail: 'pm@example.com',
    updatedAt: '2026-12-12T09:20:00Z',
    note: 'Kesin teslim uygun',
    photos: [],
  },
];

const deskRooms = [
  roomReadyForMech,
  roomSignedByMech,
  roomDelivered,
  roomConflict,
];

const deskActiveMechSheet = {
  ...existingSheetA,
  id: 'sheet-hvac-201',
  code: 'HVAC-201-01',
  title: 'Zemin Kat Havalandırma Planı',
  floor: '00 FFL',
  discipline: 'Mekanik & HVAC',
  isArchived: false,
};
const deskArchivedMechSheet = {
  ...existingSheetA,
  id: 'sheet-hvac-archived',
  code: 'HVAC-OLD-01',
  title: 'Eski Havalandırma Arşivi',
  floor: '00 FFL',
  discipline: 'Mekanik & HVAC',
  isArchived: true,
};
const deskActiveArchSheet = {
  ...existingSheetB,
  id: 'sheet-mim-active',
  code: 'MIM-101-02',
  discipline: 'Mimari',
  isArchived: false,
};

const mekanikProfile = {
  authorized: true,
  isAdmin: false,
  email: 'mekanik@example.com',
  label: 'Mert Kaya',
  roleKey: 'mekanik_koordinator',
  roleTitle: 'Mekanik Koordinatör',
  disciplineRole: 'mechanical_coordinator',
};
const isverenProfile = {
  authorized: true,
  isAdmin: false,
  email: 'isveren@example.com',
  label: 'İşveren Temsilcisi',
  roleKey: 'isveren',
  roleTitle: 'İşveren / İşveren Temsilcisi',
  disciplineRole: 'client',
};

assert.equal(
  resolveApprovalRoleForProfile(mekanikProfile),
  'mechanical_coordinator',
);
assert.equal(resolveApprovalRoleForProfile(isverenProfile), 'client');

const mechDesk = buildMyFieldDeskSummary({
  profile: mekanikProfile,
  actorName: 'Mert Kaya',
  actorEmail: 'mekanik@example.com',
  rooms: deskRooms,
  confirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  sheets: [deskActiveArchSheet, deskArchivedMechSheet, deskActiveMechSheet],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
});

assert.equal(mechDesk.approvalRole, 'mechanical_coordinator');
assert.equal(mechDesk.isAdminOrGeneral, false);
assert.equal(
  mechDesk.pendingRoomApprovals[0]?.roomCode,
  roomConflict.code,
  'Conflict rooms must prioritize to the top of pending approvals',
);
assert.equal(mechDesk.pendingRoomApprovals[0]?.hasConflict, true);
assert.ok(
  mechDesk.pendingRoomApprovals.some(
    (item) => item.roomCode === roomReadyForMech.code,
  ),
);
assert.equal(
  mechDesk.pendingRoomApprovals.some(
    (item) => item.roomCode === roomSignedByMech.code,
  ),
  false,
);
assert.equal(
  mechDesk.pendingRoomApprovals.some(
    (item) => item.roomCode === roomDelivered.code,
  ),
  false,
);
assert.ok(
  mechDesk.myOpenKanbanIssues.some(
    (entry) => entry.disciplineKey === 'Mekanik & HVAC',
  ),
);
assert.ok(
  mechDesk.myOpenKanbanIssues.some(
    (entry) => entry.disciplineKey === 'Sıhhi Tesisat & Altyapı',
  ),
);
assert.equal(
  mechDesk.myOpenKanbanIssues.some((entry) => entry.item.code === 'ACL-001'),
  false,
  'Unrelated İnce İşler issue ACL-001 must be filtered out for mekanik_koordinator',
);
assert.equal(
  mechDesk.myOpenKanbanIssues.some((entry) => entry.item.code === 'SH-004'),
  false,
  'Unrelated IT & Satın Alma issue SH-004 must be filtered out for mekanik_koordinator',
);
assert.equal(
  mechDesk.recommendedSheets.some(
    (sheet) => sheet.id === deskArchivedMechSheet.id,
  ),
  false,
  'Archived sheets must be excluded from recommendedSheets',
);
assert.equal(mechDesk.recommendedSheets[0]?.code, 'HVAC-201-01');
assert.equal(mechDesk.recommendedSheets[0]?.isDisciplineMatch, true);
assert.equal(
  mechDesk.recommendedSheets.find((s) => s.code === 'MIM-101-02')
    ?.isDisciplineMatch,
  false,
);

const isverenDesk = buildMyFieldDeskSummary({
  profile: isverenProfile,
  actorName: 'İşveren Temsilcisi',
  actorEmail: 'isveren@example.com',
  rooms: deskRooms,
  confirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  sheets: [deskActiveArchSheet, deskArchivedMechSheet, deskActiveMechSheet],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
});

assert.equal(isverenDesk.approvalRole, 'client');
assert.ok(
  isverenDesk.myOpenKanbanIssues.some((entry) => entry.item.code === 'SH-004'),
);
assert.equal(
  isverenDesk.myOpenKanbanIssues.some((entry) => entry.item.code === 'ACL-001'),
  false,
);
assert.equal(isverenDesk.clientExecutive.totalRooms, 4);
assert.equal(isverenDesk.clientExecutive.deliveredRooms, 1);
assert.equal(
  isverenDesk.clientExecutive.deliveredAreaSqm,
  Math.round((roomDelivered.areaSqm ?? 0) * 10) / 10,
);
assert.equal(isverenDesk.clientExecutive.conflictRoomsCount, 1);
assert.equal(isverenDesk.clientExecutive.pendingClientApprovalCount, 3);
assert.equal(isverenDesk.clientExecutive.floorSummaries.length, 5);
assert.ok(
  isverenDesk.clientExecutive.criticalProcurementPackages.some(
    (pkg) => pkg.code === 'TED-001',
  ),
);
assert.equal(
  isverenDesk.clientExecutive.criticalProcurementPackages.some(
    (pkg) => pkg.code === 'TED-005',
  ),
  false,
);

// 17. Daily Digest Engine (deterministic referenceDate '2026-12-14') & Webhook Payload
const overdueKanbanItem = {
  code: 'SH-901',
  subject: 'Gecikmiş saha şaft kapatma teyidi',
  discipline: 'Kaba İnşaat',
  owner: 'Şantiye Şefi',
  dueDate: '2026-12-12',
  status: 'Açık',
  source: serializeIssueSource({
    floor: '1. Kat',
    priority: 'Normal',
    stage: 'todo',
    origin: 'Test',
  }),
  decision: '',
  closingDocument: '',
};
const within48hNormalKanbanItem = {
  code: 'SH-902',
  subject: '48 saat içinde teslim edilecek kapı rölevesi',
  discipline: 'İnce İşler',
  owner: 'Mimari Ekip',
  dueDate: '2026-12-16',
  status: 'Açık',
  source: serializeIssueSource({
    floor: 'Zemin Kat',
    priority: 'Normal',
    stage: 'in_progress',
    origin: 'Test',
  }),
  decision: '',
  closingDocument: '',
};

const digestResult = buildDailyDigest({
  referenceDate: '2026-12-14',
  rooms: [roomConflict, roomReadyForMech, roomDelivered],
  confirmations: [
    ...SAMPLE_FIELD_ISSUES_CATALOG,
    overdueKanbanItem,
    within48hNormalKanbanItem,
  ],
  procurement: [...DEFAULT_PROCUREMENT_PACKAGES],
  tasks: [
    baseTask({
      code: 'DLY-001',
      name: 'Gecikmiş çelik montaj işi',
      status: 'Devam Ediyor',
      priority: 'Kritik',
      delayDays: 7,
      endDate: '2026-12-12',
    }),
  ],
  editors: [
    {
      email: 'pm@example.com',
      label: 'Proje Yöneticisi',
      isAdmin: true,
      createdAt: '2026-12-01T00:00:00Z',
      roleKey: 'proje_muduru',
      roleTitle: 'Proje Müdürü',
      disciplineRole: 'project_manager',
    },
    {
      email: 'isveren@example.com',
      label: 'İşveren',
      isAdmin: false,
      createdAt: '2026-12-01T00:00:00Z',
      roleKey: 'isveren',
      roleTitle: 'İşveren',
      disciplineRole: 'client',
    },
    {
      email: 'mekanik@example.com',
      label: 'Mekanik Koordinatör',
      isAdmin: false,
      createdAt: '2026-12-01T00:00:00Z',
      roleKey: 'mekanik_koordinator',
      roleTitle: 'Mekanik Koordinatör',
      disciplineRole: 'mechanical_coordinator',
    },
  ],
});

assert.equal(digestResult.generatedDate, '2026-12-14');
const overdueDigestItem = digestResult.items.find(
  (item) => item.id === 'kanban-SH-901',
);
assert.equal(overdueDigestItem?.severity, 'critical');
assert.equal(overdueDigestItem?.daysRemaining, -2);
const due48hDigestItem = digestResult.items.find(
  (item) => item.id === 'kanban-SH-902',
);
assert.equal(due48hDigestItem?.severity, 'critical');
assert.equal(due48hDigestItem?.daysRemaining, 2);
const acl002DigestItem = digestResult.items.find(
  (item) => item.id === 'kanban-ACL-002',
);
assert.ok(acl002DigestItem && acl002DigestItem.daysRemaining < 0);

for (const tedCode of ['TED-001', 'TED-002']) {
  const procItem = digestResult.items.find(
    (item) => item.id === `proc-${tedCode}`,
  );
  assert.ok(procItem, `Expected procurement alert for ${tedCode}`);
  assert.equal(procItem.category, 'procurement_risk');
  assert.equal(procItem.severity, 'critical');
  assert.ok(procItem.targetRoleKeys.includes('tedarik_ihale'));
  assert.ok(procItem.targetRoleKeys.includes('proje_muduru'));
  if (tedCode === 'TED-001') {
    assert.ok(procItem.targetRoleKeys.includes('isveren'));
  }
}
const ted003Item = digestResult.items.find(
  (item) => item.id === 'proc-TED-003',
);
assert.ok(ted003Item);
assert.equal(ted003Item.category, 'procurement_risk');
assert.equal(ted003Item.severity, 'warning');
assert.ok(ted003Item.targetRoleKeys.includes('tedarik_ihale'));

const roomConflictDigestItem = digestResult.items.find(
  (item) => item.id === `room-conflict-${roomConflict.code}`,
);
assert.equal(roomConflictDigestItem?.severity, 'critical');
assert.equal(roomConflictDigestItem?.roomCode, roomConflict.code);

const roomQuorumDigestItem = digestResult.items.find(
  (item) => item.id === `room-quorum-${roomReadyForMech.code}`,
);
assert.equal(roomQuorumDigestItem?.severity, 'warning');
assert.equal(roomQuorumDigestItem?.roomCode, roomReadyForMech.code);

assert.equal(digestResult.stats.roomConflictCount, 1);
assert.equal(digestResult.stats.roomQuorumCount, 1);
assert.ok(digestResult.stats.delayedTasksTotalCount >= 1);

const isverenDigestGroup = digestResult.roleGroups.find(
  (group) => group.roleKey === 'isveren',
);
assert.equal(isverenDigestGroup?.emails.length, 1);
assert.ok((isverenDigestGroup?.criticalCount ?? 0) >= 1);

const normalizedCfg = normalizeWebhookConfig({
  enabled: true,
  webhookUrl: '  https://hooks.slack.com/services/T000/B000/XXX  ',
  autoDailySend: true,
  lastSentDate: '2026-12-14',
});
assert.equal(normalizedCfg.enabled, true);
assert.equal(
  normalizedCfg.webhookUrl,
  'https://hooks.slack.com/services/T000/B000/XXX',
);
assert.equal(normalizedCfg.lastSentDate, '2026-12-14');
assert.equal(
  normalizeWebhookConfig({ lastSentDate: 'invalid' }).lastSentDate,
  null,
);

const webhookPayload = buildDailyWebhookPayload(digestResult, 'Örnek Şantiye');
assert.equal(webhookPayload.projectName, 'Örnek Şantiye');
assert.equal(webhookPayload.generatedDate, '2026-12-14');
assert.equal(webhookPayload.summary.criticalCount, digestResult.criticalCount);
assert.equal(webhookPayload.summary.warningCount, digestResult.warningCount);
assert.ok(
  webhookPayload.topAlerts.length > 0 && webhookPayload.topAlerts.length <= 15,
);
assert.equal(webhookPayload.roleSummaries.length, 5);
assert.ok(webhookPayload.text.includes('Örnek Şantiye'));

// 18. Drawing Helpers: findNearestRoomHotspot, PDF text extraction, legacy detection & lossless photo/link merge
const sampleHotspots = [
  {
    roomCode: 'PRJ/101/001',
    xPercent: 20,
    yPercent: 30,
    roomName: 'ISLAK ÜRETİM',
  },
  {
    roomCode: 'PRJ/102/001',
    xPercent: 75,
    yPercent: 80,
    roomName: 'PİŞİRME HATTI',
  },
];
assert.equal(
  findNearestRoomHotspot(sampleHotspots, 23, 34)?.roomCode,
  'PRJ/101/001',
);
assert.equal(findNearestRoomHotspot(sampleHotspots, 50, 50), null);
assert.equal(findNearestRoomHotspot([], 20, 30), null);
assert.equal(findNearestRoomHotspot(sampleHotspots, Number.NaN, 30), null);

const pdfExtraction = extractMetadataAndHotspotsFromPdfTextItems(
  [
    { str: 'PRJ/101/001', transform: [1, 0, 0, 1, 350, 400] },
    { str: 'PRJ/201/', transform: [1, 0, 0, 1, 500, 300] },
    { str: '001', transform: [1, 0, 0, 1, 520, 300] },
    { str: 'M-101', transform: [1, 0, 0, 1, 250, 450] },
    { str: 'HVAC-201-02', transform: [1, 0, 0, 1, 820, 90] },
    {
      str: '2. KAT (02 FFL) HAVALANDIRMA PLANI',
      transform: [1, 0, 0, 1, 820, 60],
    },
    { str: 'REV.03', transform: [1, 0, 0, 1, 820, 30] },
  ],
  1000,
  800,
);
assert.ok(
  pdfExtraction.extractedHotspots.some((h) => h.roomCode === 'PRJ/101/001'),
);
assert.ok(
  pdfExtraction.extractedHotspots.some((h) => h.roomCode === 'PRJ/201/001'),
);
assert.ok(pdfExtraction.extractedHotspots.some((h) => h.roomCode === 'M-101'));
assert.equal(pdfExtraction.detectedSheetCode, 'HVAC-201-02');
assert.equal(pdfExtraction.detectedRevision, 'Rev.03');
assert.equal(pdfExtraction.detectedFloor, '02 FFL');
assert.equal(pdfExtraction.detectedDiscipline, 'Mekanik & HVAC');
assert.equal(pdfExtraction.detectedTitle, '2. KAT (02 FFL) HAVALANDIRMA PLANI');

const syntheticLegacySheet = {
  ...existingSheetA,
  isArchived: true,
  sourceTag: 'Drive Arşiv Seti',
};
assert.equal(isLegacyDriveSeedSheet(syntheticLegacySheet), true);
assert.equal(
  isLegacyDriveSeedSheet({
    ...syntheticLegacySheet,
    isArchived: true,
    sourceTag: 'Drive Arşiv Seti',
    storagePath: 'uploads/custom.webp',
    updatedAt: '2026-12-15T10:00:00Z',
  }),
  true,
);
assert.equal(
  isLegacyDriveSeedSheet({
    ...existingSheetA,
    isArchived: false,
    sourceTag: 'Revit Güncel Set',
    storagePath: 'uploads/MIM-101-01/Rev02.webp',
    updatedAt: '2026-12-15T10:00:00Z',
  }),
  false,
);

const richPinSheetPrimary = {
  ...existingSheetA,
  isArchived: true,
  sourceTag: 'Drive Arşiv Seti',
  updatedAt: '2026-12-15T10:00:00Z',
  pins: [
    {
      id: 'pin-rich-1',
      xPercent: 32,
      yPercent: 48,
      title: 'DKP kanal kotu',
      note: 'Fotoğraflı tespit',
      category: 'Çakışma',
      roomCode: 'PRJ/101/001',
      author: 'saha',
      createdAt: '2026-12-14T10:00:00Z',
      updatedAt: '2026-12-14T10:00:00Z',
      resolved: false,
      resolvedAt: null,
      linkedKanbanCode: 'SH-001',
      photos: [
        {
          id: 'pin-ph-1',
          dataUrl: 'data:image/jpeg;base64,AAA',
          caption: 'Saha fotoğrafı',
          addedBy: 'saha',
          addedAt: '2026-12-14T10:00:00Z',
          driveStatus: 'local',
        },
      ],
    },
  ],
};
const richPinSheetSecondary = {
  ...existingSheetA,
  updatedAt: '2026-12-14T09:00:00Z',
  pins: [
    {
      id: 'pin-rich-1',
      xPercent: 32,
      yPercent: 48,
      title: 'DKP kanal kotu',
      category: 'Çakışma',
      roomCode: 'PRJ/101/001',
      author: 'saha',
      createdAt: '2026-12-14T10:00:00Z',
      updatedAt: '2026-12-14T10:00:00Z',
      resolved: false,
      resolvedAt: null,
      linkedPunchId: 'punch-pin-99',
      photos: [
        {
          id: 'pin-ph-1',
          dataUrl: 'data:image/jpeg;base64,AAA',
          caption: 'Saha fotoğrafı',
          addedBy: 'saha',
          addedAt: '2026-12-14T10:00:00Z',
          driveStatus: 'synced',
          driveUrl: 'https://drive.google.com/file/d/pinphoto1/view',
        },
      ],
    },
  ],
};
const mergedRichSheets = mergeProjectDrawings(
  [richPinSheetPrimary],
  [richPinSheetSecondary],
);
const mergedRichSheet = mergedRichSheets.find(
  (sheet) => sheet.code === 'MIM-101-01',
);
assert.ok(mergedRichSheet);
assert.equal(mergedRichSheet.isArchived, true);
assert.equal(mergedRichSheet.sourceTag, 'Drive Arşiv Seti');
const mergedRichPin = mergedRichSheet.pins.find((p) => p.id === 'pin-rich-1');
assert.ok(mergedRichPin);
assert.equal(mergedRichPin.linkedKanbanCode, 'SH-001');
assert.equal(mergedRichPin.linkedPunchId, 'punch-pin-99');
assert.equal(mergedRichPin.photos?.length, 1);
assert.equal(mergedRichPin.photos?.[0]?.driveStatus, 'synced');
assert.equal(
  mergedRichPin.photos?.[0]?.driveUrl,
  'https://drive.google.com/file/d/pinphoto1/view',
);

// 19. Revit Category Inference, Code Ordering & PM Fast-Track Handover
assert.equal(REVIT_MAIN_CATEGORIES.length, 3);
assert.ok(compareDrawingSheetCodes('101-01', '101-02') < 0);

assert.deepEqual(inferRevitSheetGrouping('000-01'), {
  mainCategory: '0_KEY PLANS',
  subCategory: '000_CIRCULATION DIAGRAM',
});
assert.deepEqual(inferRevitSheetGrouping('008-01'), {
  mainCategory: '0_KEY PLANS',
  subCategory: '008_KITCHEN DIAGRAM',
});
assert.deepEqual(inferRevitSheetGrouping('101-01'), {
  mainCategory: '1_UP',
  subCategory: '101_FLOOR PLANS',
});
assert.deepEqual(inferRevitSheetGrouping('303-01'), {
  mainCategory: '3_DETAILS',
  subCategory: '303_STAIR PLANS',
});
assert.deepEqual(inferRevitSheetGrouping('MIM-101-01'), {
  mainCategory: '1_UP',
  subCategory: '101_FLOOR PLANS',
});
assert.deepEqual(inferRevitSheetGrouping('RCP-104-02'), {
  mainCategory: '1_UP',
  subCategory: '104_CEILING PLANS',
});
assert.deepEqual(inferRevitSheetGrouping('MUT-008-05'), {
  mainCategory: '0_KEY PLANS',
  subCategory: '008_KITCHEN DIAGRAM',
});

assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: true,
    isAdmin: false,
    roleKey: 'proje_muduru',
    disciplineRole: 'project_manager',
    actorEmail: 'pm@example.com',
  }),
  true,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: true,
    isAdmin: false,
    roleKey: 'diger',
    disciplineRole: 'project_manager',
    actorEmail: 'pm2@example.com',
  }),
  true,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: true,
    isAdmin: true,
    roleKey: 'diger',
    disciplineRole: null,
    actorEmail: 'admin@example.com',
  }),
  true,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: false,
    canEdit: true,
    isAdmin: false,
    roleKey: 'saha_koordinatoru',
    disciplineRole: 'site_coordinator',
    actorEmail: 'saha@example.com',
  }),
  true,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: true,
    isAdmin: false,
    roleKey: 'saha_koordinatoru',
    disciplineRole: 'site_coordinator',
    actorEmail: 'saha@example.com',
  }),
  false,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: true,
    isAdmin: false,
    roleKey: 'isveren',
    disciplineRole: 'client',
    actorEmail: 'isveren@example.com',
  }),
  false,
);
assert.equal(
  canActorFastTrackHandover({
    isLive: true,
    canEdit: false,
    isAdmin: true,
    roleKey: 'proje_muduru',
    disciplineRole: 'project_manager',
    actorEmail: 'pm@example.com',
  }),
  false,
);

const fastTrackRoomBase = structuredClone(allSampleRooms[4]);
const fastTrackStage0 = {
  ...fastTrackRoomBase.handovers[0],
  pmFastTrack: true,
  pmFastTrackBy: 'Proje Yöneticisi',
  pmFastTrackEmail: 'pm@example.com',
  pmFastTrackAt: '2026-12-15T05:30:00Z',
  pmFastTrackNote: 'PY hızlı geçiş onayı',
  disciplineApprovals: [],
};
const fastTrackZeroSignerAnalysis = analyzeStageApprovals(fastTrackStage0);
assert.equal(fastTrackZeroSignerAnalysis.distinctApproverCount, 0);
assert.equal(fastTrackZeroSignerAnalysis.quorumMet, true);
assert.equal(fastTrackZeroSignerAnalysis.pmFastTrack, true);
assert.equal(fastTrackZeroSignerAnalysis.pmFastTrackBy, 'Proje Yöneticisi');

const fastTrackStage1 = {
  ...fastTrackStage0,
  disciplineApprovals: [
    {
      role: 'project_manager',
      decision: 'Onaylandı',
      approverName: 'Proje Yöneticisi',
      approverEmail: 'pm@example.com',
      updatedAt: '2026-12-15T05:30:00Z',
      note: 'Onay',
      photos: [],
    },
  ],
};
const fastTrackOneSignerAnalysis = analyzeStageApprovals(fastTrackStage1);
assert.equal(fastTrackOneSignerAnalysis.distinctApproverCount, 1);
assert.equal(fastTrackOneSignerAnalysis.quorumMet, true);

assert.equal(
  canApproveHandover(fastTrackRoomBase, fastTrackStage0, {
    requireQuorum: true,
  }).allowed,
  true,
);
assert.equal(
  canApproveHandover(fastTrackRoomBase, fastTrackRoomBase.handovers[0], {
    requireQuorum: true,
    allowPmFastTrack: true,
  }).allowed,
  true,
);
assert.equal(
  canApproveHandover(fastTrackRoomBase, fastTrackRoomBase.handovers[0], {
    requireQuorum: true,
  }).allowed,
  false,
);

const fastTrackRejectedStage = {
  ...fastTrackStage1,
  disciplineApprovals: [
    ...fastTrackStage1.disciplineApprovals,
    {
      role: 'mechanical_coordinator',
      decision: 'Red / Çakışma',
      approverName: 'Mekanik Koordinatör',
      approverEmail: 'mekanik@example.com',
      updatedAt: '2026-12-15T05:31:00Z',
      note: 'Kanal kotu çakışması',
      photos: [],
    },
  ],
};
assert.equal(analyzeStageApprovals(fastTrackRejectedStage).quorumMet, false);
assert.equal(
  canApproveHandover(fastTrackRoomBase, fastTrackRejectedStage, {
    requireQuorum: true,
    allowPmFastTrack: true,
  }).allowed,
  false,
);

const fastTrackMissingItemRoom = structuredClone(fastTrackRoomBase);
fastTrackMissingItemRoom.checklist[0].status = 'Eksik';
assert.equal(
  canApproveHandover(fastTrackMissingItemRoom, fastTrackStage1, {
    requireQuorum: true,
    allowPmFastTrack: true,
  }).allowed,
  false,
);

const fastTrackOpenPunchRoom = structuredClone(fastTrackRoomBase);
fastTrackOpenPunchRoom.punchList.push({
  id: 'punch-ft-1',
  phase: 1,
  description: 'Açık saha eksiği',
  owner: 'Saha',
  dueDate: null,
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-12-15T05:32:00Z',
});
assert.equal(
  canApproveHandover(fastTrackOpenPunchRoom, fastTrackStage1, {
    requireQuorum: true,
    allowPmFastTrack: true,
  }).allowed,
  false,
);

const fastTrackConflictServerRoom = structuredClone(fastTrackRoomBase);
fastTrackConflictServerRoom.version = 5;
fastTrackConflictServerRoom.handovers[0] = {
  ...fastTrackConflictServerRoom.handovers[0],
  pmFastTrack: true,
  pmFastTrackBy: 'Eski Sunucu Onayı',
  pmFastTrackEmail: 'eski-pm@example.com',
  pmFastTrackAt: '2026-12-15T05:00:00Z',
  pmFastTrackNote: 'Sunucu notu',
};
const fastTrackConflictLocalDraft = structuredClone(fastTrackRoomBase);
fastTrackConflictLocalDraft.version = 4;
fastTrackConflictLocalDraft.handovers[0] = {
  ...fastTrackConflictLocalDraft.handovers[0],
  decision: 'Uygun',
  approver: 'Proje Yöneticisi (PY Hızlı Onay)',
  checkDate: '2026-12-15',
  pmFastTrack: true,
  pmFastTrackBy: 'Proje Yöneticisi',
  pmFastTrackEmail: 'pm@example.com',
  pmFastTrackAt: '2026-12-15T05:45:00Z',
  pmFastTrackNote:
    'Proje Yöneticisi yetkisiyle 3/3 onay beklenmeden faz geçişi verildi.',
};
const mergedFastTrackRoom = mergeRoomHandoverConflict(
  fastTrackConflictServerRoom,
  fastTrackConflictLocalDraft,
);
assert.equal(mergedFastTrackRoom.handovers[0].pmFastTrack, true);
assert.equal(
  mergedFastTrackRoom.handovers[0].pmFastTrackBy,
  'Proje Yöneticisi',
);
assert.equal(
  mergedFastTrackRoom.handovers[0].pmFastTrackEmail,
  'pm@example.com',
);
assert.equal(
  mergedFastTrackRoom.handovers[0].pmFastTrackAt,
  '2026-12-15T05:45:00Z',
);
assert.equal(
  mergedFastTrackRoom.handovers[0].pmFastTrackNote,
  'Proje Yöneticisi yetkisiyle 3/3 onay beklenmeden faz geçişi verildi.',
);

const fastTrackServerOnlyRoom = structuredClone(fastTrackConflictServerRoom);
const fastTrackLocalWithoutFast = structuredClone(fastTrackRoomBase);
const mergedServerFastRoom = mergeRoomHandoverConflict(
  fastTrackServerOnlyRoom,
  fastTrackLocalWithoutFast,
);
assert.equal(mergedServerFastRoom.handovers[0].pmFastTrack, true);
assert.equal(
  mergedServerFastRoom.handovers[0].pmFastTrackBy,
  'Eski Sunucu Onayı',
);
assert.equal(
  mergedServerFastRoom.handovers[0].pmFastTrackAt,
  '2026-12-15T05:00:00Z',
);

// ---------------------------------------------------------------------------
// Bidirectional Room Punch List <-> Kanban Synchronization tests
// ---------------------------------------------------------------------------
const syncTestRoom = createDefaultRoomHandover({
  code: 'PRJ/201/001',
  name: 'Islak Üretim Hazırlık',
  floor: 'Zemin Kat (00 FFL · ±0,00 m)',
  areaSqm: 125,
  profile: 'wet-production',
});
const syncPunchOpen = {
  id: 'punch-sync-001',
  phase: 2,
  description: 'Doğu duvarında gider eğimi ve su yalıtımı tamamlanacak',
  owner: 'Yalıtım Ekibi',
  dueDate: '2026-12-22',
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-12-16',
  photos: [
    {
      id: 'photo-sync-1',
      dataUrl: 'data:image/jpeg;base64,AA==',
      caption: 'Doğu duvar detayı',
      addedBy: 'Proje Yöneticisi',
      addedAt: '2026-12-16T09:00:00Z',
      driveUrl: 'https://drive.google.com/file/d/syncPhoto1/view',
      driveStatus: 'synced',
    },
  ],
};
const expectedFirstSyncCode = nextIssueCode(SAMPLE_FIELD_ISSUES_CATALOG, 'SH');
const createdKanbanFromPunch = buildKanbanConfirmationFromPunch({
  room: syncTestRoom,
  punch: syncPunchOpen,
  existingConfirmations: [...SAMPLE_FIELD_ISSUES_CATALOG],
  actorName: 'Proje Yöneticisi',
  dateStr: '16.12.2026',
});
assert.equal(createdKanbanFromPunch.code, expectedFirstSyncCode);
assert.equal(createdKanbanFromPunch.status, 'Açık');
assert.ok(createdKanbanFromPunch.subject.includes('PRJ/201/001'));
assert.ok(createdKanbanFromPunch.source.includes('Zemin Kat'));
assert.ok(
  createdKanbanFromPunch.source.includes(
    formatPunchLinkTag('PRJ/201/001', 'punch-sync-001'),
  ),
);
assert.ok(
  createdKanbanFromPunch.decision.includes(
    'https://drive.google.com/file/d/syncPhoto1/view',
  ),
);

const parsedLink = parsePunchLinkFromConfirmation(createdKanbanFromPunch);
assert.deepEqual(parsedLink, {
  roomCode: 'PRJ/201/001',
  punchId: 'punch-sync-001',
});

// Stage transition must preserve the Mahal Punch link tag cleanly
const movedToInProgress = transitionIssueStage(
  createdKanbanFromPunch,
  'in_progress',
);
assert.deepEqual(parsePunchLinkFromConfirmation(movedToInProgress), {
  roomCode: 'PRJ/201/001',
  punchId: 'punch-sync-001',
});

const linkedPunchItem = {
  ...syncPunchOpen,
  linkedKanbanCode: createdKanbanFromPunch.code,
};
const syncRoomWithLinkedPunch = {
  ...syncTestRoom,
  punchList: [linkedPunchItem],
};

// Lookup helpers work in both directions
assert.equal(
  findLinkedConfirmationForPunch(syncTestRoom.code, linkedPunchItem, [
    movedToInProgress,
  ])?.code,
  expectedFirstSyncCode,
);
assert.equal(
  findLinkedPunchForConfirmation(movedToInProgress, [syncRoomWithLinkedPunch])
    ?.punch.id,
  'punch-sync-001',
);

// Direction 1: Closing punch in Room -> produces Kanban close patch
const closeKanbanPatch = buildConfirmationPatchFromPunchUpdate({
  existingConfirmation: movedToInProgress,
  roomCode: syncTestRoom.code,
  punch: linkedPunchItem,
  patch: {
    status: 'Kapatıldı',
    closingNote: 'Lazerle eğim doğrulandı, yalıtım testi OK',
  },
  actorName: 'Proje Yöneticisi',
  dateStr: '16.12.2026',
});
assert.ok(closeKanbanPatch);
assert.equal(closeKanbanPatch.status, 'Kapatıldı');
assert.equal(closeKanbanPatch.closingDocument, 'PRJ/201/001 Punch');
assert.ok(
  closeKanbanPatch.decision?.includes(
    'Lazerle eğim doğrulandı, yalıtım testi OK',
  ),
);

// Re-applying same closed status returns null (loop prevention)
const closedKanbanCard = { ...movedToInProgress, ...closeKanbanPatch };
assert.equal(
  buildConfirmationPatchFromPunchUpdate({
    existingConfirmation: closedKanbanCard,
    roomCode: syncTestRoom.code,
    punch: { ...linkedPunchItem, status: 'Kapatıldı' },
    patch: { status: 'Kapatıldı' },
    actorName: 'Proje Yöneticisi',
  }),
  null,
);

// Direction 2: Reopening card in Kanban -> produces Room punch reopen patch
const reopenDecision = appendIssueNote(
  closedKanbanCard.decision,
  'Köşe dönüşünde tekrar rötuş gerekiyor.',
  'Saha Mühendisi',
  '16.12.2026',
);
const reopenPunchPatch = buildPunchPatchFromConfirmationUpdate({
  existingConfirmation: closedKanbanCard,
  patch: {
    status: 'Açık',
    decision: reopenDecision,
  },
  punch: {
    ...linkedPunchItem,
    status: 'Kapatıldı',
    closingNote: 'Lazerle eğim doğrulandı',
  },
});
assert.ok(reopenPunchPatch);
assert.equal(reopenPunchPatch.status, 'Açık');
assert.ok(
  reopenPunchPatch.closingNote?.includes(
    'Köşe dönüşünde tekrar rötuş gerekiyor.',
  ),
);

// Direction 2b: Closing card in Kanban -> closes open room punch with closing doc
const kanbanCloseDecision = appendIssueNote(
  movedToInProgress.decision,
  'Saha kontrolü sonrası kabul edildi.',
  'Elektrik Sorumlusu',
  '16.12.2026',
);
const closePunchPatchFromKanban = buildPunchPatchFromConfirmationUpdate({
  existingConfirmation: movedToInProgress,
  patch: {
    status: 'Kapatıldı',
    decision: kanbanCloseDecision,
    closingDocument: 'TUT-2026-12-16',
  },
  punch: linkedPunchItem,
});
assert.ok(closePunchPatchFromKanban);
assert.equal(closePunchPatchFromKanban.status, 'Kapatıldı');
assert.ok(closePunchPatchFromKanban.closingNote?.includes('TUT-2026-12-16'));

// Direction 3: Creating linked room punch from Kanban form
const createdPunchFromKanban = buildPunchFromKanbanConfirmation({
  confirmation: movedToInProgress,
  punchId: 'punch-from-kanban-1',
  createdAt: '2026-12-16',
});
assert.equal(createdPunchFromKanban.id, 'punch-from-kanban-1');
assert.equal(createdPunchFromKanban.linkedKanbanCode, expectedFirstSyncCode);
assert.equal(createdPunchFromKanban.status, 'Açık');

// Direction 4: Bulk sync only picks up unsynced OPEN room punches
const unlinkedOpenPunch = {
  id: 'punch-unlinked-open',
  phase: 3,
  description: 'Seramik derz dolgu eksikliği',
  owner: 'Seramik Ekibi',
  dueDate: null,
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-12-16',
  photos: [],
};
const unlinkedClosedPunch = {
  id: 'punch-unlinked-closed',
  phase: 1,
  description: 'Kapanmış kaba imalat eksiği',
  owner: 'Kaba Ekibi',
  dueDate: null,
  status: 'Kapatıldı',
  closingNote: 'Tamamlandı',
  createdAt: '2026-12-15',
  photos: [],
};
const bulkTestRoom = {
  ...syncTestRoom,
  punchList: [linkedPunchItem, unlinkedOpenPunch, unlinkedClosedPunch],
};
const unsyncedList = findUnsyncedOpenRoomPunches(
  [bulkTestRoom],
  [movedToInProgress],
);
assert.equal(unsyncedList.length, 1);
assert.equal(unsyncedList[0].punch.id, 'punch-unlinked-open');

const expectedSecondSyncCode = nextIssueCode(
  [...SAMPLE_FIELD_ISSUES_CATALOG, movedToInProgress],
  'SH',
);
const bulkSyncPlan = buildBulkKanbanSyncFromRooms({
  rooms: [bulkTestRoom],
  existingConfirmations: [...SAMPLE_FIELD_ISSUES_CATALOG, movedToInProgress],
  actorName: 'Proje Yöneticisi',
  dateStr: '16.12.2026',
});
assert.equal(bulkSyncPlan.newConfirmations.length, 1);
assert.equal(bulkSyncPlan.newConfirmations[0].code, expectedSecondSyncCode);
assert.equal(bulkSyncPlan.updatedRooms.length, 1);
const syncedPunchInBulk = bulkSyncPlan.updatedRooms[0].punchList.find(
  (p) => p.id === 'punch-unlinked-open',
);
assert.equal(syncedPunchInBulk?.linkedKanbanCode, expectedSecondSyncCode);

// Optimistic-lock conflict merge preserves linkedKanbanCode
const conflictMergedWithLink = mergeRoomHandoverConflict(
  { ...syncTestRoom, version: 3, punchList: [syncPunchOpen] },
  { ...syncTestRoom, version: 2, punchList: [linkedPunchItem] },
);
assert.equal(
  conflictMergedWithLink.punchList[0]?.linkedKanbanCode,
  expectedFirstSyncCode,
);

// 26. Open-Core White-Label Config Exports
assert.equal(APP_SUBTITLE, 'YÖNETİM MERKEZİ');
assert.equal(DEFAULT_PROJECT_NAME, 'Örnek Şantiye — Ticari Tesis Projesi');
assert.equal(DEFAULT_PROJECT_LOCATION, 'İstanbul · Merkez Şantiye');

// 27. Room Technical Specs Parser, Room Catalog Manifest & Specs Conflict Merge
assert.equal(parseRoomSpecs(null), null);
assert.equal(parseRoomSpecs('invalid'), null);
assert.equal(parseRoomSpecs({}), null);
assert.equal(parseRoomSpecs({ unknownField: 'abc' }), null);

const partialParsedSpecs = parseRoomSpecs(
  {
    profile: 'cold-room',
    floorFinish: 'Özel poliüretan beton (8 mm)',
    climateTarget: '+2 °C / +4 °C sabit',
  },
  { floor: '1. Kat (01 FFL · +4,16 m)' },
);
assert.ok(partialParsedSpecs);
assert.equal(partialParsedSpecs.profile, 'cold-room');
assert.equal(partialParsedSpecs.floorKey, '01 FFL');
assert.equal(partialParsedSpecs.floorFinish, 'Özel poliüretan beton (8 mm)');
assert.equal(partialParsedSpecs.climateTarget, '+2 °C / +4 °C sabit');
const coldRoomFallback = defaultRoomSpecs(
  'cold-room',
  '1. Kat (01 FFL · +4,16 m)',
);
assert.equal(partialParsedSpecs.wallFinish, coldRoomFallback.wallFinish);
assert.equal(partialParsedSpecs.fireClass, coldRoomFallback.fireClass);

// Wrapped RoomCatalogManifest serialize + parse round-trip
const customCatalogRoom = createDefaultRoomHandover({
  code: 'ORNEK/201/010',
  name: 'Örnek Soğuk Paketleme Odası',
  floor: '2. Kat (02 FFL · +7,62 m)',
  areaSqm: 148.5,
  regime: 'Soğuk Oda',
  profile: 'cold-room',
  recordNo: 'TUT-ORNEK-201',
  specs: {
    ...defaultRoomSpecs('cold-room', '2. Kat (02 FFL · +7,62 m)'),
    floorFinish: 'Kaymaz antibakteriyel poliüretan şap',
    beamClearHeight: '3,95 m net kiriş altı',
    fireClass: 'EI-120 PIR sandviç panel',
  },
});
customCatalogRoom.checklist[0].status = 'Uygun';
customCatalogRoom.checklist[0].checkedBy = 'Kalite Mühendisi';
customCatalogRoom.punchList.push({
  id: 'punch-catalog-1',
  phase: 2,
  description: 'Kapı rezistans kablosu etiketi eksik',
  owner: 'Elektrik Ekibi',
  dueDate: '2026-10-28',
  status: 'Açık',
  closingNote: '',
  createdAt: '2026-10-15',
  photos: [],
});

const serializedRoomManifest = serializeRoomCatalogManifest(
  [customCatalogRoom],
  'ORNEK-PRJ-01',
);
const parsedRawRoomManifest = JSON.parse(serializedRoomManifest);
assert.equal(parsedRawRoomManifest.schemaVersion, ROOM_CATALOG_SCHEMA_VERSION);
assert.equal(parsedRawRoomManifest.projectCode, 'ORNEK-PRJ-01');
assert.ok(typeof parsedRawRoomManifest.exportedAt === 'string');

const roundTripRooms = parseRoomCatalogManifest(serializedRoomManifest);
assert.equal(roundTripRooms.errors.length, 0);
assert.equal(roundTripRooms.warnings.length, 0);
assert.equal(roundTripRooms.rooms.length, 1);
assert.equal(roundTripRooms.rooms[0].code, 'ORNEK/201/010');
assert.equal(roundTripRooms.rooms[0].recordNo, 'TUT-ORNEK-201');
assert.equal(
  roundTripRooms.rooms[0].specs?.floorFinish,
  'Kaymaz antibakteriyel poliüretan şap',
);
assert.equal(
  roundTripRooms.rooms[0].specs?.beamClearHeight,
  '3,95 m net kiriş altı',
);
assert.equal(
  roundTripRooms.rooms[0].specs?.fireClass,
  'EI-120 PIR sandviç panel',
);
assert.equal(roundTripRooms.rooms[0].checklist[0].status, 'Uygun');
assert.equal(roundTripRooms.rooms[0].punchList.length, 1);

// Plain seed array format (flat seed fields + nested specs override + dedupe + validation error)
const seedArrayJson = JSON.stringify([
  {
    code: 'ORNEK/101/005',
    name: 'Kuru Depo Bölümü',
    floor: '1. Kat (01 FFL · +4,16 m)',
    areaSqm: '210,5',
    regime: 'Kuru Alan',
    profile: 'dry-production',
    floorFinish: 'Yüzey sertleştiricili beton (düz)',
    mepSummary: 'Yüksek raf aydınlatması + duman dedektörü',
  },
  {
    code: 'ORNEK/101/006',
    name: 'Örnek Laboratuvar',
    floor: '1. Kat (01 FFL · +4,16 m)',
    areaSqm: '64,5',
    profile: 'roof-office',
    floorFinish: 'Eski düz kaplama',
    specs: {
      floorFinish: 'Antistatik PVC kaplama (iç içe öncelikli)',
      humidityTarget: '%45 ±5 RH',
    },
  },
  {
    code: 'ORNEK/101/005',
    name: 'Kuru Depo Bölümü (Güncel)',
    floor: '1. Kat (01 FFL · +4,16 m)',
    areaSqm: 215,
    regime: 'Kuru Alan',
    profile: 'dry-production',
    floorFinish: 'Tozumaz epoksi kaplama',
  },
  {
    code: '',
    name: 'Kodsuz Hatalı Satır',
  },
]);
const parsedSeedArray = parseRoomCatalogManifest(seedArrayJson);
assert.equal(parsedSeedArray.rooms.length, 2);
assert.equal(parsedSeedArray.errors.length, 1);
assert.ok(parsedSeedArray.warnings.some((w) => w.includes('Yinelenen')));
const dedupedDryRoom = parsedSeedArray.rooms.find(
  (r) => r.code === 'ORNEK/101/005',
);
assert.equal(dedupedDryRoom?.name, 'Kuru Depo Bölümü (Güncel)');
assert.equal(dedupedDryRoom?.areaSqm, 215);
assert.equal(dedupedDryRoom?.specs?.floorFinish, 'Tozumaz epoksi kaplama');
const nestedSpecRoom = parsedSeedArray.rooms.find(
  (r) => r.code === 'ORNEK/101/006',
);
assert.equal(nestedSpecRoom?.areaSqm, 64.5);
assert.equal(nestedSpecRoom?.regime, 'İdari / Sosyal');
assert.equal(
  nestedSpecRoom?.specs?.floorFinish,
  'Antistatik PVC kaplama (iç içe öncelikli)',
);
assert.equal(nestedSpecRoom?.specs?.humidityTarget, '%45 ±5 RH');
assert.ok((nestedSpecRoom?.checklist.length ?? 0) > 0);
assert.equal(nestedSpecRoom?.handovers.length, 4);

// Empty/invalid catalog JSON errors
assert.ok(parseRoomCatalogManifest('').errors.length > 0);
assert.ok(parseRoomCatalogManifest('{invalid').errors.length > 0);
assert.ok(
  parseRoomCatalogManifest(JSON.stringify({ rooms: [] })).errors.length > 0,
);

// mergeRoomHandoverConflict preserves both DB-stored and locally edited custom specs
const baseSpecRoom = createDefaultRoomHandover({
  code: 'ORNEK/301/001',
  name: 'Örnek Teknik Hacim',
  floor: '3. Kat (03 FFL · +11,085 m)',
  areaSqm: 92,
  regime: 'Islak Üretim',
  profile: 'wet-production',
});
const serverCustomSpecRoom = {
  ...baseSpecRoom,
  version: 4,
  specs: {
    ...defaultRoomSpecs('wet-production', baseSpecRoom.floor),
    floorFinish: 'DB özel hijyenik seramik (12 mm)',
    fireClass: 'EI-120 yangın duvarı',
  },
};
const localGenericDraft = {
  ...baseSpecRoom,
  version: 3,
  specs: defaultRoomSpecs('wet-production', baseSpecRoom.floor),
};
const mergedKeepingServerSpecs = mergeRoomHandoverConflict(
  serverCustomSpecRoom,
  localGenericDraft,
);
assert.equal(
  mergedKeepingServerSpecs.specs?.floorFinish,
  'DB özel hijyenik seramik (12 mm)',
);
assert.equal(mergedKeepingServerSpecs.specs?.fireClass, 'EI-120 yangın duvarı');

const localEditedSpecDraft = {
  ...baseSpecRoom,
  version: 3,
  specs: {
    ...defaultRoomSpecs('wet-production', baseSpecRoom.floor),
    climateTarget: '+14 °C pozitif basınç',
    mepSummary: 'Özel paslanmaz sifon + çift drenaj hattı',
  },
};
const mergedCombinedSpecs = mergeRoomHandoverConflict(
  serverCustomSpecRoom,
  localEditedSpecDraft,
);
assert.equal(
  mergedCombinedSpecs.specs?.floorFinish,
  'DB özel hijyenik seramik (12 mm)',
);
assert.equal(mergedCombinedSpecs.specs?.fireClass, 'EI-120 yangın duvarı');
assert.equal(mergedCombinedSpecs.specs?.climateTarget, '+14 °C pozitif basınç');
assert.equal(
  mergedCombinedSpecs.specs?.mepSummary,
  'Özel paslanmaz sifon + çift drenaj hattı',
);

// 28. Drawing Catalog Manifest, Demo Sheet Detection & Live Isolation
assert.equal(
  isDemoDrawingSheet({
    id: 'demo-sheet-101',
    storagePath: 'projects/ORNEK/drawings/A-101.webp',
  }),
  true,
);
assert.equal(
  isDemoDrawingSheet({
    id: 'sheet-custom-01',
    storagePath: 'demo-drawings/sample-plan.svg',
  }),
  true,
);
assert.equal(
  isDemoDrawingSheet({
    id: 'sheet-custom-02',
    storagePath: '/demo-drawings/sample-plan.svg',
  }),
  true,
);
assert.equal(
  isDemoDrawingSheet({
    id: 'sheet-a-101',
    storagePath: 'projects/ORNEK-PRJ/drawings/A-101-rev02.webp',
  }),
  false,
);
assert.equal(stripDemoDrawingSheets(DEFAULT_DRAWING_SHEETS).length, 0);

const realDrawingSheet = {
  id: 'sheet-m-201',
  code: 'M-201',
  title: '2. Kat Mekanik Tesisat Planı',
  floor: '02-KAT',
  discipline: 'Mekanik',
  revision: 'Rev.03',
  updatedAt: '2026-10-20T09:30:00.000Z',
  storagePath: 'projects/ORNEK-PRJ/drawings/M-201-rev03.webp',
  thumbStoragePath: 'projects/ORNEK-PRJ/drawings/thumbs/M-201-rev03.webp',
  width: 3200,
  height: 2200,
  fileSizeKb: 480,
  sourcePdfName: 'ORNEK_M-201_REV03.pdf',
  sourcePageNumber: 1,
  mainCategory: 'Mekanik',
  subCategory: '02 Kat HVAC',
  sourceTag: 'Revit Paket R03',
  isArchived: false,
  roomHotspots: [
    {
      roomCode: 'ORNEK/201/010',
      label: 'Soğuk Paketleme',
      roomName: 'Örnek Soğuk Paketleme Odası',
      xPercent: 42.5,
      yPercent: 120, // should clamp cleanly to 99.5
    },
  ],
  pins: [
    {
      id: 'pin-m201-1',
      xPercent: -5, // should clamp cleanly to 0.5
      yPercent: 61.2,
      title: 'Hava kanalı askı revizyonu',
      note: 'Kiriş altı geçiş kotu kontrol edilecek.',
      category: 'Çakışma',
      roomCode: 'ORNEK/201/010',
      author: 'Mekanik Şefi',
      createdAt: '2026-10-20T10:00:00.000Z',
      resolved: false,
    },
  ],
  revisions: [
    {
      revision: 'Rev.02',
      storagePath: 'projects/ORNEK-PRJ/drawings/M-201-rev02.webp',
      width: 3200,
      height: 2200,
      fileSizeKb: 460,
      sourcePdfName: 'ORNEK_M-201_REV02.pdf',
      sourcePageNumber: 1,
      uploadedAt: '2026-10-10T08:00:00.000Z',
    },
    {
      revision: 'Rev.03',
      storagePath: 'projects/ORNEK-PRJ/drawings/M-201-rev03.webp',
      thumbStoragePath: 'projects/ORNEK-PRJ/drawings/thumbs/M-201-rev03.webp',
      width: 3200,
      height: 2200,
      fileSizeKb: 480,
      sourcePdfName: 'ORNEK_M-201_REV03.pdf',
      sourcePageNumber: 1,
      uploadedAt: '2026-10-20T09:30:00.000Z',
    },
  ],
};

const demoDrawingSheet = {
  ...DEFAULT_DRAWING_SHEETS[0],
  code: 'DEMO-101',
};

const strippedMixedSheets = stripDemoDrawingSheets([
  demoDrawingSheet,
  realDrawingSheet,
]);
assert.equal(strippedMixedSheets.length, 1);
assert.equal(strippedMixedSheets[0].code, 'M-201');

// Serialize & parse wrapped DrawingCatalogManifest with rejectDemoPaths: true
const mixedDrawingManifestJson = serializeDrawingCatalogManifest(
  [demoDrawingSheet, realDrawingSheet],
  'ORNEK-PRJ-01',
);
const parsedRawDrawingManifest = JSON.parse(mixedDrawingManifestJson);
assert.equal(
  parsedRawDrawingManifest.schemaVersion,
  DRAWING_CATALOG_SCHEMA_VERSION,
);
assert.equal(parsedRawDrawingManifest.projectCode, 'ORNEK-PRJ-01');

const parsedLiveDrawings = parseDrawingCatalogManifest(
  mixedDrawingManifestJson,
  { rejectDemoPaths: true },
);
assert.equal(parsedLiveDrawings.errors.length, 0);
assert.equal(parsedLiveDrawings.sheets.length, 1);
assert.ok(parsedLiveDrawings.warnings.some((w) => w.includes('DEMO-101')));
const importedRealSheet = parsedLiveDrawings.sheets[0];
assert.equal(importedRealSheet.code, 'M-201');
assert.equal(importedRealSheet.mainCategory, 'Mekanik');
assert.equal(importedRealSheet.subCategory, '02 Kat HVAC');
assert.equal(importedRealSheet.sourceTag, 'Revit Paket R03');
assert.equal(importedRealSheet.isArchived, false);
assert.equal(importedRealSheet.revisions.length, 2);
assert.equal(importedRealSheet.roomHotspots.length, 1);
assert.equal(importedRealSheet.roomHotspots[0].xPercent, 42.5);
assert.equal(importedRealSheet.roomHotspots[0].yPercent, 99.5);
assert.equal(importedRealSheet.pins.length, 1);
assert.equal(importedRealSheet.pins[0].xPercent, 0.5);
assert.equal(importedRealSheet.pins[0].yPercent, 61.2);
assert.equal(importedRealSheet.pins[0].author, 'Mekanik Şefi');
assert.equal(importedRealSheet.pins[0].resolved, false);

// Raw array format + rejectDemoPaths: false keeps demo sheets + missing required field reports error
const parsedRawArrayDrawings = parseDrawingCatalogManifest(
  JSON.stringify([
    demoDrawingSheet,
    { code: 'INVALID-NO-PATH', title: 'Eksik Yol' },
  ]),
  { rejectDemoPaths: false },
);
assert.equal(parsedRawArrayDrawings.sheets.length, 1);
assert.equal(parsedRawArrayDrawings.sheets[0].code, 'DEMO-101');
assert.equal(parsedRawArrayDrawings.errors.length, 1);

// 29. Live-Mode Isolation for Manpower Log & Procurement Packages
assert.deepEqual(loadManpowerLog({ useDefaults: false }), []);
assert.equal(loadManpowerLog().length, DEFAULT_MANPOWER_LOG.length);
assert.deepEqual(loadProcurementPackages({ useDefaults: false }), []);
assert.equal(
  loadProcurementPackages().length,
  DEFAULT_PROCUREMENT_PACKAGES.length,
);

// Verify browser localStorage behavior (empty storage -> [] when useDefaults: false; real data preserved)
const originalWindow = globalThis.window;
try {
  const storageMap = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null),
      setItem: (key, value) => storageMap.set(key, String(value)),
      removeItem: (key) => storageMap.delete(key),
    },
  };
  assert.deepEqual(loadManpowerLog({ useDefaults: false }), []);
  assert.equal(
    loadManpowerLog({ useDefaults: true }).length,
    DEFAULT_MANPOWER_LOG.length,
  );
  assert.deepEqual(loadProcurementPackages({ useDefaults: false }), []);
  assert.equal(
    loadProcurementPackages({ useDefaults: true }).length,
    DEFAULT_PROCUREMENT_PACKAGES.length,
  );
  // Project Profile live-mode isolation (no demo subcontractors leaked when useDefaults: false)
  const liveEmptyProfile = loadLocalProjectProfile({
    projectCode: 'LIVE-PRJ-01',
    useDefaults: false,
  });
  assert.equal(liveEmptyProfile.projectCode, 'LIVE-PRJ-01');
  assert.equal(liveEmptyProfile.subcontractors.length, 0);
  assert.equal(liveEmptyProfile.clientCompany, '');

  const demoLoadedProfile = loadLocalProjectProfile({
    projectCode: 'DEMO-PRJ-01',
    useDefaults: true,
  });
  assert.equal(
    demoLoadedProfile.subcontractors.length,
    DEMO_PROJECT_PROFILE.subcontractors.length,
  );
} finally {
  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
}

// Project Profile normalization, merge, and JSON manifest export/import
const emptyProfileFallback = createEmptyProjectProfile({
  projectCode: 'PRJ-TEST',
  projectName: 'Test Şantiyesi',
});
const normalizedProfile = normalizeProjectProfile(
  {
    projectName: '  Yeni Ticari Proje  ',
    totalAreaSqm: '3200.5',
    clientCompany: 'Test Yatırım A.Ş.',
    subcontractors: [
      {
        companyName: 'Alfa Mekanik',
        discipline: 'Mekanik & HVAC',
        contactName: 'Saha Şefi',
        phone: '+90 500 000 00 00',
        email: 'alfa@example.com',
        scopeSummary: 'HVAC ve yangın tesisatı',
        status: 'Aktif',
      },
      { companyName: '   ' }, // invalid empty company must be filtered
    ],
  },
  emptyProfileFallback,
);
assert.equal(normalizedProfile.projectName, 'Yeni Ticari Proje');
assert.equal(normalizedProfile.totalAreaSqm, 3200.5);
assert.equal(normalizedProfile.subcontractors.length, 1);
assert.equal(normalizedProfile.subcontractors[0].companyName, 'Alfa Mekanik');

const serializedProfile = serializeProjectProfileJson(normalizedProfile);
const parsedManifestObj = JSON.parse(serializedProfile);
assert.equal(parsedManifestObj.schemaVersion, PROJECT_PROFILE_SCHEMA_VERSION);
const parsedProfileResult = parseProjectProfileJson(
  serializedProfile,
  emptyProfileFallback,
);
assert.equal(parsedProfileResult.errors.length, 0);
assert.equal(parsedProfileResult.profile?.clientCompany, 'Test Yatırım A.Ş.');
assert.equal(parsedProfileResult.profile?.subcontractors.length, 1);

const invalidProfileResult = parseProjectProfileJson(
  '{invalid json',
  emptyProfileFallback,
);
assert.equal(invalidProfileResult.profile, null);
assert.ok(invalidProfileResult.errors.length > 0);

const mergedProfilePreferServer = mergeProjectProfile(
  {
    ...normalizedProfile,
    clientCompany: 'Sunucu İşveren A.Ş.',
    updatedAt: '2026-12-16T12:00:00Z',
  },
  {
    ...normalizedProfile,
    clientCompany: 'Eski Yerel A.Ş.',
    updatedAt: '2026-12-15T12:00:00Z',
  },
  emptyProfileFallback,
);
assert.equal(mergedProfilePreferServer.clientCompany, 'Sunucu İşveren A.Ş.');

const mergedProfilePreferNewerLocal = mergeProjectProfile(
  {
    ...normalizedProfile,
    clientCompany: 'Eski Sunucu A.Ş.',
    updatedAt: '2026-12-15T12:00:00Z',
  },
  {
    ...normalizedProfile,
    clientCompany: 'Yeni Yerel A.Ş.',
    updatedAt: '2026-12-16T15:00:00Z',
  },
  emptyProfileFallback,
);
assert.equal(mergedProfilePreferNewerLocal.clientCompany, 'Yeni Yerel A.Ş.');

// Documents v2: code generation, revision bump history preservation, JSON & CSV export/import
assert.equal(
  nextDocumentCode([
    { code: 'BLG-001' },
    { code: 'BLG-004' },
    { code: 'DOC-01' },
  ]),
  'BLG-005',
);
assert.equal(suggestNextRevision('Rev.01'), 'Rev.02');
assert.equal(suggestNextRevision('Rev.09'), 'Rev.10');
assert.equal(suggestNextRevision('R02'), 'R03');
assert.equal(suggestNextRevision('Revizyon teyit bekliyor'), 'Rev.01');
assert.equal(suggestNextRevision('A'), 'B');

const revBumpPatch = buildRevisionBumpPatch({
  current: {
    revision: 'Rev.01',
    date: '2026-09-01',
    status: 'İncelemede',
    fileName: 'mimari_rev01.pdf',
    note: 'İlk onaylı set',
  },
  nextRevision: 'Rev.02',
  nextDate: '2026-12-16',
  nextStatus: 'Uygulamada',
  nextFileName: 'mimari_rev02.pdf',
  revisionSummary: 'Şaft ölçüsü güncellendi',
  previousDriveUrl: 'https://drive.google.com/file/d/oldRev1FileId/view',
  actorLabel: 'Proje Yöneticisi',
  stampDate: '16.12.2026',
});
assert.equal(revBumpPatch.revision, 'Rev.02');
assert.equal(revBumpPatch.status, 'Uygulamada');
assert.equal(revBumpPatch.fileName, 'mimari_rev02.pdf');
assert.ok(
  revBumpPatch.note?.includes('Rev.01 → Rev.02: Şaft ölçüsü güncellendi'),
);
assert.ok(revBumpPatch.note?.includes('Önceki Dosya: mimari_rev01.pdf'));
assert.ok(
  revBumpPatch.note?.includes(
    'https://drive.google.com/file/d/oldRev1FileId/view',
  ),
);
assert.ok(revBumpPatch.note?.includes('İlk onaylı set'));

const sampleDocsForExport = [
  {
    code: 'BLG-001',
    name: 'Mimari Uygulama Seti',
    discipline: 'Mimari',
    revision: 'Rev.02',
    date: '2026-12-16',
    status: 'Uygulamada',
    relatedTasks: ['PRJ-001'],
    fileName: 'mimari_rev02.pdf',
    note: revBumpPatch.note ?? '',
  },
];
const serializedDocsJson = serializeDocumentsCatalogJson(
  sampleDocsForExport,
  { 'BLG-001': 'https://drive.google.com/file/d/newRev2FileId/view' },
  'PROJE-001',
);
const parsedDocsManifest = JSON.parse(serializedDocsJson);
assert.equal(parsedDocsManifest.schemaVersion, DOCUMENT_CATALOG_SCHEMA_VERSION);
const parsedDocsResult = parseDocumentsCatalogJson(serializedDocsJson);
assert.equal(parsedDocsResult.errors.length, 0);
assert.equal(parsedDocsResult.documents.length, 1);
assert.equal(parsedDocsResult.documents[0].code, 'BLG-001');
assert.equal(
  parsedDocsResult.driveLinks['BLG-001'],
  'https://drive.google.com/file/d/newRev2FileId/view',
);

const csvRegister = buildDocumentsRegisterCsv(sampleDocsForExport, {
  'BLG-001': 'https://drive.google.com/file/d/newRev2FileId/view',
});
assert.ok(csvRegister.startsWith('\uFEFFBelgeKodu;BelgeAdi;'));
assert.ok(csvRegister.includes('BLG-001;Mimari Uygulama Seti;Mimari;Rev.02'));

// White-label HTML title / OpenGraph / PWA manifest branding
const defaultWhiteLabel = resolveWhiteLabelMetadata({});
assert.equal(defaultWhiteLabel.appName, 'Şantiye Proje Yönetim Merkezi');
assert.equal(defaultWhiteLabel.appShortName, 'Şantiye Saha');
assert.equal(
  defaultWhiteLabel.manifestName,
  'Şantiye Proje Yönetim & Saha Portalı',
);

const customWhiteLabel = resolveWhiteLabelMetadata({
  VITE_APP_NAME: 'Örnek Tesis & Fabrika Portalı',
  VITE_APP_SHORT_NAME: 'Örnek Saha',
  VITE_PROJECT_NAME: 'Örnek Üretim Tesisi',
});
assert.equal(customWhiteLabel.appName, 'Örnek Tesis & Fabrika Portalı');
assert.equal(customWhiteLabel.appShortName, 'Örnek Saha');
assert.ok(
  customWhiteLabel.description.includes('Örnek Tesis & Fabrika Portalı'),
);

const rawIndexHtml = await fs.readFile(
  path.resolve(import.meta.dirname, '..', 'index.html'),
  'utf-8',
);
const transformedHtml = applyWhiteLabelToHtml(rawIndexHtml, customWhiteLabel);
assert.ok(
  transformedHtml.includes('<title>Örnek Tesis &amp; Fabrika Portalı</title>'),
);
assert.ok(
  transformedHtml.includes(
    'property="og:title" content="Örnek Tesis &amp; Fabrika Portalı"',
  ),
);
assert.ok(
  transformedHtml.includes(
    'name="apple-mobile-web-app-title" content="Örnek Saha"',
  ),
);
assert.ok(
  transformedHtml.includes(
    'content="Örnek Tesis &amp; Fabrika Portalı — iş planı, Gantt',
  ),
);

const rawManifestJson = await fs.readFile(
  path.resolve(import.meta.dirname, '..', 'public', 'manifest.webmanifest'),
  'utf-8',
);
const transformedManifest = JSON.parse(
  applyWhiteLabelToManifestJson(rawManifestJson, customWhiteLabel),
);
assert.equal(transformedManifest.name, 'Örnek Tesis & Fabrika Portalı');
assert.equal(transformedManifest.short_name, 'Örnek Saha');
assert.ok(
  transformedManifest.description.includes('Örnek Tesis & Fabrika Portalı'),
);
assert.equal(transformedManifest.start_url, './');

// Hero banner customization & cover image URL safety
const defaultHero = resolveHeroCopy(createEmptyProjectProfile(), {
  projectName: 'Örnek Tesis',
  hasActivePackage: true,
});
assert.equal(defaultHero.eyebrow, 'Proje kontrol merkezi');
assert.equal(defaultHero.title, 'Örnek Tesis iş planı hazır.');
assert.equal(defaultHero.isCustom, false);

const customHero = resolveHeroCopy(
  {
    heroEyebrow: 'SAHA YÖNETİM PORTALI',
    heroTitle: 'Yeni Üretim Kampüsü — Saha Takip Merkezi',
    heroSubtitle:
      'Canlı iş programı, mahal teslimleri ve belge revizyonları tek ekranda.',
  },
  { projectName: 'Örnek Tesis', hasActivePackage: true },
);
assert.equal(customHero.eyebrow, 'SAHA YÖNETİM PORTALI');
assert.equal(customHero.title, 'Yeni Üretim Kampüsü — Saha Takip Merkezi');
assert.equal(customHero.isCustom, true);

const normalizedHeroProfile = normalizeProjectProfile(
  {
    projectName: 'Örnek Tesis',
    heroEyebrow: 'VİTRİN',
    heroTitle: 'Özel Başlık',
    coverFocalPoint: 'top',
  },
  createEmptyProjectProfile(),
);
assert.equal(normalizedHeroProfile.heroEyebrow, 'VİTRİN');
assert.equal(normalizedHeroProfile.heroTitle, 'Özel Başlık');
assert.equal(normalizedHeroProfile.coverFocalPoint, 'top');

const invalidFocalProfile = normalizeProjectProfile(
  { coverFocalPoint: 'diagonal' },
  createEmptyProjectProfile(),
);
assert.equal(invalidFocalProfile.coverFocalPoint, 'center');

assert.equal(isSafeCoverImageUrl('https://example.com/building.jpg'), true);
assert.equal(isSafeCoverImageUrl('data:image/jpeg;base64,abc123'), true);
assert.equal(isSafeCoverImageUrl('javascript:alert(1)'), false);
assert.equal(isSafeCoverImageUrl(''), false);

// Assignee roster builder (team members + role assignments + subcontractors)
const builtAssignees = buildAssigneeOptions({
  editors: [
    {
      email: 'pm@example.com',
      label: 'Ayşe Yılmaz',
      roleTitle: 'Proje Müdürü',
    },
    {
      email: 'saha@example.com',
      label: 'Mekanik Koordinatör',
      roleTitle: 'Mekanik Koordinatör',
    },
  ],
  roleAssignments: [
    { email: 'pm@example.com', role: 'project_manager', label: 'Ayşe Yılmaz' },
    {
      email: 'elektrik@example.com',
      role: 'site_coordinator',
      label: 'Mehmet Demir',
    },
  ],
  subcontractors: [
    {
      id: 'sub-1',
      companyName: 'Örnek Mekanik Ltd.',
      discipline: 'Mekanik & HVAC',
      contactName: 'Ali Kaya',
      phone: '',
      email: 'ali@example.com',
      scopeSummary: 'HVAC',
      status: 'Aktif',
    },
  ],
  includeDemoFallback: false,
});
assert.equal(builtAssignees.length, 4);
assert.equal(builtAssignees[0].value, 'Ayşe Yılmaz');
assert.equal(builtAssignees[0].label, 'Ayşe Yılmaz · Proje Müdürü');
assert.equal(builtAssignees[0].group, 'team');
assert.equal(builtAssignees[1].label, 'Mekanik Koordinatör (saha@example.com)');
assert.equal(builtAssignees[2].value, 'Mehmet Demir');
assert.equal(builtAssignees[3].group, 'subcontractor');
assert.equal(builtAssignees[3].value, 'Ali Kaya (Örnek Mekanik Ltd.)');

assert.equal(
  findMatchingAssigneeValue('ayşe yılmaz', builtAssignees),
  'Ayşe Yılmaz',
);
assert.equal(
  findMatchingAssigneeValue('pm@example.com', builtAssignees),
  'Ayşe Yılmaz',
);
assert.equal(
  findMatchingAssigneeValue('İnce İşler Şefi', builtAssignees),
  null,
);

const demoAssignees = buildAssigneeOptions({
  editors: [],
  includeDemoFallback: true,
});
// Demo viewer (İşveren Temsilcisi) is excluded from task/Kanban assignees
assert.equal(demoAssignees.length, 3);
assert.equal(
  demoAssignees.some((item) => item.email === 'isveren@example.com'),
  false,
);
const liveEmptyAssignees = buildAssigneeOptions({
  editors: [],
  includeDemoFallback: false,
});
assert.equal(liveEmptyAssignees.length, 0);

// Viewer exclusion & subcontractor company grouping in Assignee Picker
const rbacAssignees = buildAssigneeOptions({
  editors: [
    {
      email: 'viewer@example.com',
      label: 'Denetçi İzleyici',
      roleTitle: 'İzleyici / Danışman (Salt Okunur)',
      accessLevel: 'viewer',
    },
    {
      email: 'hvac@example.com',
      label: 'Hasan Usta',
      roleTitle: 'Alt Yüklenici / Taşeron Sorumlusu',
      accessLevel: 'subcontractor',
      companyName: 'Beta Mekanik A.Ş.',
    },
  ],
  includeDemoFallback: false,
});
assert.equal(rbacAssignees.length, 1);
assert.equal(rbacAssignees[0].group, 'subcontractor');
assert.equal(rbacAssignees[0].value, 'Hasan Usta');
assert.ok(rbacAssignees[0].label.includes('Beta Mekanik A.Ş.'));

// RBAC Permission Profiles, Module Matrix & Hard Security Invariants
assert.equal(BUILT_IN_PERMISSION_PROFILES.length, 4);
assert.equal(normalizeAccessLevel('viewer', true), 'admin');
assert.equal(normalizeAccessLevel('viewer', false), 'viewer');
assert.equal(normalizeAccessLevel('subcontractor', false), 'subcontractor');
assert.equal(normalizeAccessLevel('unknown', false), 'editor');
assert.equal(toDbAccessLevel('admin'), 'editor');
assert.equal(toDbAccessLevel('viewer'), 'viewer');
assert.equal(toDbAccessLevel('subcontractor'), 'subcontractor');

// Hard invariant: Viewer can NEVER have 'edit' even if tampered
const tamperedViewer = normalizeModulePermissions(
  {
    overview: 'edit',
    drawings: 'edit',
    plan: 'edit',
    rooms: 'edit',
    procurement: 'none',
    reports: 'edit',
    documents: 'edit',
    coordination: 'edit',
    admin: 'edit',
  },
  'viewer',
);
assert.equal(tamperedViewer.overview, 'view');
assert.equal(tamperedViewer.rooms, 'view');
assert.equal(tamperedViewer.procurement, 'none');
assert.equal(tamperedViewer.admin, 'view');
assert.equal(canReadModule(tamperedViewer, 'rooms', false), true);
assert.equal(canReadModule(tamperedViewer, 'procurement', false), false);
assert.equal(canWriteModule(tamperedViewer, 'rooms', false, 'viewer'), false);
assert.equal(hasAnyWritePermission(tamperedViewer, false, 'viewer'), false);

// Subcontractor default profile hides procurement, reports, admin; edits rooms & coordination
const subDefaults = defaultModulesForAccessLevel('subcontractor');
assert.equal(canReadModule(subDefaults, 'drawings', false), true);
assert.equal(
  canWriteModule(subDefaults, 'drawings', false, 'subcontractor'),
  false,
);
assert.equal(
  canWriteModule(subDefaults, 'rooms', false, 'subcontractor'),
  true,
);
assert.equal(
  canWriteModule(subDefaults, 'coordination', false, 'subcontractor'),
  true,
);
assert.equal(canReadModule(subDefaults, 'procurement', false), false);
assert.equal(canReadModule(subDefaults, 'reports', false), false);
assert.equal(canReadModule(subDefaults, 'admin', false), false);
assert.equal(hasAnyWritePermission(subDefaults, false, 'subcontractor'), true);
assert.deepEqual(summarizeModulePermissions(subDefaults), {
  editCount: 3,
  viewCount: 4,
  noneCount: 3,
});

// Overview is never writable even for admin/editor
assert.equal(defaultModulesForAccessLevel('admin').overview, 'view');
assert.equal(
  normalizeModulePermissions({ overview: 'edit' }, 'editor').overview,
  'view',
);

// firstReadableView skips hidden modules
const roomsOnlyModules = normalizeModulePermissions(
  {
    overview: 'none',
    drawings: 'none',
    plan: 'none',
    rooms: 'edit',
    procurement: 'none',
    reports: 'none',
    documents: 'none',
    coordination: 'none',
    chat: 'none',
    admin: 'none',
  },
  'subcontractor',
);
assert.equal(firstReadableView(roomsOnlyModules, false), 'rooms');

// Custom profile normalization & slugify
const customId1 = slugifyProfileId(
  'Mekanik Taşeron',
  new Set(['admin', 'editor']),
);
assert.equal(customId1, 'mekanik-taseron');
const customId2 = slugifyProfileId(
  'Mekanik Taşeron',
  new Set(['mekanik-taseron']),
);
assert.equal(customId2, 'mekanik-taseron-2');

const normalizedProfiles = normalizePermissionProfiles([
  {
    id: 'admin',
    name: 'Hacked Admin',
    baseLevel: 'viewer',
    modules: { rooms: 'none' },
  },
  {
    id: 'mekanik-taseron',
    name: 'Mekanik Taşeron',
    description: 'Mekanik taşeron özel profili',
    baseLevel: 'subcontractor',
    modules: {
      overview: 'view',
      drawings: 'view',
      plan: 'none',
      rooms: 'edit',
      procurement: 'none',
      reports: 'none',
      documents: 'view',
      coordination: 'edit',
      chat: 'edit',
      admin: 'none',
    },
  },
]);
assert.equal(normalizedProfiles.length, 5);
const lockedAdminProfile = normalizedProfiles.find((p) => p.id === 'admin');
assert.equal(lockedAdminProfile?.baseLevel, 'admin');
assert.equal(lockedAdminProfile?.modules.rooms, 'edit');
const customSubProfile = normalizedProfiles.find(
  (p) => p.id === 'mekanik-taseron',
);
assert.equal(customSubProfile?.isSystem, false);
assert.equal(customSubProfile?.modules.plan, 'none');
assert.equal(customSubProfile?.modules.rooms, 'edit');

// SQL Schema & v1.4.0 RBAC migration integrity
const rbacMigrationSql = await fs.readFile(
  path.join(
    root,
    'supabase/migrations/20261217_add_permission_profiles_rbac.sql',
  ),
  'utf8',
);
for (const sqlDoc of [schemaSql, rbacMigrationSql]) {
  assert.ok(sqlDoc.includes('public.is_project_member()'));
  assert.ok(
    sqlDoc.includes('public.effective_module_permission(p_module text)'),
  );
  assert.ok(sqlDoc.includes('public.can_read_module(p_module text)'));
  assert.ok(sqlDoc.includes('public.can_write_module(p_module text)'));
  assert.ok(sqlDoc.includes("'permission_profiles'"));
  assert.ok(sqlDoc.includes('access_level'));
  assert.ok(sqlDoc.includes('permission_profile_id'));
  assert.ok(sqlDoc.includes('module_permissions'));
  assert.ok(sqlDoc.includes('company_name'));
}

// =========================================================================
// v1.5.0 · 6-Channel Site Chat, Broadcast, #Puantaj Parser & AI Triage Tests
// =========================================================================
const defaultChannels = buildDefaultChatChannels();
assert.equal(defaultChannels.length, 6);
assert.deepEqual(
  defaultChannels.map((c) => c.slug),
  [
    'duyurular',
    'koordinasyon',
    'proje-mudurleri',
    'yonetim',
    'alt-yuklenici-tedarik',
    'puantaj',
  ],
);

const chDuyurular = defaultChannels.find((c) => c.slug === 'duyurular');
const chYonetim = defaultChannels.find((c) => c.slug === 'yonetim');
const chPM = defaultChannels.find((c) => c.slug === 'proje-mudurleri');
const chKoord = defaultChannels.find((c) => c.slug === 'koordinasyon');
const chPuantaj = defaultChannels.find((c) => c.slug === 'puantaj');
assert.equal(chDuyurular?.kind, 'broadcast');
assert.equal(chPuantaj?.kind, 'manpower');
assert.equal(chYonetim?.isSensitiveInternal, true);
assert.equal(chYonetim?.aiTriageEnabled, false);

// Channel RBAC isolation: Viewer reads public channels read-only, never writes, never sees #yonetim/#proje-mudurleri
const viewerActor = {
  email: 'izleyici@ornek.com',
  isAdmin: false,
  accessLevel: 'viewer',
  permissionProfileId: 'viewer',
  chatModuleLevel: 'view',
};
assert.equal(canActorReadChatChannel(chDuyurular, viewerActor), true);
assert.equal(canActorReadChatChannel(chKoord, viewerActor), true);
assert.equal(canActorReadChatChannel(chPuantaj, viewerActor), true);
assert.equal(canActorReadChatChannel(chYonetim, viewerActor), false);
assert.equal(canActorReadChatChannel(chPM, viewerActor), false);
assert.equal(canActorWriteChatChannel(chKoord, viewerActor), false);

// Subcontractor writes in #koordinasyon & #puantaj, cannot read #yonetim or #proje-mudurleri, cannot post in #duyurular
const subActor = {
  email: 'taseron@ornek.com',
  isAdmin: false,
  accessLevel: 'subcontractor',
  permissionProfileId: 'subcontractor',
  chatModuleLevel: 'edit',
};
assert.equal(canActorReadChatChannel(chKoord, subActor), true);
assert.equal(canActorWriteChatChannel(chKoord, subActor), true);
assert.equal(canActorWriteChatChannel(chPuantaj, subActor), true);
assert.equal(canActorReadChatChannel(chDuyurular, subActor), true);
assert.equal(canActorWriteChatChannel(chDuyurular, subActor), false);
assert.equal(canActorReadChatChannel(chYonetim, subActor), false);
assert.equal(canActorReadChatChannel(chPM, subActor), false);

// Turkish #puantaj auto-parser
const parsedMp = parseManpowerFromChatText(
  [
    '17.12.2026 Günlük Puantaj',
    'Kaba & İnce: 12 kişi',
    'Seramik & Şap: 6',
    'Mekanik HVAC: 8 usta',
    'Elektrik: 5 kişi',
    'Soğuk Oda / Panel: 3',
    'İSG & Yönetim: 4',
    'Hava: 16°C Parçalı Bulutlu · İSG Skoru: 93',
  ].join('\n'),
);
assert.ok(parsedMp);
assert.equal(parsedMp.date, '2026-12-17');
assert.equal(parsedMp.hseScore, 93);
assert.equal(parsedMp.trades.kabaInce, 12);
assert.equal(parsedMp.trades.seramikSap, 6);
assert.equal(parsedMp.trades.mekanikHvac, 8);
assert.equal(parsedMp.trades.elektrik, 5);
assert.equal(parsedMp.trades.sogukOda, 3);
assert.equal(parsedMp.trades.isgYonetim, 4);
assert.equal(parseManpowerFromChatText('Günaydın kolay gelsin'), null);

// Entity reference extractor
const extractedRefs = extractChatEntityRefs(
  'Zemin katta #PRJ/101/001 mahalinde #ACL-001 konusu çözüldü',
  {
    roomCodes: ['PRJ/101/001'],
    kanbanCodes: ['ACL-001'],
    taskCodes: ['PRJ-001'],
  },
);
assert.equal(extractedRefs.length, 2);
assert.ok(
  extractedRefs.some((r) => r.type === 'kanban' && r.code === 'ACL-001'),
);
assert.ok(
  extractedRefs.some((r) => r.type === 'room' && r.code === 'PRJ/101/001'),
);

// Broadcast mirror marks aiStatus='ignored' so AI never double-counts announcements
const demoChat = createDemoChatState('PROJE-001');
assert.equal(demoChat.channels.length, 6);
const broadcastMirrors = demoChat.messages.filter(
  (m) => m.messageType === 'broadcast',
);
assert.equal(broadcastMirrors.length, 5);
assert.ok(broadcastMirrors.every((m) => m.aiStatus === 'ignored'));
const manualMirror = buildBroadcastMirrorMessage(
  demoChat.messages[0],
  chKoord.id,
);
assert.equal(manualMirror.messageType, 'broadcast');
assert.equal(manualMirror.aiStatus, 'ignored');
assert.equal(manualMirror.broadcastFromMessageId, demoChat.messages[0].id);

const triageFilteredNoBroadcast = filterMessagesForTriage({
  messages: demoChat.messages,
  channelIds: demoChat.channels.map((c) => c.id),
  window: 'unprocessed',
});
assert.equal(
  triageFilteredNoBroadcast.some((m) => m.messageType === 'broadcast'),
  false,
);

// @ai mention parser & RBAC-isolated local answer (subcontractor must NEVER see procurement or #yonetim)
assert.equal(
  extractAiMentionQuestion('@ai bugün kaç kişi çalıştı?'),
  'bugün kaç kişi çalıştı?',
);
assert.equal(extractAiMentionQuestion('Normal mesaj @ahmet'), null);

const subLocalAi = buildLocalAiChatAnswer({
  question: 'tedarik ihale gecikme ne durumda?',
  ctx: {
    project: {
      code: 'PROJE-001',
      name: 'Örnek Proje',
      location: 'Merkez',
      targetDate: null,
    },
    tasks: [],
    rooms: sampleCatalog,
    confirmations: SAMPLE_FIELD_ISSUES_CATALOG,
    procurement: DEFAULT_PROCUREMENT_PACKAGES,
    manpower: [],
    documents: [],
    docDriveLinks: {},
    reports: [],
    teamNames: ['Proje Yöneticisi'],
  },
  readableChannels: demoChat.channels.filter((c) =>
    canActorReadChatChannel(c, subActor),
  ),
  readableMessages: demoChat.messages.filter((m) =>
    canActorReadChatChannel(
      demoChat.channels.find((c) => c.id === m.channelId),
      subActor,
    ),
  ),
  actorModules: subDefaults,
  isAdmin: false,
});
assert.equal(subLocalAi.answer.includes('Tedarik & İhale'), false);
assert.equal(subLocalAi.copyablePrompt.includes('alternatif teklif'), false);

// Sensitive channel leak shield in AI triage prompt
const sensitivePrompt = buildChatTriagePrompt({
  ctx: {
    project: {
      code: 'PROJE-001',
      name: 'Örnek Proje',
      location: 'Merkez',
      targetDate: null,
    },
    tasks: [],
    rooms: [],
    confirmations: [],
    procurement: [],
    manpower: [],
    documents: [],
    docDriveLinks: {},
    reports: [],
    teamNames: [],
  },
  channels: demoChat.channels,
  messages: demoChat.messages.filter((m) => m.channelId === chYonetim.id),
  targetModules: normalizeAiChatConfig(null).defaultTriageModules,
});
assert.equal(sensitivePrompt.hasSensitiveMessages, true);
assert.ok(sensitivePrompt.prompt.includes('GİZLİLİK KURALI'));

// AI config normalization & live check
const byokCfg = normalizeAiChatConfig({
  mode: 'direct_byok',
  provider: 'gemini',
  model: 'gemini-2.5-flash',
});
assert.equal(isLiveAiConfigured(byokCfg, ''), false);
assert.equal(isLiveAiConfigured(byokCfg, 'AIza-demo-key'), true);

// v1.7.0 · Frontier AI provider catalog: 10 vendors + 2 gateways, auth schemes & wire formats
assert.equal(AI_PROVIDER_ORDER.length, 12);
assert.equal(
  AI_PROVIDER_ORDER.filter((id) => AI_PROVIDER_CATALOG[id].group === 'frontier')
    .length,
  10,
);
for (const id of AI_PROVIDER_ORDER) {
  const m = AI_PROVIDER_CATALOG[id];
  assert.ok(m.models.length > 0, `${id} has models`);
  assert.ok(
    m.modelSuggestions.includes(m.defaultModel),
    `${id} default model listed`,
  );
  assert.ok(m.authLabel.length > 0);
}
const anthropicReq = buildAiProviderRequest({
  provider: 'anthropic',
  model: '',
  apiKey: 'sk-ant-demo',
  systemPrompt: 'sys',
  userPrompt: 'hi',
  expectJson: true,
});
assert.equal(anthropicReq.url, 'https://api.anthropic.com/v1/messages');
assert.equal(anthropicReq.headers['x-api-key'], 'sk-ant-demo');
assert.equal(anthropicReq.headers['anthropic-version'], '2023-06-01');
assert.equal(anthropicReq.headers.Authorization, undefined);
assert.equal(anthropicReq.body.model, 'claude-sonnet-5-5');
assert.equal(anthropicReq.body.max_tokens, 4096);
const geminiReq = buildAiProviderRequest({
  provider: 'gemini',
  model: 'gemini-4-carbon',
  apiKey: 'AIza-demo',
  systemPrompt: 's',
  userPrompt: 'u',
});
assert.equal(
  geminiReq.url,
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent',
);
assert.equal(geminiReq.headers['x-goog-api-key'], 'AIza-demo');
assert.ok(!geminiReq.url.includes('key='), 'Gemini key must not leak into URL');
const openaiReq = buildAiProviderRequest({
  provider: 'openai',
  model: 'gpt-6.3-astra',
  apiKey: 'sk-proj-demo',
  systemPrompt: 's',
  userPrompt: 'u',
});
assert.equal(openaiReq.url, 'https://api.openai.com/v1/chat/completions');
assert.equal(openaiReq.headers.Authorization, 'Bearer sk-proj-demo');
assert.equal(openaiReq.body.temperature, undefined);
const qwenReq = buildAiProviderRequest({
  provider: 'qwen',
  model: '',
  apiKey: 'sk-q',
  baseUrlOverride:
    'https://ws-demo.eu-central-1.maas.aliyuncs.com/compatible-mode/v1/',
  systemPrompt: 's',
  userPrompt: 'u',
});
assert.equal(
  qwenReq.url,
  'https://ws-demo.eu-central-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions',
);
assert.equal(qwenReq.body.model, 'qwen4-max');
const azureReq = buildAiProviderRequest({
  provider: 'azure_openai',
  model: 'gpt-6-2-sol-prod',
  apiKey: 'azkey',
  baseUrlOverride: 'https://demo.openai.azure.com/openai/v1',
  systemPrompt: 's',
  userPrompt: 'u',
});
assert.equal(azureReq.headers['api-key'], 'azkey');
assert.equal(
  azureReq.url,
  'https://demo.openai.azure.com/openai/v1/chat/completions',
);
assert.throws(() =>
  buildAiProviderRequest({
    provider: 'azure_openai',
    model: 'x',
    apiKey: 'k',
    systemPrompt: 's',
    userPrompt: 'u',
  }),
);
assert.throws(() =>
  buildAiProviderRequest({
    provider: 'xai',
    model: 'grok-4.7',
    apiKey: '',
    systemPrompt: 's',
    userPrompt: 'u',
  }),
);
assert.equal(
  extractAiProviderText('anthropic', {
    content: [
      { type: 'thinking', text: 'gizli' },
      { type: 'text', text: 'Merhaba' },
    ],
  }),
  'Merhaba',
);
assert.equal(
  extractAiProviderText('zai', {
    choices: [{ message: { content: ' Tamam ' } }],
  }),
  'Tamam',
);
const legacyProviderCfg = normalizeAiChatConfig({
  provider: 'moonshot',
  mode: 'direct_byok',
});
assert.equal(legacyProviderCfg.provider, 'moonshot');
assert.equal(legacyProviderCfg.model, 'kimi-k3.1-pro');
assert.equal(
  normalizeAiChatConfig({ provider: 'unknown-vendor' }).provider,
  'gemini',
);
const aiTriageFnSource = await fs.readFile(
  path.join(root, 'supabase/functions/ai-chat-triage/index.ts'),
  'utf8',
);
for (const id of AI_PROVIDER_ORDER) {
  assert.ok(
    aiTriageFnSource.includes(`${id}: {`),
    `edge function supports ${id}`,
  );
}

// SQL Schema & v1.5.0 Chat/AI migration integrity
const chatMigrationSql = await fs.readFile(
  path.join(root, 'supabase/migrations/20261217_add_chat_and_ai_triage.sql'),
  'utf8',
);
for (const sqlDoc of [schemaSql, chatMigrationSql]) {
  assert.ok(sqlDoc.includes('public.chat_channels'));
  assert.ok(sqlDoc.includes('public.chat_messages'));
  assert.ok(sqlDoc.includes('public.chat_read_cursors'));
  assert.ok(sqlDoc.includes('public.ai_triage_runs'));
  assert.ok(sqlDoc.includes('public.can_read_chat_channel'));
  assert.ok(sqlDoc.includes('public.can_write_chat_channel'));
  assert.ok(sqlDoc.includes('public.fanout_broadcast_chat_message'));
  assert.ok(sqlDoc.includes('public.seed_default_chat_channels'));
  assert.ok(sqlDoc.includes("'ai_chat_config'"));
}

// v1.6.0 · Live Sync, Notification Prefs, VAPID Base64URL, SW Push & Edge Function RBAC tests
assert.equal(DEFAULT_CHAT_NOTIFICATION_PREFS.soundEnabled, true);
assert.equal(DEFAULT_CHAT_NOTIFICATION_PREFS.webPushActive, false);

// Standard RFC 4648 base64url decode without padding (with '-' and '_')
const sampleVapidBytes = urlBase64ToUint8Array('SGVsbG8td29ybGRfMTIz');
assert.equal(Buffer.from(sampleVapidBytes).toString('utf8'), 'Hello-world_123');

const pushCfg = normalizeAiChatConfig({
  webPushEnabled: true,
  webPushVapidPublicKey: '  BEl62iUYgUivxIkv69yViEuiBIa-Ib9  ',
  pushFunctionUrl: ' https://demo.supabase.co/functions/v1/send-chat-push ',
});
assert.equal(pushCfg.webPushEnabled, true);
assert.equal(pushCfg.webPushVapidPublicKey, 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9');
assert.equal(
  pushCfg.pushFunctionUrl,
  'https://demo.supabase.co/functions/v1/send-chat-push',
);

const pushMigrationSql = await fs.readFile(
  path.join(root, 'supabase/migrations/20261217_add_push_subscriptions.sql'),
  'utf8',
);
for (const sqlDoc of [schemaSql, pushMigrationSql]) {
  assert.ok(sqlDoc.includes('public.push_subscriptions'));
  assert.ok(
    sqlDoc
      .toLowerCase()
      .includes('alter table public.chat_messages replica identity full'),
  );
  assert.ok(
    sqlDoc
      .toLowerCase()
      .includes('alter table public.chat_channels replica identity full'),
  );
  assert.ok(
    sqlDoc.includes(
      "lower(user_email) = lower(coalesce(auth.jwt()->>'email', ''))",
    ),
  );
  assert.ok(
    sqlDoc.includes(
      'grant select, insert, update, delete on public.push_subscriptions to service_role;',
    ),
  );
}
assert.ok(pushMigrationSql.includes("notify pgrst, 'reload schema'"));

const swSource = await fs.readFile(path.join(root, 'public/sw.js'), 'utf8');
assert.ok(swSource.includes("addEventListener('push'"));
assert.ok(swSource.includes("addEventListener('notificationclick'"));
assert.ok(swSource.includes('OPEN_CHAT_CHANNEL'));
assert.ok(swSource.includes('showNotification'));

const pushFnSource = await fs.readFile(
  path.join(root, 'supabase/functions/send-chat-push/index.ts'),
  'utf8',
);
assert.ok(pushFnSource.includes('npm:web-push@3.6.7'));
assert.ok(pushFnSource.includes('canEditorReadChannel'));
assert.ok(pushFnSource.includes('broadcast_from_message_id'));
assert.ok(pushFnSource.includes('testOnly'));
assert.ok(pushFnSource.includes('status === 404 || status === 410'));

// ---------------------------------------------------------------------
// v1.8.0 · Message edit / delete windows (author: delete 15 s, edit 60 s; PM/admin unlimited)
// ---------------------------------------------------------------------
{
  assert.equal(CHAT_DELETE_WINDOW_MS, 15000);
  assert.equal(CHAT_EDIT_WINDOW_MS, 60000);
  const t0 = Date.parse('2026-12-17T10:00:00.000Z');
  const baseMsg = {
    id: 'm-1',
    channelId: 'ch-1',
    parentMessageId: null,
    broadcastFromMessageId: null,
    authorEmail: 'Saha@Ornek.test',
    authorName: 'Saha',
    authorRole: '',
    authorCompany: '',
    body: 'ilk metin',
    messageType: 'text',
    attachments: [],
    entityRefs: [],
    parsedManpower: null,
    aiStatus: 'unprocessed',
    aiRunId: null,
    aiAppliedRefs: [],
    createdAt: new Date(t0).toISOString(),
  };
  const author = {
    email: 'saha@ornek.test',
    isAdmin: false,
    accessLevel: 'editor',
    permissionProfileId: 'editor',
    chatModuleLevel: 'edit',
  };
  const other = { ...author, email: 'diger@ornek.test' };
  const pm = { ...other, email: 'pm@ornek.test', isModerator: true };
  const admin = {
    ...other,
    email: 'admin@ornek.test',
    isAdmin: true,
    accessLevel: 'admin',
  };

  let p = getChatMessageActionPolicy(baseMsg, author, t0 + 5000);
  assert.ok(p.canEdit && p.canDelete);
  assert.equal(p.deleteRemainingMs, 10000);
  assert.equal(p.editRemainingMs, 55000);
  p = getChatMessageActionPolicy(baseMsg, author, t0 + 20000);
  assert.ok(p.canEdit && !p.canDelete, '20 s: edit only');
  p = getChatMessageActionPolicy(baseMsg, author, t0 + 61000);
  assert.ok(!p.canEdit && !p.canDelete, '61 s: nothing');
  assert.ok(
    !getChatMessageActionPolicy(baseMsg, other, t0 + 1000).canEdit,
    'non-author blocked',
  );
  assert.ok(
    !getChatMessageActionPolicy(
      baseMsg,
      { ...author, chatModuleLevel: 'view' },
      t0,
    ).canEdit,
  );
  for (const mod of [pm, admin]) {
    const mp = getChatMessageActionPolicy(baseMsg, mod, t0 + 86400000);
    assert.ok(
      mp.canEdit &&
        mp.canDelete &&
        mp.editRemainingMs === null &&
        mp.isModeratorAction,
    );
  }
  assert.ok(
    !getChatMessageActionPolicy({ ...baseMsg, deletedAt: 'x' }, admin, t0)
      .canEdit,
  );
  assert.ok(
    !getChatMessageActionPolicy(
      { ...baseMsg, messageType: 'broadcast', broadcastFromMessageId: 'm-0' },
      author,
      t0,
    ).canDelete,
  );

  const mirror = buildBroadcastMirrorMessage(baseMsg, 'ch-2');
  const edited = applyChatMessageEdit(
    [baseMsg, mirror],
    'm-1',
    '  yeni metin ',
    'PM@ornek.test',
    '2026-12-17T10:00:30.000Z',
  );
  assert.equal(edited[0].body, 'yeni metin');
  assert.equal(edited[0].editHistory.length, 1);
  assert.equal(edited[0].editHistory[0].body, 'ilk metin');
  assert.equal(edited[0].editHistory[0].editedBy, 'pm@ornek.test');
  assert.equal(edited[1].body, 'yeni metin', 'broadcast mirror follows edit');
  assert.equal(
    applyChatMessageEdit(edited, 'm-1', '   ', 'x', 'y'),
    edited,
    'empty edit ignored',
  );
  const deleted = applyChatMessageSoftDelete(
    edited,
    'm-1',
    'saha@ornek.test',
    '2026-12-17T10:00:40.000Z',
  );
  assert.equal(deleted.length, 2, 'soft delete keeps rows');
  assert.ok(
    deleted.every((m) => m.deletedAt && m.deletedByEmail === 'saha@ornek.test'),
  );
  assert.equal(formatChatCountdown(9100), '10 sn');
  assert.equal(formatChatCountdown(60000), '1 dk');

  const editSql = await fs.readFile(
    new URL(
      '../supabase/migrations/20261217c_chat_message_edit_delete_windows.sql',
      import.meta.url,
    ),
    'utf8',
  );
  const schemaSql = await fs.readFile(
    new URL('../supabase/schema.sql', import.meta.url),
    'utf8',
  );
  for (const src of [editSql, schemaSql]) {
    assert.ok(src.includes('guard_chat_message_edit_delete'));
    assert.ok(
      src.includes("interval '18 seconds'") &&
        src.includes("interval '63 seconds'"),
    );
    assert.ok(src.includes("discipline_role = 'project_manager'"));
    assert.ok(src.includes('propagate_broadcast_chat_message_change'));
  }
}

// ---------------------------------------------------------------------
// v1.8.1 · Follow-up punch notes <-> Kanban bidirectional sync
// ---------------------------------------------------------------------
{
  const samplePunch = {
    id: 'punch-101-05-1',
    phase: 3,
    description: '[Pafta 101-05] Duvar hatası elektrik odası',
    owner: 'Enes Kaan Karabay',
    dueDate: null,
    status: 'Açık',
    closingNote: '',
    notes: [
      '[21.12.2026 · Enes Kaan Karabay]: Duvar sağa kaydırılacak, 2m derinlik bırakılacak',
    ],
    createdAt: '2026-12-21',
    linkedKanbanCode: 'SH-077',
  };
  const sampleKanban = {
    code: 'SH-077',
    subject: '[101-05] Duvar hatası elektrik odası',
    discipline: 'İnce İşler',
    owner: 'Enes Kaan Karabay',
    dueDate: null,
    status: 'Açık',
    source: '1. Kat | Normal | todo | Mahal Punch [101-05#punch-101-05-1]',
    decision:
      '[21.12.2026 · Enes Kaan Karabay]: Mahal Faz 3 eksik kaydından açıldı.',
    closingDocument: '',
  };

  // 1) Punch -> Kanban note sync
  const kanbanPatch = buildConfirmationPatchFromPunchUpdate({
    existingConfirmation: sampleKanban,
    roomCode: '101-05',
    punch: samplePunch,
    patch: { notes: samplePunch.notes },
    actorName: 'Enes Kaan Karabay',
    dateStr: '21.12.2026',
  });
  assert.ok(
    kanbanPatch && kanbanPatch.decision,
    'Punch follow-up note should patch Kanban decision',
  );
  assert.ok(
    kanbanPatch.decision.includes(
      '101-05 mahal notu: Duvar sağa kaydırılacak, 2m derinlik bırakılacak',
    ),
  );

  // 2) Deduplication: re-syncing same note produces null
  const dupKanbanPatch = buildConfirmationPatchFromPunchUpdate({
    existingConfirmation: { ...sampleKanban, decision: kanbanPatch.decision },
    roomCode: '101-05',
    punch: samplePunch,
    patch: { notes: samplePunch.notes },
    actorName: 'Enes Kaan Karabay',
    dateStr: '21.12.2026',
  });
  assert.equal(
    dupKanbanPatch,
    null,
    'Duplicate punch note should not re-append to Kanban',
  );

  // 3) Kanban -> Punch note sync (even when closingNote is already non-empty)
  const punchWithClosing = { ...samplePunch, closingNote: 'İlk kapanış notu' };
  const updatedDecision = `${kanbanPatch.decision}\n[21.12.2026 · Saha Şefi]: İmalat tamamlandı, elektrik tavası kurtarıldı`;
  const punchPatch = buildPunchPatchFromConfirmationUpdate({
    existingConfirmation: { ...sampleKanban, decision: kanbanPatch.decision },
    patch: { decision: updatedDecision },
    punch: punchWithClosing,
  });
  assert.ok(
    punchPatch && Array.isArray(punchPatch.notes),
    'Kanban note should sync back to punch.notes',
  );
  assert.equal(punchPatch.notes.length, 2);
  assert.ok(
    punchPatch.notes[1].includes(
      'İmalat tamamlandı, elektrik tavası kurtarıldı',
    ),
  );
}

// ---------------------------------------------------------------------
// v1.9.0 · Non-Google Email OTP helpers
// ---------------------------------------------------------------------
{
  assert.equal(
    normalizeAuthEmail('  Ali.Veli@Firma.COM '),
    'ali.veli@firma.com',
  );
  assert.ok(isValidAuthEmail('ali@firma.com'));
  assert.ok(isValidAuthEmail('ekip@outlook.com'));
  assert.ok(!isValidAuthEmail('gecersiz'));
  assert.ok(!isValidAuthEmail('bosluk@firma .com'));
}

// ---------------------------------------------------------------------
// v1.9.1 · QR Standards (V1–V10, 8-mask), Room Resolver & Auth Deep-Link
// ---------------------------------------------------------------------
{
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];

  const gfMul = (a, b) =>
    a === 0 || b === 0 ? 0 : GF_EXP[(GF_LOG[a] + GF_LOG[b]) % 255];

  const polyEval = (coeffs, pt) => {
    let acc = 0;
    for (const c of coeffs) acc = gfMul(acc, pt) ^ c;
    return acc;
  };

  const DECODER_SPECS = {
    21: { v: 1, data: 16, ec: 10, blocks: 1, align: [] },
    25: { v: 2, data: 28, ec: 16, blocks: 1, align: [6, 18] },
    29: { v: 3, data: 44, ec: 26, blocks: 1, align: [6, 22] },
    33: { v: 4, data: 64, ec: 18, blocks: 2, align: [6, 26] },
    37: { v: 5, data: 86, ec: 24, blocks: 2, align: [6, 30] },
    41: { v: 6, data: 108, ec: 16, blocks: 4, align: [6, 34] },
    45: { v: 7, data: 124, ec: 18, blocks: 4, align: [6, 22, 38] },
    49: { v: 8, data: 154, ec: 22, blocks: 4, align: [6, 24, 42] },
    53: { v: 9, data: 182, ec: 22, blocks: 5, align: [6, 26, 46] },
    57: { v: 10, data: 216, ec: 26, blocks: 5, align: [6, 28, 50] },
  };

  const FORMAT_WORDS_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
  ];

  const maskFn = (mask, r, c) => {
    switch (mask) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7:
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        return false;
    }
  };

  const decodeQr = (matrix) => {
    const size = matrix.length;
    const spec = DECODER_SPECS[size];
    assert.ok(spec, `Unexpected QR size ${size}`);

    // Read both format strips and confirm exact match to ECC M + mask 0..7
    const tlRows = [0, 1, 2, 3, 4, 5, 7, 8];
    const tlCols = [7, 5, 4, 3, 2, 1, 0];
    let fmtTopLeft = 0;
    for (let i = 0; i < 8; i += 1) {
      if (matrix[tlRows[i]][8]) fmtTopLeft |= 1 << i;
    }
    for (let i = 0; i < 7; i += 1) {
      if (matrix[8][tlCols[i]]) fmtTopLeft |= 1 << (i + 8);
    }
    let fmtOther = 0;
    for (let i = 0; i < 8; i += 1) {
      if (matrix[8][size - 1 - i]) fmtOther |= 1 << i;
    }
    for (let i = 0; i < 7; i += 1) {
      if (matrix[size - 7 + i][8]) fmtOther |= 1 << (i + 8);
    }
    assert.equal(
      fmtTopLeft,
      fmtOther,
      `Format info mismatch for V${spec.v}: ${fmtTopLeft} vs ${fmtOther}`,
    );
    const mask = FORMAT_WORDS_M.indexOf(fmtTopLeft);
    assert.ok(
      mask >= 0 && mask <= 7,
      `Invalid ECC-M format word 0x${fmtTopLeft.toString(16)} for V${spec.v}`,
    );

    // Check BCH(18,6) version info for V7+
    if (spec.v >= 7) {
      let rem = spec.v;
      for (let i = 0; i < 12; i += 1) {
        rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      }
      const expectedVer = (spec.v << 12) | rem;
      let trVer = 0;
      let blVer = 0;
      for (let i = 0; i < 18; i += 1) {
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        if (matrix[a][b]) trVer |= 1 << i;
        if (matrix[b][a]) blVer |= 1 << i;
      }
      assert.equal(
        trVer,
        expectedVer,
        `Top-right version info bad for V${spec.v}`,
      );
      assert.equal(
        blVer,
        expectedVer,
        `Bottom-left version info bad for V${spec.v}`,
      );
    }

    // Build reserved map
    const reserved = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false),
    );
    const markBox = (r0, c0, r1, c1) => {
      for (let r = Math.max(0, r0); r <= Math.min(size - 1, r1); r += 1) {
        for (let c = Math.max(0, c0); c <= Math.min(size - 1, c1); c += 1) {
          reserved[r][c] = true;
        }
      }
    };
    markBox(0, 0, 8, 8);
    markBox(0, size - 8, 8, size - 1);
    markBox(size - 8, 0, size - 1, 8);
    for (const rc of spec.align) {
      for (const cc of spec.align) {
        if (
          (rc <= 8 && cc <= 8) ||
          (rc <= 8 && cc >= size - 9) ||
          (rc >= size - 9 && cc <= 8)
        ) {
          continue;
        }
        markBox(rc - 2, cc - 2, rc + 2, cc + 2);
      }
    }
    for (let i = 0; i < size; i += 1) {
      reserved[6][i] = true;
      reserved[i][6] = true;
    }
    if (spec.v >= 7) {
      markBox(0, size - 11, 5, size - 9);
      markBox(size - 11, 0, size - 9, 5);
    }

    // Read zigzag bits and unmask
    const rawBits = [];
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col -= 1;
      for (let step = 0; step < size; step += 1) {
        const r = upward ? size - 1 - step : step;
        for (const offset of [0, -1]) {
          const c = col + offset;
          if (reserved[r][c]) continue;
          const dark = Boolean(matrix[r][c]);
          rawBits.push((dark ? 1 : 0) ^ (maskFn(mask, r, c) ? 1 : 0));
        }
      }
      upward = !upward;
    }

    const totalCodewords = spec.data + spec.ec * spec.blocks;
    const codewords = [];
    for (let i = 0; i < totalCodewords; i += 1) {
      let byte = 0;
      for (let b = 0; b < 8; b += 1) {
        byte = (byte << 1) | (rawBits[i * 8 + b] ?? 0);
      }
      codewords.push(byte);
    }

    // De-interleave equal or uneven RS blocks
    const shortLen = Math.floor(spec.data / spec.blocks);
    const numLong = spec.data % spec.blocks;
    const numShort = spec.blocks - numLong;
    const dataBlocks = Array.from({ length: spec.blocks }, () => []);
    const eccBlocks = Array.from({ length: spec.blocks }, () => []);
    const maxLen = shortLen + (numLong > 0 ? 1 : 0);
    let idx = 0;
    for (let i = 0; i < maxLen; i += 1) {
      for (let b = 0; b < spec.blocks; b += 1) {
        const len = b < numShort ? shortLen : shortLen + 1;
        if (i < len) dataBlocks[b].push(codewords[idx++]);
      }
    }
    for (let i = 0; i < spec.ec; i += 1) {
      for (let b = 0; b < spec.blocks; b += 1) {
        eccBlocks[b].push(codewords[idx++]);
      }
    }

    // Verify RS syndrome == 0 for every block
    for (let b = 0; b < spec.blocks; b += 1) {
      const fullBlock = [...dataBlocks[b], ...eccBlocks[b]];
      for (let i = 0; i < spec.ec; i += 1) {
        assert.equal(
          polyEval(fullBlock, GF_EXP[i]),
          0,
          `RS syndrome failed for V${spec.v} block ${b} root ${i}`,
        );
      }
    }

    // Decode Byte Mode stream
    const stream = [];
    for (const block of dataBlocks) {
      for (const byte of block) {
        for (let bit = 7; bit >= 0; bit -= 1) {
          stream.push((byte >> bit) & 1);
        }
      }
    }
    const readBits = (start, len) => {
      let val = 0;
      for (let i = 0; i < len; i += 1) val = (val << 1) | stream[start + i];
      return val;
    };
    assert.equal(readBits(0, 4), 0b0100, `Expected Byte Mode for V${spec.v}`);
    const countLen = spec.v >= 10 ? 16 : 8;
    const byteCount = readBits(4, countLen);
    const bytes = new Uint8Array(byteCount);
    for (let i = 0; i < byteCount; i += 1) {
      bytes[i] = readBits(4 + countLen + i * 8, 8);
    }
    return {
      version: spec.v,
      mask,
      text: new TextDecoder().decode(bytes),
    };
  };

  const qrCases = [
    { label: 'V1 short', expectedV: 1, text: 'hi' },
    { label: 'V2 short url', expectedV: 2, text: 'https://a.co/?r=1' },
    {
      label: 'V3 room url',
      expectedV: 3,
      text: 'https://example.com/?room=PRJ%2F101%2F401',
    },
    {
      label: 'V4 room url',
      expectedV: 4,
      text: 'https://example.com/?room=PRJ%2F101%2F401-EXTRA',
    },
    {
      label: 'V5 subpath url',
      expectedV: 5,
      text: 'https://demo.github.io/santiye-proje-yonetim/?room=PRJ%2F319%2F101-A',
    },
    {
      label: 'V7 120 bytes',
      expectedV: 7,
      text: `https://example.com/?room=${'A'.repeat(94)}`,
    },
    {
      label: 'V8 145 bytes uneven blocks',
      expectedV: 8,
      text: `https://example.com/?room=${'B'.repeat(119)}`,
    },
    {
      label: 'V9 170 bytes uneven blocks',
      expectedV: 9,
      text: `https://example.com/?room=${'C'.repeat(144)}`,
    },
    {
      label: 'V10 195 bytes 16-bit count',
      expectedV: 10,
      text: `https://example.com/?room=${'D'.repeat(169)}`,
    },
    {
      label: 'UTF-8 Turkish chars',
      expectedV: 3,
      text: 'https://example.com/?room=AĞÇÖŞÜ-İ',
    },
  ];

  for (const tc of qrCases) {
    const matrix = buildQrMatrix(tc.text);
    const decoded = decodeQr(matrix);
    assert.equal(decoded.version, tc.expectedV, `${tc.label} version`);
    assert.equal(decoded.text, tc.text, `${tc.label} round-trip decode`);

    const svg = decodeURIComponent(
      buildQrSvgDataUri(tc.text).replace(
        'data:image/svg+xml;charset=utf-8,',
        '',
      ),
    );
    const expectedTotal = matrix.length + 8;
    assert.ok(
      svg.includes(`viewBox="0 0 ${expectedTotal} ${expectedTotal}"`),
      `${tc.label} must have ISO quiet zone 4`,
    );
    assert.ok(
      svg.includes('fill="#000000"'),
      `${tc.label} must render modules in pure #000000`,
    );
  }

  // Room resolver & floor-ordered sorting
  const rRoof = createDefaultRoomHandover({
    code: 'PRJ/101/401',
    name: 'Çatı Ofis',
    floor: '3. Kat / Çatı (03 FFL · +11,085 m)',
    areaSqm: 20,
    regime: 'İdari / Sosyal',
  });
  const rBasement = createDefaultRoomHandover({
    code: 'PRJ/902/001',
    name: 'Bodrum Depo',
    floor: 'Bodrum Kat (-01 FFL · -3,99 m)',
    areaSqm: 30,
    regime: 'Kuru Alan',
  });
  const rGround = createDefaultRoomHandover({
    code: 'PRJ/305/101',
    name: 'Zemin Üretim',
    floor: 'Zemin Kat (00 FFL · ±0,00 m)',
    areaSqm: 40,
    regime: 'Islak Üretim',
  });
  const rSplitB = createDefaultRoomHandover({
    code: 'PRJ/319/101-B',
    name: 'Bölünmüş Mahal B',
    floor: '1. Kat (01 FFL · +3,62 m)',
    areaSqm: 12,
    regime: 'Kuru Alan',
  });
  const rSplitA = createDefaultRoomHandover({
    code: 'PRJ/319/101-A',
    name: 'Bölünmüş Mahal A',
    floor: '1. Kat (01 FFL · +3,62 m)',
    areaSqm: 12,
    regime: 'Kuru Alan',
  });
  const rSecond = createDefaultRoomHandover({
    code: 'PRJ/200/301',
    name: 'İkinci Kat',
    floor: '2. Kat (02 FFL · +7,29 m)',
    areaSqm: 25,
    regime: 'Kuru Alan',
  });
  const samplePool = [rRoof, rSecond, rSplitB, rGround, rSplitA, rBasement];

  assert.equal(
    resolveRoomByCode(samplePool, '  prj/101/401 ')?.code,
    'PRJ/101/401',
  );
  assert.equal(
    resolveRoomByCode(samplePool, 'PRJ/319/101')?.code,
    'PRJ/319/101-A',
    'Split room hotspot should prefer -A',
  );
  assert.equal(
    resolveRoomByCode(samplePool, 'PRJ-101-401')?.code,
    'PRJ/101/401',
    'Separator-normalized code should resolve',
  );
  assert.equal(
    resolveRoomByCode(samplePool, 'PRJ/999/999'),
    null,
    'Missing room code must return null',
  );

  const sortedRooms = sortRoomsByFloorAndCode(samplePool);
  assert.deepEqual(
    sortedRooms.map((r) => r.code),
    [
      'PRJ/902/001',
      'PRJ/305/101',
      'PRJ/319/101-A',
      'PRJ/319/101-B',
      'PRJ/200/301',
      'PRJ/101/401',
    ],
  );

  // Deep-link URL builders & parsers
  assert.equal(
    buildRoomDeepLinkUrl('PRJ/101/401', {
      origin: 'https://example.com',
      pathname: '/',
    }),
    'https://example.com/?room=PRJ%2F101%2F401',
  );
  assert.equal(
    buildRoomDeepLinkUrl('PRJ/319/101-A', {
      origin: 'https://demo.github.io',
      pathname: '/santiye-proje-yonetim/index.html',
    }),
    'https://demo.github.io/santiye-proje-yonetim/?room=PRJ%2F319%2F101-A',
  );
  assert.deepEqual(
    parseDeepLinkFromSearch('?room=%20PRJ%2F101%2F401%20&code=abc'),
    { room: 'PRJ/101/401', view: '', channel: '' },
  );
  assert.equal(parseDeepLinkFromSearch('?code=abc'), null);
  assert.equal(
    buildAuthRedirectUrl(
      'https://example.com',
      '/',
      '?code=noise&room=PRJ%2F101%2F401',
    ),
    'https://example.com/?room=PRJ%2F101%2F401',
  );
  assert.equal(
    buildAuthRedirectUrl(
      'https://demo.github.io',
      '/santiye-proje-yonetim/index.html',
      '?channel=genel',
    ),
    'https://demo.github.io/santiye-proje-yonetim/?channel=genel',
  );
  assert.equal(
    buildAuthRedirectUrl('https://example.com', '/', '?code=only-auth'),
    'https://example.com/',
  );
}

// ---------------------------------------------------------------------
// v2.0.0 · Vector PDF HD Scale, Measurement, Calibration & Snap Tests
// ---------------------------------------------------------------------
{
  // 1. Scale denominator extraction
  assert.equal(
    extractScaleDenominatorFromText('Scale: 1 : 100  Status: S-04'),
    100,
  );
  assert.equal(extractScaleDenominatorFromText('ÖLÇEK 1/50 · Rev 02'), 50);
  assert.equal(extractScaleDenominatorFromText('Plan 1:200 · 16.12.2026'), 200);
  assert.equal(
    extractScaleDenominatorFromText('PRJ/101/401 DOOR TYPOLOGY (1/2)'),
    undefined,
  );

  // 2. ISO paper detection & exact A1 1:100 math
  assert.equal(detectIsoPaperLabel(840.99, 593.98), 'A1');
  assert.equal(detectIsoPaperLabel(1189, 841), 'A0');
  const a1Scale = resolveDrawingScale({
    width: 3200,
    height: 2261,
    pdfWidthMm: 841,
    pdfHeightMm: 594,
    scaleDenominator: 100,
  });
  assert.equal(a1Scale.source, 'pdf-auto');
  assert.ok(Math.abs(a1Scale.metersPerPercentX - 0.841) < 1e-9);
  assert.ok(Math.abs(a1Scale.metersPerPercentY - 0.594) < 1e-9);

  // 10% horizontal span on A1 1:100 = 8.41 m, 10% vertical span = 5.94 m
  assert.ok(
    Math.abs(
      computeSegmentLengthMeters(
        { xPercent: 10, yPercent: 20 },
        { xPercent: 20, yPercent: 20 },
        a1Scale.metersPerPercentX,
        a1Scale.metersPerPercentY,
      ) - 8.41,
    ) < 1e-9,
  );
  assert.ok(
    Math.abs(
      computeSegmentLengthMeters(
        { xPercent: 10, yPercent: 20 },
        { xPercent: 10, yPercent: 30 },
        a1Scale.metersPerPercentX,
        a1Scale.metersPerPercentY,
      ) - 5.94,
    ) < 1e-9,
  );

  // 3. 2-point isotropic calibration recovery
  const cal = computeCalibrationFromTwoPoints(
    { xPercent: 10, yPercent: 20 },
    { xPercent: 20, yPercent: 20 },
    8.41,
    841 / 594,
    841,
  );
  assert.ok(cal);
  assert.ok(Math.abs(cal.metersPerPercentX - 0.841) < 1e-6);
  assert.ok(Math.abs(cal.metersPerPercentY - 0.594) < 1e-6);
  assert.equal(cal.impliedScaleDenominator, 100);

  // Calibration priority vs manual override
  const calibratedResolved = resolveDrawingScale({
    width: 3200,
    height: 2261,
    pdfWidthMm: 841,
    pdfHeightMm: 594,
    scaleDenominator: 100,
    calibratedMetersPerPercentX: 0.4205,
    calibratedMetersPerPercentY: 0.297,
  });
  assert.equal(calibratedResolved.source, 'two-point');
  assert.equal(calibratedResolved.scaleDenominator, 50);

  const manualOverride = resolveDrawingScale(
    {
      width: 3200,
      height: 2261,
      pdfWidthMm: 841,
      pdfHeightMm: 594,
      calibratedMetersPerPercentX: 0.4205,
      calibratedMetersPerPercentY: 0.297,
    },
    200,
  );
  assert.equal(manualOverride.source, 'manual-scale');
  assert.ok(Math.abs(manualOverride.metersPerPercentX - 1.682) < 1e-6);

  // 4. Polyline & Polygon (10 m x 5 m rectangle on A1 1:100 -> 50 m², 30 m perimeter)
  const dx10m = 10 / a1Scale.metersPerPercentX;
  const dy5m = 5 / a1Scale.metersPerPercentY;
  const rectPts = [
    { xPercent: 20, yPercent: 20 },
    { xPercent: 20 + dx10m, yPercent: 20 },
    { xPercent: 20 + dx10m, yPercent: 20 + dy5m },
    { xPercent: 20, yPercent: 20 + dy5m },
  ];
  const polyMetrics = computePolygonMetrics(
    rectPts,
    a1Scale.metersPerPercentX,
    a1Scale.metersPerPercentY,
  );
  assert.ok(Math.abs(polyMetrics.areaSqm - 50) < 1e-6);
  assert.ok(Math.abs(polyMetrics.perimeterMeters - 30) < 1e-6);

  const lineMetrics = computePolylineMetrics(
    rectPts.slice(0, 3),
    a1Scale.metersPerPercentX,
    a1Scale.metersPerPercentY,
  );
  assert.ok(Math.abs(lineMetrics.totalLengthMeters - 15) < 1e-6);

  // 5. Physical Ortho Snap (true 0° and 45° on rectangular A1 sheet)
  const ortho0 = applyOrthoSnap(
    { xPercent: 20, yPercent: 20 },
    { xPercent: 30, yPercent: 20.4 },
    a1Scale.metersPerPercentX,
    a1Scale.metersPerPercentY,
    45,
  );
  assert.ok(Math.abs(ortho0.yPercent - 20) < 1e-6);

  const ortho45 = applyOrthoSnap(
    { xPercent: 20, yPercent: 20 },
    {
      xPercent: 20 + 5 / a1Scale.metersPerPercentX,
      yPercent: 20 + 4.8 / a1Scale.metersPerPercentY,
    },
    a1Scale.metersPerPercentX,
    a1Scale.metersPerPercentY,
    45,
  );
  const dxM45 = (ortho45.xPercent - 20) * a1Scale.metersPerPercentX;
  const dyM45 = (ortho45.yPercent - 20) * a1Scale.metersPerPercentY;
  assert.ok(
    Math.abs(dxM45 - dyM45) < 1e-6,
    '45° ortho snap must be physically isotropic',
  );

  // 6. Vector vertex snap
  const vertices = [
    { xPercent: 25.12, yPercent: 30.45 },
    { xPercent: 60.0, yPercent: 70.0 },
  ];
  const hit = findNearestVectorVertex(
    { xPercent: 25.3, yPercent: 30.5 },
    vertices,
    0.5,
    0.5,
  );
  assert.deepEqual(hit, { xPercent: 25.12, yPercent: 30.45 });
  assert.equal(
    findNearestVectorVertex({ xPercent: 40, yPercent: 40 }, vertices, 0.5, 0.5),
    null,
  );

  // 7. Formatting & Pin summary
  assert.equal(formatMeasureLength(0.854), '85,4 cm');
  assert.equal(formatMeasureLength(4.256), '4,26 m');
  assert.equal(formatMeasureArea(24.651), '24,65 m²');
  const note = buildMeasurementSummaryText(
    {
      id: 'm1',
      mode: 'area',
      points: rectPts,
      totalLengthMeters: 30,
      segmentMeters: [10, 5, 10, 5],
      areaSqm: 50,
      perimeterMeters: 30,
      scaleLabel: a1Scale.label,
    },
    '101-01',
  );
  assert.ok(note.includes('50,00 m²') && note.includes('30,00 m'));

  // 8. Visible sheet bounds for vector PDF viewport tile (4x zoom centered)
  const zoomedBounds = computeVisibleSheetBounds({
    stageWidth: 800,
    stageHeight: 600,
    rawWidth: 3200,
    rawHeight: 2261,
    scale: 2,
    panX: 0,
    panY: 0,
    rotation: 0,
    padRatio: 0,
  });
  // At 2x scale, 800px stage spans 400 sheet px centered around 1600 -> [1400..1800]/3200 = [0.4375..0.5625]
  assert.ok(Math.abs(zoomedBounds.u0 - 0.4375) < 1e-6);
  assert.ok(Math.abs(zoomedBounds.u1 - 0.5625) < 1e-6);

  // 8b. Coverage check avoids redundant tile re-renders inside buffered bounds
  const bufferedTile = { u0: 0.35, v0: 0.3, u1: 0.65, v1: 0.7 };
  assert.equal(
    isVisibleBoundsCoveredByTile({
      visible: { u0: 0.4, v0: 0.35, u1: 0.6, v1: 0.65 },
      tile: bufferedTile,
      currentScale: 1.04,
      tileScale: 1.0,
      currentRotation: 0,
      tileRotation: 0,
    }),
    true,
  );
  assert.equal(
    isVisibleBoundsCoveredByTile({
      visible: { u0: 0.4, v0: 0.35, u1: 0.68, v1: 0.65 },
      tile: bufferedTile,
      currentScale: 1.0,
      tileScale: 1.0,
      currentRotation: 0,
      tileRotation: 0,
    }),
    false,
  );
  assert.equal(
    isVisibleBoundsCoveredByTile({
      visible: { u0: 0.4, v0: 0.35, u1: 0.6, v1: 0.65 },
      tile: bufferedTile,
      currentScale: 1.2,
      tileScale: 1.0,
      currentRotation: 0,
      tileRotation: 0,
    }),
    false,
  );
  assert.equal(
    isVisibleBoundsCoveredByTile({
      visible: { u0: 0.4, v0: 0.35, u1: 0.6, v1: 0.65 },
      tile: bufferedTile,
      currentScale: 1.0,
      tileScale: 1.0,
      currentRotation: 90,
      tileRotation: 0,
    }),
    false,
  );

  // 8c. Double-buffered renderPdfViewportTile: cancel safety & per-page serialization
  const createdScratches = [];
  let targetDrawCount = 0;
  let targetClearCount = 0;
  const targetCtx = {
    clearRect: () => {
      targetClearCount += 1;
    },
    drawImage: () => {
      targetDrawCount += 1;
    },
  };
  const targetCanvas = {
    width: 0,
    height: 0,
    style: { left: '', top: '', width: '', height: '' },
    getContext: () => targetCtx,
    ownerDocument: {
      createElement: () => {
        const scratch = {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => undefined,
          }),
        };
        createdScratches.push(scratch);
        return scratch;
      },
    },
  };

  let activeRenders = 0;
  let maxConcurrentRenders = 0;
  const renderDeferreds = [];
  const mockPage = {
    getViewport: ({ scale }) => ({ width: 841 * scale, height: 594 * scale }),
    render: () => {
      activeRenders += 1;
      maxConcurrentRenders = Math.max(maxConcurrentRenders, activeRenders);
      let resolveFn;
      let rejectFn;
      const promise = new Promise((res, rej) => {
        resolveFn = res;
        rejectFn = rej;
      }).finally(() => {
        activeRenders -= 1;
      });
      renderDeferreds.push({ resolveFn, rejectFn });
      return {
        promise,
        cancel: () => {
          rejectFn(new Error('RenderingCancelledException'));
        },
      };
    },
  };

  const firstTileBounds = { u0: 0.2, v0: 0.1, u1: 0.8, v1: 0.9 };
  const firstTask = renderPdfViewportTile({
    page: mockPage,
    canvas: targetCanvas,
    bounds: firstTileBounds,
    rawWidth: 3200,
    rawHeight: 2261,
    effectiveScale: 1,
    dpr: 1,
    maxCanvasDim: 1024,
  });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(renderDeferreds.length, 1);
  renderDeferreds[0].resolveFn();
  const firstResult = await firstTask.promise;
  assert.ok(firstResult.width > 0 && firstResult.height > 0);
  assert.equal(targetDrawCount, 1);
  assert.equal(targetClearCount, 1);
  assert.equal(targetCanvas.width, firstResult.width);
  assert.equal(targetCanvas.height, firstResult.height);
  assert.equal(targetCanvas.style.left, '20%');
  assert.equal(createdScratches[0].width, 0);
  assert.equal(createdScratches[0].height, 0);

  // Start render #2, cancel it mid-flight, and start render #3 right away
  const secondTask = renderPdfViewportTile({
    page: mockPage,
    canvas: targetCanvas,
    bounds: { u0: 0.5, v0: 0.5, u1: 0.9, v1: 0.9 },
    rawWidth: 3200,
    rawHeight: 2261,
    effectiveScale: 1.5,
    dpr: 1,
    maxCanvasDim: 1024,
  });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(renderDeferreds.length, 2);
  secondTask.cancel();
  await assert.rejects(() => secondTask.promise);

  // Cancelled render must NOT touch target canvas bitmap or style bounds
  assert.equal(targetDrawCount, 1);
  assert.equal(targetClearCount, 1);
  assert.equal(targetCanvas.width, firstResult.width);
  assert.equal(targetCanvas.height, firstResult.height);
  assert.equal(targetCanvas.style.left, '20%');
  assert.equal(createdScratches[1].width, 0);
  assert.equal(createdScratches[1].height, 0);

  // Start render #3 and immediately supersede it with render #4 before #3 resolves
  const thirdTask = renderPdfViewportTile({
    page: mockPage,
    canvas: targetCanvas,
    bounds: { u0: 0.1, v0: 0.1, u1: 0.5, v1: 0.5 },
    rawWidth: 3200,
    rawHeight: 2261,
    effectiveScale: 1,
    dpr: 1,
    maxCanvasDim: 1024,
  });
  await new Promise((r) => setTimeout(r, 0));
  const fourthTask = renderPdfViewportTile({
    page: mockPage,
    canvas: targetCanvas,
    bounds: { u0: 0.0, v0: 0.2, u1: 0.6, v1: 0.8 },
    rawWidth: 3200,
    rawHeight: 2261,
    effectiveScale: 1,
    dpr: 1,
    maxCanvasDim: 1024,
  });
  await assert.rejects(() => thirdTask.promise);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(renderDeferreds.length, 4);
  renderDeferreds[3].resolveFn();
  await fourthTask.promise;
  assert.equal(maxConcurrentRenders, 1);
  assert.equal(targetDrawCount, 2);
  assert.equal(targetCanvas.style.left, '0%');
  assert.equal(createdScratches[3].width, 0);
  assert.equal(createdScratches[3].height, 0);

  // 9. PDF metadata & calibration round-trip through merge & catalog manifest
  const vectorSheet = {
    ...existingSheetA,
    pdfStoragePath: 'uploads/MIM-101-01/C01.pdf',
    pdfWidthMm: 841,
    pdfHeightMm: 594,
    scaleDenominator: 100,
    calibratedMetersPerPercentX: 0.841,
    calibratedMetersPerPercentY: 0.594,
    revisions: [
      {
        ...existingSheetA.revisions[0],
        pdfStoragePath: 'uploads/MIM-101-01/C01.pdf',
        pdfWidthMm: 841,
        pdfHeightMm: 594,
        scaleDenominator: 100,
      },
    ],
  };
  const serialized = serializeDrawingCatalogManifest([vectorSheet], 'PRJ-01');
  const parsed = parseDrawingCatalogManifest(serialized);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.sheets[0]?.pdfStoragePath, 'uploads/MIM-101-01/C01.pdf');
  assert.equal(parsed.sheets[0]?.pdfWidthMm, 841);
  assert.equal(parsed.sheets[0]?.pdfHeightMm, 594);
  assert.equal(parsed.sheets[0]?.scaleDenominator, 100);
  assert.equal(parsed.sheets[0]?.calibratedMetersPerPercentX, 0.841);
  assert.equal(
    parsed.sheets[0]?.revisions[0]?.pdfStoragePath,
    'uploads/MIM-101-01/C01.pdf',
  );

  // Scale detection via PDF text extractor
  const extractedWithScale = extractMetadataAndHotspotsFromPdfTextItems(
    [
      { str: '101-01', transform: [1, 0, 0, 1, 2900, 180] },
      { str: 'Scale: 1 : 100', transform: [1, 0, 0, 1, 2900, 140] },
    ],
    3200,
    2261,
  );
  assert.equal(extractedWithScale.detectedScaleDenominator, 100);
}

console.log(
  'Plan import, schedule, sample room QA/QC, post-ceramic gas & fire piping, 4-discipline quorum/conflicts/photos, QR, role lock, procurement, manpower, OOXML .xlsx, admin access, Drive folder & archive helpers, zero-deletion hardening, Kanban, Auto Weekly Report, AI Master Sync, editor roles, drawing hotspot extraction, BOQ progress, My Field Desk, Daily Digest, PM fast-track, bidirectional Punch<->Kanban sync, Open-Core, Project Profile/Admin, Documents v2, white-label HTML/PWA, Hero Banner, Assignee Picker, RBAC Permission Profiles, v1.5.0 6-Channel Site Chat/AI Triage & v1.6.0 Ultra-Live Sync/Web Push & v1.7.0 Frontier AI Provider Catalog & v1.8.0 Chat Edit/Delete Windows & v1.9.1 ISO QR v1-10/Deep-Link/Room Resolver & v2.0.0 Vector PDF HD/Scale/Measurement tests passed.',
);
