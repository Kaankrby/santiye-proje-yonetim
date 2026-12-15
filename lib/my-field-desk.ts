import type { MyEditorProfile } from './editor-access.ts';
import {
  enrichIssue,
  type EnrichedIssue,
  type IssueDiscipline,
  type IssuePriority,
} from './field-issues.ts';
import type { ConfirmationImport } from './plan-import.ts';
import type { ProcurementPackage } from './procurement.ts';
import type {
  DrawingDiscipline,
  ProjectDrawingSheet,
} from './project-drawings.ts';
import {
  REQUIRED_DISTINCT_APPROVERS,
  ROOM_FLOOR_KEYS,
  ROOM_FLOOR_LABELS,
  analyzeRoomApprovals,
  computeRoomProgress,
  getApprovalRoleMeta,
  inferFloorKey,
  type ApprovalRoleId,
  type PhaseHandover,
  type RoomHandover,
} from './room-handover.ts';

export type PendingApprovalRoomItem = {
  roomCode: string;
  roomName: string;
  floor: string;
  floorKey: string;
  areaSqm: number | null;
  progressPercent: number;
  roomStatus: ReturnType<typeof computeRoomProgress>['status'];
  stageCode: PhaseHandover['code'];
  stageLabel: string;
  hasConflict: boolean;
  conflictCount: number;
  criticalConflictCount: number;
  conflictSummary: string;
  distinctApproverCount: number;
  requiredApprovers: number;
  roleDecision: string;
  reason: string;
};

export type RecommendedSheetItem = {
  id: string;
  code: string;
  title: string;
  floor: ProjectDrawingSheet['floor'];
  discipline: DrawingDiscipline;
  revision: string;
  pinCount: number;
  openPinCount: number;
  hotspotCount: number;
  isDisciplineMatch: boolean;
};

export type ClientExecutiveSummary = {
  targetDeliveryDate: string;
  totalRooms: number;
  deliveredRooms: number;
  totalAreaSqm: number;
  deliveredAreaSqm: number;
  conflictRoomsCount: number;
  pendingClientApprovalCount: number;
  criticalProcurementPackages: ProcurementPackage[];
  floorSummaries: Array<{
    floorKey: string;
    label: string;
    roomCount: number;
    deliveredRooms: number;
    totalAreaSqm: number;
    weightedPercent: number;
  }>;
};

export type MyFieldDeskSummary = {
  roleKey: string;
  roleTitle: string;
  approvalRole: ApprovalRoleId | null;
  isAdminOrGeneral: boolean;
  pendingRoomApprovals: PendingApprovalRoomItem[];
  myOpenKanbanIssues: EnrichedIssue[];
  recommendedSheets: RecommendedSheetItem[];
  clientExecutive: ClientExecutiveSummary;
  counts: {
    pendingApprovals: number;
    openIssues: number;
    recommendedSheets: number;
  };
};

const VALID_APPROVAL_ROLES = new Set<ApprovalRoleId>([
  'site_coordinator',
  'mechanical_coordinator',
  'project_manager',
  'client',
]);

const ROLE_KEY_TO_APPROVAL_ROLE: Record<string, ApprovalRoleId> = {
  isveren: 'client',
  proje_muduru: 'project_manager',
  saha_koordinatoru: 'site_coordinator',
  saha_gorevlisi: 'site_coordinator',
  mekanik_koordinator: 'mechanical_coordinator',
};

const PRIORITY_RANK: Record<IssuePriority, number> = {
  Kritik: 0,
  Yüksek: 1,
  Normal: 2,
  Düşük: 3,
};

function normTr(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR');
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function resolveApprovalRoleForProfile(
  profile: MyEditorProfile | null,
): ApprovalRoleId | null {
  if (!profile) return null;
  if (
    profile.disciplineRole &&
    profile.disciplineRole !== 'admin' &&
    VALID_APPROVAL_ROLES.has(profile.disciplineRole)
  ) {
    return profile.disciplineRole;
  }
  const cleanKey = normTr(profile.roleKey);
  if (cleanKey in ROLE_KEY_TO_APPROVAL_ROLE) {
    return ROLE_KEY_TO_APPROVAL_ROLE[cleanKey] ?? null;
  }
  return null;
}

function findActiveHandoverStage(
  room: RoomHandover,
  approval: ReturnType<typeof analyzeRoomApprovals>,
): PhaseHandover | null {
  if (!room.handovers.length) return null;
  if (approval.hasConflict) {
    const conflictStage = room.handovers.find(
      (stage) => approval.stageAnalyses[stage.code]?.hasConflict,
    );
    if (conflictStage) return conflictStage;
  }
  const nextStage = room.handovers.find((stage) => {
    const analysis = approval.stageAnalyses[stage.code];
    const stageDone =
      stage.decision === 'Kesin Teslim' ||
      stage.decision === 'Uygun' ||
      Boolean(analysis?.quorumMet);
    return !stageDone;
  });
  return nextStage ?? room.handovers[room.handovers.length - 1] ?? null;
}

function hasAnySignatureOnStage(
  stage: PhaseHandover,
  approval: ReturnType<typeof analyzeRoomApprovals>,
): boolean {
  const analysis = approval.stageAnalyses[stage.code];
  if (!analysis) return false;
  return analysis.entries.some((entry) => entry.decision !== 'Bekliyor');
}

function buildPendingRoomApprovals(
  rooms: readonly RoomHandover[],
  approvalRole: ApprovalRoleId | null,
): PendingApprovalRoomItem[] {
  const items: PendingApprovalRoomItem[] = [];

  for (const room of rooms) {
    const progress = computeRoomProgress(room);
    const approval = analyzeRoomApprovals(room);
    const activeStage = findActiveHandoverStage(room, approval);
    if (!activeStage) continue;

    const stageAnalysis = approval.stageAnalyses[activeStage.code];
    const hasAnySignature =
      approval.maxDistinctApprovers > 0 ||
      hasAnySignatureOnStage(activeStage, approval);

    const roleEntry = approvalRole
      ? stageAnalysis?.entries.find((e) => e.role === approvalRole)
      : undefined;
    const roleDecision = roleEntry?.decision ?? 'Bekliyor';

    let include = false;
    let reason = '';

    if (approval.hasConflict) {
      include = true;
      const firstConflict = approval.conflicts[0];
      reason = firstConflict?.title || 'Disiplinler arası onay çakışması';
    } else if (progress.status !== 'Teslim Edildi') {
      if (approvalRole !== null) {
        if (
          roleDecision === 'Bekliyor' &&
          (progress.percent >= 25 || hasAnySignature)
        ) {
          include = true;
          const roleLabel = getApprovalRoleMeta(approvalRole).shortLabel;
          reason = hasAnySignature
            ? `${stageAnalysis?.distinctApproverCount ?? 0}/${REQUIRED_DISTINCT_APPROVERS} imza alındı · ${roleLabel} onayı bekliyor`
            : `Mahal %${progress.percent} tamamlandı · ${roleLabel} değerlendirmesi bekliyor`;
        }
      } else if (
        stageAnalysis &&
        stageAnalysis.distinctApproverCount >= 1 &&
        stageAnalysis.distinctApproverCount < REQUIRED_DISTINCT_APPROVERS
      ) {
        include = true;
        reason = `${stageAnalysis.distinctApproverCount}/${REQUIRED_DISTINCT_APPROVERS} bağımsız onay tamamlandı (quorum devam ediyor)`;
      }
    }

    if (!include) continue;

    items.push({
      roomCode: room.code,
      roomName: room.name,
      floor: room.floor,
      floorKey: room.specs?.floorKey || inferFloorKey(room.floor),
      areaSqm: room.areaSqm,
      progressPercent: progress.percent,
      roomStatus: progress.status,
      stageCode: activeStage.code,
      stageLabel: activeStage.label,
      hasConflict: approval.hasConflict,
      conflictCount: approval.conflictCount,
      criticalConflictCount: approval.criticalConflictCount,
      conflictSummary: approval.conflicts[0]?.detail ?? '',
      distinctApproverCount: stageAnalysis?.distinctApproverCount ?? 0,
      requiredApprovers: REQUIRED_DISTINCT_APPROVERS,
      roleDecision,
      reason,
    });
  }

  return items.sort((a, b) => {
    if (a.hasConflict !== b.hasConflict) return a.hasConflict ? -1 : 1;
    if (a.criticalConflictCount !== b.criticalConflictCount) {
      return b.criticalConflictCount - a.criticalConflictCount;
    }
    if (a.progressPercent !== b.progressPercent) {
      return b.progressPercent - a.progressPercent;
    }
    return a.roomCode.localeCompare(b.roomCode, 'tr-TR');
  });
}

function getRoleDisciplineTargets(
  profile: MyEditorProfile | null,
  approvalRole: ApprovalRoleId | null,
): {
  disciplines: Set<IssueDiscipline>;
  ownerKeywords: string[];
  subjectKeywords: string[];
  includeAllOpen: boolean;
} {
  const roleKey = normTr(profile?.roleKey);
  const isAdmin =
    profile?.isAdmin === true || profile?.disciplineRole === 'admin';

  if (
    roleKey === 'proje_muduru' ||
    approvalRole === 'project_manager' ||
    isAdmin
  ) {
    return {
      disciplines: new Set<IssueDiscipline>([
        'Sıhhi Tesisat & Altyapı',
        'Kaba İnşaat',
        'Mekanik & HVAC',
        'İnce İşler',
        'IT & Satın Alma',
      ]),
      ownerKeywords: ['proje müdürü'],
      subjectKeywords: [],
      includeAllOpen: true,
    };
  }

  if (roleKey === 'isveren' || approvalRole === 'client') {
    return {
      disciplines: new Set<IssueDiscipline>(['IT & Satın Alma']),
      ownerKeywords: ['işveren', 'yönetim'],
      subjectKeywords: ['ihale', 'asansör', 'sipariş'],
      includeAllOpen: false,
    };
  }

  if (
    roleKey === 'mekanik_koordinator' ||
    approvalRole === 'mechanical_coordinator'
  ) {
    return {
      disciplines: new Set<IssueDiscipline>([
        'Mekanik & HVAC',
        'Sıhhi Tesisat & Altyapı',
      ]),
      ownerKeywords: ['mekanik', 'hvac', 'sıhhi', 'dkp', 'soğuk oda'],
      subjectKeywords: [],
      includeAllOpen: false,
    };
  }

  if (roleKey === 'elektrik_koordinatoru') {
    return {
      disciplines: new Set<IssueDiscipline>([]),
      ownerKeywords: ['elektrik', 'it'],
      subjectKeywords: [
        'elektrik',
        'aydınlatma',
        'enerji',
        'güç',
        'pano',
        'data',
        'rack',
        'algılama',
      ],
      includeAllOpen: false,
    };
  }

  if (roleKey === 'mimari_koordinator') {
    return {
      disciplines: new Set<IssueDiscipline>(['İnce İşler']),
      ownerKeywords: ['mimari', 'ince işler', 'seramik'],
      subjectKeywords: ['kapı', 'cam bölme', 'seramik', 'duvar'],
      includeAllOpen: false,
    };
  }

  if (
    roleKey === 'saha_koordinatoru' ||
    roleKey === 'saha_gorevlisi' ||
    approvalRole === 'site_coordinator'
  ) {
    return {
      disciplines: new Set<IssueDiscipline>([
        'Kaba İnşaat',
        'İnce İşler',
        'Sıhhi Tesisat & Altyapı',
      ]),
      ownerKeywords: ['saha', 'şantiye şefi', 'kaba', 'ince işler'],
      subjectKeywords: [],
      includeAllOpen: false,
    };
  }

  if (roleKey === 'kalite_isg') {
    return {
      disciplines: new Set<IssueDiscipline>(['Kaba İnşaat', 'İnce İşler']),
      ownerKeywords: ['isg', 'kalite', 'qa', 'yalıtım'],
      subjectKeywords: ['isg', 'moloz', 'yalıtım', 'yangın', 'test'],
      includeAllOpen: false,
    };
  }

  if (roleKey === 'tedarik_ihale') {
    return {
      disciplines: new Set<IssueDiscipline>(['IT & Satın Alma']),
      ownerKeywords: ['satın alma', 'tedarik', 'ihale'],
      subjectKeywords: ['ihale', 'sipariş', 'fiyat', 'kapı'],
      includeAllOpen: false,
    };
  }

  // Fallback for custom 'diger' or null profile: match roleTitle words or surface critical/high blockers
  const titleText = normTr(profile?.roleTitle);
  const dynamicDisciplines = new Set<IssueDiscipline>();
  const dynamicKeywords: string[] = [];
  if (titleText.includes('soğut') || titleText.includes('mekanik')) {
    dynamicDisciplines.add('Mekanik & HVAC');
    dynamicKeywords.push('soğuk', 'evaporatör', 'mekanik', 'hvac');
  } else if (titleText.includes('elektrik')) {
    dynamicKeywords.push('elektrik', 'pano', 'güç');
  } else if (titleText.includes('mimari') || titleText.includes('ince')) {
    dynamicDisciplines.add('İnce İşler');
  } else {
    dynamicDisciplines.add('Kaba İnşaat');
    dynamicDisciplines.add('İnce İşler');
    dynamicDisciplines.add('Mekanik & HVAC');
    dynamicDisciplines.add('Sıhhi Tesisat & Altyapı');
    dynamicDisciplines.add('IT & Satın Alma');
  }

  return {
    disciplines: dynamicDisciplines,
    ownerKeywords: dynamicKeywords,
    subjectKeywords: dynamicKeywords,
    includeAllOpen: false,
  };
}

function buildMyOpenKanbanIssues(input: {
  confirmations: readonly ConfirmationImport[];
  profile: MyEditorProfile | null;
  actorName: string;
  actorEmail: string;
  approvalRole: ApprovalRoleId | null;
}): EnrichedIssue[] {
  const enriched = input.confirmations
    .map(enrichIssue)
    .filter((entry) => entry.stage !== 'done' && entry.stage !== 'excluded');

  const nameTokens = Array.from(
    new Set(
      [input.actorName, input.profile?.label ?? '']
        .flatMap((val) => normTr(val).split(/[\s,._+-]+/))
        .filter((token) => token.length >= 3),
    ),
  );
  const emailLower = normTr(input.actorEmail || input.profile?.email);
  const emailLocal = emailLower.includes('@')
    ? (emailLower.split('@')[0] ?? '')
    : '';

  const targets = getRoleDisciplineTargets(input.profile, input.approvalRole);

  const matched = enriched.filter((entry) => {
    const ownerNorm = normTr(entry.item.owner);
    const subjectNorm = normTr(entry.item.subject);
    const decisionNorm = normTr(entry.item.decision);

    if (
      emailLower &&
      (ownerNorm.includes(emailLower) ||
        (emailLocal.length >= 4 && ownerNorm.includes(emailLocal)))
    ) {
      return true;
    }

    if (
      nameTokens.some(
        (token) =>
          ownerNorm.includes(token) || decisionNorm.includes(`· ${token}`),
      )
    ) {
      return true;
    }

    if (targets.includeAllOpen) return true;
    if (targets.disciplines.has(entry.disciplineKey)) return true;
    if (targets.ownerKeywords.some((kw) => ownerNorm.includes(kw))) return true;
    if (targets.subjectKeywords.some((kw) => subjectNorm.includes(kw))) {
      return true;
    }
    return false;
  });

  return matched.sort((a, b) => {
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    const dueA = a.item.dueDate || '9999-12-31';
    const dueB = b.item.dueDate || '9999-12-31';
    if (dueA !== dueB) return dueA.localeCompare(dueB);
    return a.item.code.localeCompare(b.item.code, 'tr-TR');
  });
}

function getPreferredDrawingDisciplines(
  profile: MyEditorProfile | null,
  approvalRole: ApprovalRoleId | null,
): DrawingDiscipline[] {
  const roleKey = normTr(profile?.roleKey);
  if (
    roleKey === 'mekanik_koordinator' ||
    approvalRole === 'mechanical_coordinator'
  ) {
    return ['Mekanik & HVAC', 'Mutfak & Üretim', 'Tavan (RCP)'];
  }
  if (roleKey === 'elektrik_koordinatoru') {
    return ['Elektrik & Yangın', 'Tavan (RCP)', 'Mekanik & HVAC'];
  }
  if (roleKey === 'mimari_koordinator') {
    return ['Mimari', 'Tavan (RCP)', 'Mutfak & Üretim'];
  }
  if (roleKey === 'tedarik_ihale') {
    return ['Mutfak & Üretim', 'Mimari'];
  }
  if (roleKey === 'kalite_isg') {
    return ['Mimari', 'Elektrik & Yangın', 'Mekanik & HVAC'];
  }
  if (
    roleKey === 'saha_koordinatoru' ||
    roleKey === 'saha_gorevlisi' ||
    approvalRole === 'site_coordinator'
  ) {
    return ['Mimari', 'Mekanik & HVAC', 'Tavan (RCP)', 'Mutfak & Üretim'];
  }
  return [
    'Mimari',
    'Mutfak & Üretim',
    'Mekanik & HVAC',
    'Tavan (RCP)',
    'Elektrik & Yangın',
  ];
}

function buildRecommendedSheets(
  sheets: readonly ProjectDrawingSheet[],
  profile: MyEditorProfile | null,
  approvalRole: ApprovalRoleId | null,
): RecommendedSheetItem[] {
  const preferred = getPreferredDrawingDisciplines(profile, approvalRole);
  const scored: Array<{ item: RecommendedSheetItem; score: number }> = [];

  for (const sheet of sheets) {
    const withArchive = sheet as ProjectDrawingSheet & { isArchived?: boolean };
    if (withArchive.isArchived === true) continue;

    const pins = Array.isArray(sheet.pins) ? sheet.pins : [];
    const hotspots = Array.isArray(sheet.roomHotspots)
      ? sheet.roomHotspots
      : [];
    const openPinCount = pins.filter((p) => !p.resolved).length;
    const discIdx = preferred.indexOf(sheet.discipline);
    const isDisciplineMatch = discIdx !== -1;

    const score =
      (isDisciplineMatch ? 1000 + (preferred.length - discIdx) * 20 : 0) +
      openPinCount * 50 +
      pins.length * 15 +
      Math.min(hotspots.length, 40);

    scored.push({
      score,
      item: {
        id: sheet.id,
        code: sheet.code,
        title: sheet.title,
        floor: sheet.floor,
        discipline: sheet.discipline,
        revision: sheet.revision,
        pinCount: pins.length,
        openPinCount,
        hotspotCount: hotspots.length,
        isDisciplineMatch,
      },
    });
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.code.localeCompare(b.item.code, 'tr-TR');
    })
    .slice(0, 6)
    .map((entry) => entry.item);
}

function buildClientExecutiveSummary(
  rooms: readonly RoomHandover[],
  procurement: readonly ProcurementPackage[],
): ClientExecutiveSummary {
  let deliveredRooms = 0;
  let totalRawArea = 0;
  let deliveredRawArea = 0;
  let conflictRoomsCount = 0;
  let pendingClientApprovalCount = 0;

  const floorAcc = new Map<
    string,
    {
      floorKey: string;
      label: string;
      roomCount: number;
      deliveredRooms: number;
      rawArea: number;
      weightedPercentSum: number;
      unweightedPercentSum: number;
    }
  >();

  for (const fk of ROOM_FLOOR_KEYS) {
    floorAcc.set(fk, {
      floorKey: fk,
      label: ROOM_FLOOR_LABELS[fk],
      roomCount: 0,
      deliveredRooms: 0,
      rawArea: 0,
      weightedPercentSum: 0,
      unweightedPercentSum: 0,
    });
  }

  for (const room of rooms) {
    const area =
      typeof room.areaSqm === 'number' &&
      Number.isFinite(room.areaSqm) &&
      room.areaSqm > 0
        ? room.areaSqm
        : 0;
    const progress = computeRoomProgress(room);
    const approval = analyzeRoomApprovals(room);

    totalRawArea += area;
    if (progress.status === 'Teslim Edildi') {
      deliveredRooms += 1;
      deliveredRawArea += area;
    }
    if (approval.hasConflict) {
      conflictRoomsCount += 1;
    }

    if (progress.status !== 'Teslim Edildi') {
      const activeStage = findActiveHandoverStage(room, approval);
      if (activeStage) {
        const analysis = approval.stageAnalyses[activeStage.code];
        const clientEntry = analysis?.entries.find((e) => e.role === 'client');
        const hasAnySignature =
          approval.maxDistinctApprovers > 0 ||
          hasAnySignatureOnStage(activeStage, approval);
        if (
          clientEntry?.decision === 'Bekliyor' &&
          (progress.percent >= 25 || hasAnySignature || approval.hasConflict)
        ) {
          pendingClientApprovalCount += 1;
        }
      }
    }

    const fk = room.specs?.floorKey || inferFloorKey(room.floor);
    if (fk && floorAcc.has(fk)) {
      const f = floorAcc.get(fk);
      if (f) {
        f.roomCount += 1;
        f.rawArea += area;
        f.weightedPercentSum += area * progress.percent;
        f.unweightedPercentSum += progress.percent;
        if (progress.status === 'Teslim Edildi') {
          f.deliveredRooms += 1;
        }
      }
    }
  }

  const criticalProcurementPackages = procurement.filter(
    (pkg) =>
      (pkg.stage === 'tender' || pkg.stage === 'ordered') &&
      (pkg.risk === 'Kritik' || pkg.risk === 'Yüksek'),
  );

  const floorSummaries = Array.from(floorAcc.values()).map((f) => ({
    floorKey: f.floorKey,
    label: f.label,
    roomCount: f.roomCount,
    deliveredRooms: f.deliveredRooms,
    totalAreaSqm: round1(f.rawArea),
    weightedPercent:
      f.rawArea > 0
        ? Math.round(f.weightedPercentSum / f.rawArea)
        : f.roomCount > 0
          ? Math.round(f.unweightedPercentSum / f.roomCount)
          : 0,
  }));

  return {
    targetDeliveryDate: '',
    totalRooms: rooms.length,
    deliveredRooms,
    totalAreaSqm: round1(totalRawArea),
    deliveredAreaSqm: round1(deliveredRawArea),
    conflictRoomsCount,
    pendingClientApprovalCount,
    criticalProcurementPackages,
    floorSummaries,
  };
}

export function buildMyFieldDeskSummary(input: {
  profile: MyEditorProfile | null;
  actorName: string;
  actorEmail: string;
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  sheets: ProjectDrawingSheet[];
  procurement: ProcurementPackage[];
  targetDeliveryDate?: string | null;
}): MyFieldDeskSummary {
  const approvalRole = resolveApprovalRoleForProfile(input.profile);
  const isAdminOrGeneral =
    input.profile?.isAdmin === true ||
    input.profile?.disciplineRole === 'admin' ||
    approvalRole === null;

  const pendingRoomApprovals = buildPendingRoomApprovals(
    input.rooms,
    approvalRole,
  );
  const myOpenKanbanIssues = buildMyOpenKanbanIssues({
    confirmations: input.confirmations,
    profile: input.profile,
    actorName: input.actorName,
    actorEmail: input.actorEmail,
    approvalRole,
  });
  const recommendedSheets = buildRecommendedSheets(
    input.sheets,
    input.profile,
    approvalRole,
  );
  const baseExecutive = buildClientExecutiveSummary(
    input.rooms,
    input.procurement,
  );
  const clientExecutive: ClientExecutiveSummary = {
    ...baseExecutive,
    targetDeliveryDate: input.targetDeliveryDate?.trim() || '',
  };

  return {
    roleKey: input.profile?.roleKey || 'diger',
    roleTitle: input.profile?.roleTitle || 'Proje Ekibi',
    approvalRole,
    isAdminOrGeneral,
    pendingRoomApprovals,
    myOpenKanbanIssues,
    recommendedSheets,
    clientExecutive,
    counts: {
      pendingApprovals: pendingRoomApprovals.length,
      openIssues: myOpenKanbanIssues.length,
      recommendedSheets: recommendedSheets.length,
    },
  };
}
