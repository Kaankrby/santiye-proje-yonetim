import {
  appendIssueNote,
  inferIssueFloor,
  nextIssueCode,
  normalizeIssueDiscipline,
  parseIssueNotes,
  serializeIssueSource,
  transitionIssueStage,
  type IssueDiscipline,
  type IssueFloor,
  type IssuePriority,
} from './field-issues.ts';
import type { ConfirmationImport } from './plan-import.ts';
import type {
  PunchItem,
  PunchStatus,
  RoomHandover,
  RoomPhaseNumber,
} from './room-handover.ts';

export type PunchKanbanLinkRef = {
  roomCode: string;
  punchId: string;
};

export type ConfirmationSyncPatch = Partial<
  Pick<
    ConfirmationImport,
    | 'subject'
    | 'discipline'
    | 'owner'
    | 'dueDate'
    | 'status'
    | 'source'
    | 'decision'
    | 'closingDocument'
  >
>;

const PUNCH_LINK_REGEX =
  /(?:Mahal\s+Punch\s*\[|\[Punch:\s*)([^\]#\s]+)#([^\]\s]+)\]/i;

function normalizeCode(value: string | undefined | null): string {
  return (value ?? '').trim().toUpperCase();
}

export function formatPunchLinkTag(roomCode: string, punchId: string): string {
  return `Mahal Punch [${normalizeCode(roomCode)}#${punchId.trim()}]`;
}

export function parsePunchLinkFromConfirmation(
  item: Pick<ConfirmationImport, 'source' | 'decision' | 'closingDocument'>,
): PunchKanbanLinkRef | null {
  const candidates = [item.source, item.decision, item.closingDocument];
  for (const text of candidates) {
    if (!text) continue;
    const match = PUNCH_LINK_REGEX.exec(text);
    if (match?.[1] && match[2]) {
      return {
        roomCode: normalizeCode(match[1]),
        punchId: match[2].trim(),
      };
    }
  }
  return null;
}

export function inferIssueFloorFromRoom(
  room: Pick<RoomHandover, 'code' | 'name' | 'floor' | 'specs'>,
): IssueFloor {
  const floorKey = room.specs?.floorKey ?? '';
  if (floorKey === '-01 FFL') return 'Bodrum Kat';
  if (floorKey === '00 FFL') return 'Zemin Kat';
  if (floorKey === '01 FFL') return '1. Kat';
  if (floorKey === '02 FFL') return '2. Kat';
  if (floorKey === '03 FFL') return 'Çatı Katı';
  return inferIssueFloor(`${room.floor} ${room.code} ${room.name}`);
}

export function inferIssueDisciplineFromPunch(
  punch: Pick<PunchItem, 'phase' | 'description' | 'owner'>,
): IssueDiscipline {
  const combined = `${punch.description} ${punch.owner}`.trim();
  const normalized = combined.toLocaleLowerCase('tr-TR');
  const hasExplicitKeyword =
    /sıhhi|sihhi|tesisat|pimaş|gider|drenaj|yağ|mekanik|hvac|havalandırma|soğutma|soğuk|dkp|davlumbaz|elektrik|yangın|yangin|vrv|fcu|mep|kaba|çelik|celik|statik|grout|yıkım|moloz|isg|kuyu|platform|şaft|satın alma|satin alma|rack|işletme|işveren|mutfak|asansör|ihale|tedarik|cam bölme|kapı paketi|seramik|şap|sap|yalıtım|yalitim|kapı|duvar|döşeme|boya|süpürgelik|asma tavan/.test(
      normalized,
    );
  if (hasExplicitKeyword) {
    return normalizeIssueDiscipline(combined);
  }
  if (punch.phase === 1) return 'Kaba İnşaat';
  if (punch.phase === 2) return 'Mekanik & HVAC';
  if (punch.phase === 5) return 'IT & Satın Alma';
  return 'İnce İşler';
}

export function findLinkedConfirmationForPunch(
  roomCode: string,
  punch: Pick<PunchItem, 'id' | 'linkedKanbanCode'>,
  confirmations: readonly ConfirmationImport[],
): ConfirmationImport | null {
  const directCode = normalizeCode(punch.linkedKanbanCode);
  if (directCode) {
    const byCode = confirmations.find(
      (item) => normalizeCode(item.code) === directCode,
    );
    if (byCode) return byCode;
  }

  const targetRoom = normalizeCode(roomCode);
  const targetPunchId = punch.id.trim();
  if (!targetRoom || !targetPunchId) return null;

  return (
    confirmations.find((item) => {
      const link = parsePunchLinkFromConfirmation(item);
      return (
        link !== null &&
        link.roomCode === targetRoom &&
        link.punchId === targetPunchId
      );
    }) ?? null
  );
}

export function findLinkedPunchForConfirmation(
  confirmation: Pick<
    ConfirmationImport,
    'code' | 'source' | 'decision' | 'closingDocument'
  >,
  rooms: readonly RoomHandover[],
): { room: RoomHandover; punch: PunchItem } | null {
  const link = parsePunchLinkFromConfirmation(confirmation);
  if (link) {
    const matchedRoom = rooms.find(
      (room) => normalizeCode(room.code) === link.roomCode,
    );
    if (matchedRoom) {
      const matchedPunch = matchedRoom.punchList.find(
        (punch) => punch.id.trim() === link.punchId,
      );
      if (matchedPunch) {
        return { room: matchedRoom, punch: matchedPunch };
      }
    }
  }

  const targetKanbanCode = normalizeCode(confirmation.code);
  if (!targetKanbanCode) return null;

  for (const room of rooms) {
    const matchedPunch = room.punchList.find(
      (punch) => normalizeCode(punch.linkedKanbanCode) === targetKanbanCode,
    );
    if (matchedPunch) {
      return { room, punch: matchedPunch };
    }
  }

  return null;
}

export function buildKanbanConfirmationFromPunch(input: {
  room: Pick<RoomHandover, 'code' | 'name' | 'floor' | 'specs'>;
  punch: PunchItem;
  existingConfirmations: ConfirmationImport[];
  actorName: string;
  codeOverride?: string;
  priorityOverride?: IssuePriority;
  originExtra?: string;
  dateStr?: string;
}): ConfirmationImport {
  const { room, punch, existingConfirmations, actorName } = input;
  const code =
    input.codeOverride?.trim() || nextIssueCode(existingConfirmations, 'SH');
  const roomCode = normalizeCode(room.code);
  const floor = inferIssueFloorFromRoom(room);
  const discipline = inferIssueDisciplineFromPunch(punch);
  const priority: IssuePriority =
    input.priorityOverride ?? (punch.phase <= 2 ? 'Yüksek' : 'Normal');
  const isClosed = punch.status === 'Kapatıldı';
  const stage = isClosed ? 'done' : 'todo';
  const linkTag = formatPunchLinkTag(roomCode, punch.id);
  const origin = input.originExtra?.trim()
    ? `${input.originExtra.trim()} · ${linkTag}`
    : linkTag;

  const subjectPrefix = `[${roomCode} · ${room.name}]`;
  const cleanDescription = punch.description.trim();
  const subject = cleanDescription.toUpperCase().includes(roomCode)
    ? cleanDescription
    : `${subjectPrefix} ${cleanDescription}`;

  let decision = appendIssueNote(
    '',
    `Mahal Faz ${punch.phase} eksik kaydından açıldı (${roomCode} · ${room.name}).`,
    actorName,
    input.dateStr,
  );

  if (punch.closingNote.trim()) {
    decision = appendIssueNote(
      decision,
      `Mahal notu: ${punch.closingNote.trim()}`,
      actorName,
      input.dateStr,
    );
  }

  for (const rawNote of punch.notes ?? []) {
    const cleanBody = rawNote.replace(/^\[[^\]]+\]:\s*/, '').trim();
    if (!cleanBody || decision.includes(cleanBody)) continue;
    decision = appendIssueNote(
      decision,
      `${roomCode} mahal notu: ${cleanBody}`,
      actorName,
      input.dateStr,
    );
  }

  const drivePhotos = (punch.photos ?? []).filter((photo) =>
    Boolean(photo.driveUrl?.trim()),
  );
  for (const photo of drivePhotos) {
    const url = photo.driveUrl?.trim();
    if (!url) continue;
    decision = appendIssueNote(
      decision,
      `Mahal fotoğrafı: ${photo.caption || 'Saha fotoğrafı'} · ${url}`,
      actorName,
      input.dateStr,
    );
  }

  return {
    code,
    subject,
    discipline,
    owner: punch.owner.trim() || 'İlgili taşeron',
    dueDate: punch.dueDate || null,
    status: isClosed ? 'Kapatıldı' : 'Açık',
    source: serializeIssueSource({
      floor,
      priority,
      stage,
      origin,
    }),
    decision,
    closingDocument: isClosed ? `${roomCode} Punch` : '',
  };
}

export function buildPunchFromKanbanConfirmation(input: {
  confirmation: ConfirmationImport;
  phase?: RoomPhaseNumber;
  punchId?: string;
  createdAt?: string;
}): PunchItem {
  const { confirmation } = input;
  const isClosed = confirmation.status === 'Kapatıldı';
  const notes = parseIssueNotes(confirmation.decision);
  const latestNote = notes[notes.length - 1]
    ? notes[notes.length - 1].replace(/^\[[^\]]+\]:\s*/, '').trim()
    : '';
  const closingParts = [latestNote, confirmation.closingDocument.trim()].filter(
    Boolean,
  );

  return {
    id:
      input.punchId?.trim() ||
      `punch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    phase: input.phase ?? 3,
    description: `[Kanban ${confirmation.code}] ${confirmation.subject.trim()}`,
    owner: confirmation.owner.trim() || 'İlgili taşeron',
    dueDate: confirmation.dueDate || null,
    status: isClosed ? 'Kapatıldı' : 'Açık',
    closingNote: isClosed
      ? closingParts.join(' · ') || `${confirmation.code} Kanban’da kapatıldı.`
      : latestNote,
    createdAt: input.createdAt || new Date().toISOString().slice(0, 10),
    photos: [],
    linkedKanbanCode: confirmation.code.trim(),
  };
}

export function buildConfirmationPatchFromPunchUpdate(input: {
  existingConfirmation: ConfirmationImport;
  roomCode: string;
  punch: PunchItem;
  patch: Partial<Pick<PunchItem, 'status' | 'closingNote' | 'notes' | 'photos'>>;
  actorName: string;
  dateStr?: string;
}): ConfirmationSyncPatch | null {
  const { existingConfirmation, punch, patch, actorName, dateStr } = input;
  const roomCode = normalizeCode(input.roomCode);
  const result: ConfirmationSyncPatch = {};
  let nextDecision = existingConfirmation.decision;
  let decisionChanged = false;

  const effectiveClosingNote = (
    patch.closingNote !== undefined ? patch.closingNote : punch.closingNote
  ).trim();

  if (patch.status === 'Kapatıldı') {
    if (existingConfirmation.status !== 'Kapatıldı') {
      const transitioned = transitionIssueStage(existingConfirmation, 'done');
      result.status = transitioned.status;
      result.source = transitioned.source;
      const noteBody = effectiveClosingNote
        ? `${roomCode} mahal eksik kartında kapatıldı: ${effectiveClosingNote}`
        : `${roomCode} mahal eksik kartında kapatıldı.`;
      nextDecision = appendIssueNote(
        nextDecision,
        noteBody,
        actorName,
        dateStr,
      );
      decisionChanged = true;
      if (!existingConfirmation.closingDocument.trim()) {
        result.closingDocument = `${roomCode} Punch`;
      }
    }
  } else if (patch.status === 'Açık') {
    if (existingConfirmation.status === 'Kapatıldı') {
      const transitioned = transitionIssueStage(
        existingConfirmation,
        'in_progress',
      );
      result.status = transitioned.status;
      result.source = transitioned.source;
      const noteBody = effectiveClosingNote
        ? `${roomCode} mahal eksik kartında yeniden açıldı: ${effectiveClosingNote}`
        : `${roomCode} mahal eksik kartında yeniden açıldı.`;
      nextDecision = appendIssueNote(
        nextDecision,
        noteBody,
        actorName,
        dateStr,
      );
      decisionChanged = true;
    }
  }

  if (
    patch.closingNote !== undefined &&
    patch.status === undefined &&
    effectiveClosingNote &&
    !nextDecision.includes(effectiveClosingNote)
  ) {
    nextDecision = appendIssueNote(
      nextDecision,
      `${roomCode} mahal kapanış notu: ${effectiveClosingNote}`,
      actorName,
      dateStr,
    );
    decisionChanged = true;
  }

  const candidateNotes = patch.notes ?? [];
  for (const rawNote of candidateNotes) {
    const cleanBody = rawNote.replace(/^\[[^\]]+\]:\s*/, '').trim();
    if (!cleanBody || nextDecision.includes(cleanBody)) continue;
    nextDecision = appendIssueNote(
      nextDecision,
      `${roomCode} mahal notu: ${cleanBody}`,
      actorName,
      dateStr,
    );
    decisionChanged = true;
  }

  if (Array.isArray(patch.photos)) {
    const newDrivePhotos = patch.photos.filter((photo) => {
      const url = photo.driveUrl?.trim();
      return Boolean(url && !nextDecision.includes(url));
    });
    for (const photo of newDrivePhotos) {
      const url = photo.driveUrl?.trim();
      if (!url) continue;
      nextDecision = appendIssueNote(
        nextDecision,
        `${roomCode} mahal eksik fotoğrafı: ${photo.caption || 'Saha fotoğrafı'} · ${url}`,
        actorName,
        dateStr,
      );
      decisionChanged = true;
    }
  }

  if (decisionChanged) {
    result.decision = nextDecision;
  }

  return Object.keys(result).length > 0 ? result : null;
}

function extractLatestDecisionLines(
  previousDecision: string,
  nextDecision: string | undefined,
): { rawLine: string; cleanText: string } | null {
  if (!nextDecision || nextDecision === previousDecision) return null;
  const prevLines = new Set(parseIssueNotes(previousDecision));
  const nextLines = parseIssueNotes(nextDecision);
  const added = nextLines.filter((line) => !prevLines.has(line));
  const rawLine = added[added.length - 1] ?? nextLines[nextLines.length - 1];
  if (!rawLine) return null;
  return {
    rawLine,
    cleanText: rawLine.replace(/^\[[^\]]+\]:\s*/, '').trim(),
  };
}

export function buildPunchPatchFromConfirmationUpdate(input: {
  existingConfirmation: ConfirmationImport;
  patch: ConfirmationSyncPatch;
  punch: PunchItem;
}): Partial<Pick<PunchItem, 'status' | 'closingNote' | 'notes'>> | null {
  const { existingConfirmation, patch, punch } = input;
  const nextStatus: PunchStatus | undefined =
    patch.status === 'Kapatıldı'
      ? 'Kapatıldı'
      : patch.status === 'Açık' || patch.status === 'Teyit Bekliyor'
        ? 'Açık'
        : undefined;

  const statusChanged = nextStatus !== undefined && nextStatus !== punch.status;

  const latest = extractLatestDecisionLines(
    existingConfirmation.decision,
    patch.decision,
  );
  const latestKanbanNote = latest?.cleanText ?? '';
  const closingDoc = (patch.closingDocument ?? '').trim();

  const result: Partial<Pick<PunchItem, 'status' | 'closingNote' | 'notes'>> =
    {};

  if (statusChanged && nextStatus) {
    result.status = nextStatus;
  }

  if (statusChanged && nextStatus === 'Kapatıldı') {
    const noteParts = [
      latestKanbanNote,
      closingDoc ? `Kanıt: ${closingDoc}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const fallbackNote = `Kanban ${existingConfirmation.code} üzerinden kapatıldı.`;
    const candidateNote = noteParts || fallbackNote;
    if (candidateNote && !punch.closingNote.includes(candidateNote)) {
      result.closingNote = punch.closingNote.trim()
        ? `${punch.closingNote.trim()} · ${candidateNote}`
        : candidateNote;
    }
  } else if (statusChanged && nextStatus === 'Açık') {
    const candidateNote =
      latestKanbanNote ||
      `Kanban ${existingConfirmation.code} üzerinden yeniden açıldı.`;
    if (candidateNote && !punch.closingNote.includes(candidateNote)) {
      result.closingNote = punch.closingNote.trim()
        ? `${punch.closingNote.trim()} · ${candidateNote}`
        : candidateNote;
    }
  } else if (
    !statusChanged &&
    latest &&
    latestKanbanNote &&
    !/mahal\s+(?:eksik\s+kartında|kapanış\s+notu|notu|eksik\s+fotoğrafı)/i.test(
      latestKanbanNote,
    )
  ) {
    const existingNotes = punch.notes ?? [];
    const alreadyInNotes = existingNotes.some(
      (n) => n === latest.rawLine || n.includes(latestKanbanNote),
    );
    if (!alreadyInNotes) {
      result.notes = [...existingNotes, latest.rawLine];
    }
    if (!punch.closingNote.trim()) {
      result.closingNote = latestKanbanNote;
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

export function findUnsyncedOpenRoomPunches(
  rooms: readonly RoomHandover[],
  confirmations: readonly ConfirmationImport[],
): Array<{ room: RoomHandover; punch: PunchItem }> {
  const unsynced: Array<{ room: RoomHandover; punch: PunchItem }> = [];
  for (const room of rooms) {
    for (const punch of room.punchList) {
      if (punch.status !== 'Açık') continue;
      const existing = findLinkedConfirmationForPunch(
        room.code,
        punch,
        confirmations,
      );
      if (!existing) {
        unsynced.push({ room, punch });
      }
    }
  }
  return unsynced;
}

export function buildBulkKanbanSyncFromRooms(input: {
  rooms: readonly RoomHandover[];
  existingConfirmations: ConfirmationImport[];
  actorName: string;
  dateStr?: string;
}): {
  newConfirmations: ConfirmationImport[];
  updatedRooms: RoomHandover[];
} {
  const unsynced = findUnsyncedOpenRoomPunches(
    input.rooms,
    input.existingConfirmations,
  );
  if (unsynced.length === 0) {
    return { newConfirmations: [], updatedRooms: [] };
  }

  const workingConfirmations = [...input.existingConfirmations];
  const newConfirmations: ConfirmationImport[] = [];
  const punchCodeByRoomAndId = new Map<string, Map<string, string>>();

  for (const { room, punch } of unsynced) {
    const confirmation = buildKanbanConfirmationFromPunch({
      room,
      punch,
      existingConfirmations: workingConfirmations,
      actorName: input.actorName,
      dateStr: input.dateStr,
    });
    workingConfirmations.push(confirmation);
    newConfirmations.push(confirmation);

    const roomKey = normalizeCode(room.code);
    const punchMap =
      punchCodeByRoomAndId.get(roomKey) ?? new Map<string, string>();
    punchMap.set(punch.id, confirmation.code);
    punchCodeByRoomAndId.set(roomKey, punchMap);
  }

  const nowIso = new Date().toISOString();
  const updatedRooms: RoomHandover[] = [];
  for (const room of input.rooms) {
    const punchMap = punchCodeByRoomAndId.get(normalizeCode(room.code));
    if (!punchMap || punchMap.size === 0) continue;
    updatedRooms.push({
      ...room,
      punchList: room.punchList.map((punch) => {
        const linkedKanbanCode = punchMap.get(punch.id);
        return linkedKanbanCode ? { ...punch, linkedKanbanCode } : punch;
      }),
      updatedAt: nowIso,
    });
  }

  return { newConfirmations, updatedRooms };
}
