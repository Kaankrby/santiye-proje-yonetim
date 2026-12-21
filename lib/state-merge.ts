import type { ProcurementPackage } from './procurement.ts';
import {
  defaultRoomSpecs,
  inferFloorKey,
  inferProfileFromRegime,
  parseRoomSpecs,
  type ApprovalRoleId,
  type DisciplineApprovalEntry,
  type DisciplineApprovalNote,
  type FieldPhotoAttachment,
  type PhaseHandover,
  type PunchItem,
  type RoomCheckItem,
  type RoomHandover,
  type RoomProfile,
  type RoomSpecs,
} from './room-handover.ts';
import type { DailyManpowerEntry } from './site-ops.ts';

export { mergeProjectDrawings } from './project-drawings.ts';

/**
 * Merges two daily manpower logs without deleting any existing date entries.
 * Primary entries override secondary entries only for matching dates.
 */
export function mergeManpowerLogs(
  primaryEntries: DailyManpowerEntry[],
  secondaryEntries: DailyManpowerEntry[],
): DailyManpowerEntry[] {
  const byDate = new Map<string, DailyManpowerEntry>();
  for (const entry of secondaryEntries) {
    if (!entry?.date) continue;
    byDate.set(entry.date, { ...entry, trades: { ...entry.trades } });
  }
  for (const entry of primaryEntries) {
    if (!entry?.date) continue;
    byDate.set(entry.date, { ...entry, trades: { ...entry.trades } });
  }
  return Array.from(byDate.values()).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
}

/**
 * Merges procurement packages by code while preserving every package added on either side.
 */
export function mergeProcurementPackages(
  primaryPackages: ProcurementPackage[],
  secondaryPackages: ProcurementPackage[],
): ProcurementPackage[] {
  const orderedCodes: string[] = [];
  const byCode = new Map<string, ProcurementPackage>();

  for (const pkg of primaryPackages) {
    if (!pkg?.code) continue;
    const key = pkg.code.trim().toUpperCase();
    if (!byCode.has(key)) orderedCodes.push(key);
    byCode.set(key, {
      ...pkg,
      linkedTaskCodes: [...(pkg.linkedTaskCodes ?? [])],
    });
  }
  for (const pkg of secondaryPackages) {
    if (!pkg?.code) continue;
    const key = pkg.code.trim().toUpperCase();
    if (!byCode.has(key)) {
      orderedCodes.push(key);
      byCode.set(key, {
        ...pkg,
        linkedTaskCodes: [...(pkg.linkedTaskCodes ?? [])],
      });
    }
  }
  return orderedCodes
    .map((key) => byCode.get(key))
    .filter((pkg): pkg is ProcurementPackage => Boolean(pkg));
}

/**
 * Merges document-to-Drive URL mappings without dropping non-empty links from either side.
 */
export function mergeDocumentDriveLinks(
  primaryLinks: Record<string, string>,
  secondaryLinks: Record<string, string>,
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const [code, url] of Object.entries(secondaryLinks)) {
    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    if (cleanUrl) merged[code] = cleanUrl;
  }
  for (const [code, url] of Object.entries(primaryLinks)) {
    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    if (cleanUrl) merged[code] = cleanUrl;
  }
  return merged;
}

function mergePhotoAttachments(
  serverPhotos: FieldPhotoAttachment[] | undefined,
  localPhotos: FieldPhotoAttachment[] | undefined,
): FieldPhotoAttachment[] | undefined {
  const combined = [...(serverPhotos ?? []), ...(localPhotos ?? [])];
  if (combined.length === 0) return undefined;

  const byId = new Map<string, FieldPhotoAttachment>();
  for (const photo of combined) {
    if (!photo?.id) continue;
    const existing = byId.get(photo.id);
    if (!existing) {
      byId.set(photo.id, { ...photo });
      continue;
    }
    const existingSynced =
      existing.driveStatus === 'synced' && Boolean(existing.driveUrl);
    const candidateSynced =
      photo.driveStatus === 'synced' && Boolean(photo.driveUrl);
    if (candidateSynced && !existingSynced) {
      byId.set(photo.id, { ...existing, ...photo });
    } else if (!existingSynced && !candidateSynced) {
      byId.set(photo.id, {
        ...existing,
        ...photo,
        driveUrl: photo.driveUrl || existing.driveUrl,
        driveFileId: photo.driveFileId || existing.driveFileId,
        driveFolderUrl: photo.driveFolderUrl || existing.driveFolderUrl,
      });
    }
  }
  return Array.from(byId.values());
}

function mergeDisciplineApprovals(
  serverEntries: DisciplineApprovalEntry[] | undefined,
  localEntries: DisciplineApprovalEntry[] | undefined,
): DisciplineApprovalEntry[] | undefined {
  const combined = [...(serverEntries ?? []), ...(localEntries ?? [])];
  if (combined.length === 0) return undefined;

  const byRole = new Map<ApprovalRoleId, DisciplineApprovalEntry>();
  for (const entry of combined) {
    if (!entry?.role) continue;
    const existing = byRole.get(entry.role);
    if (!existing) {
      byRole.set(entry.role, {
        ...entry,
        photos: [...(entry.photos ?? [])],
      });
      continue;
    }

    const mergedPhotos =
      mergePhotoAttachments(existing.photos, entry.photos) ?? [];
    const existingPending = existing.decision === 'Bekliyor';
    const candidatePending = entry.decision === 'Bekliyor';

    let chosen = existing;
    if (existingPending && !candidatePending) {
      chosen = entry;
    } else if (!existingPending && candidatePending) {
      chosen = existing;
    } else {
      const existingTime = existing.updatedAt ?? '';
      const candidateTime = entry.updatedAt ?? '';
      if (candidateTime >= existingTime) {
        chosen = entry;
      }
    }

    const combinedNote =
      chosen.note?.trim() || existing.note?.trim() || entry.note?.trim() || '';

    byRole.set(entry.role, {
      ...chosen,
      note: combinedNote,
      photos: mergedPhotos,
    });
  }
  return Array.from(byRole.values());
}

function mergeApprovalNotes(
  serverNotes: DisciplineApprovalNote[] | undefined,
  localNotes: DisciplineApprovalNote[] | undefined,
): DisciplineApprovalNote[] | undefined {
  const combined = [...(serverNotes ?? []), ...(localNotes ?? [])];
  if (combined.length === 0) return undefined;

  const byId = new Map<string, DisciplineApprovalNote>();
  for (const note of combined) {
    if (!note?.id) continue;
    const existing = byId.get(note.id);
    if (!existing) {
      byId.set(note.id, {
        ...note,
        photos: [...(note.photos ?? [])],
      });
      continue;
    }
    byId.set(note.id, {
      ...existing,
      ...note,
      text: note.text?.trim() ? note.text : existing.text,
      photos: mergePhotoAttachments(existing.photos, note.photos) ?? [],
    });
  }
  return Array.from(byId.values()).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}

function mergeChecklistItems(
  serverList: RoomCheckItem[],
  localList: RoomCheckItem[],
): RoomCheckItem[] {
  const localByKey = new Map<string, RoomCheckItem>();
  for (const item of localList) {
    localByKey.set(item.code || item.id, item);
  }
  const seenKeys = new Set<string>();

  const merged = serverList.map((serverItem) => {
    const key = serverItem.code || serverItem.id;
    seenKeys.add(key);
    const localItem = localByKey.get(key);
    if (!localItem) return serverItem;

    const mergedPhotos = mergePhotoAttachments(
      serverItem.photos,
      localItem.photos,
    );
    const note = localItem.note?.trim()
      ? localItem.note
      : serverItem.note || '';
    const status =
      localItem.status && localItem.status !== 'Bekliyor'
        ? localItem.status
        : serverItem.status;

    return {
      ...serverItem,
      status,
      note,
      checkedBy: localItem.checkedBy?.trim()
        ? localItem.checkedBy
        : serverItem.checkedBy,
      checkedAt: localItem.checkedAt || serverItem.checkedAt,
      ...(mergedPhotos ? { photos: mergedPhotos } : {}),
    };
  });

  for (const localItem of localList) {
    const key = localItem.code || localItem.id;
    if (!seenKeys.has(key)) {
      merged.push(localItem);
    }
  }

  return merged;
}

function mergeHandoverPhases(
  serverHandovers: PhaseHandover[],
  localHandovers: PhaseHandover[],
): PhaseHandover[] {
  if (serverHandovers.length === 0) {
    return localHandovers.map((stage) => ({ ...stage }));
  }
  const localByCode = new Map(localHandovers.map((h) => [h.code, h]));
  return serverHandovers.map((serverHo) => {
    const localHo = localByCode.get(serverHo.code);
    if (!localHo) return serverHo;

    const mergedApprovals = mergeDisciplineApprovals(
      serverHo.disciplineApprovals,
      localHo.disciplineApprovals,
    );
    const mergedNotes = mergeApprovalNotes(
      serverHo.approvalNotes,
      localHo.approvalNotes,
    );

    const serverFastAt = serverHo.pmFastTrackAt ?? '';
    const localFastAt = localHo.pmFastTrackAt ?? '';
    const hasLocalFast =
      localHo.pmFastTrack !== undefined ||
      localHo.pmFastTrackAt !== undefined ||
      localHo.pmFastTrackBy !== undefined ||
      localHo.pmFastTrackEmail !== undefined ||
      localHo.pmFastTrackNote !== undefined;
    const hasServerFast =
      serverHo.pmFastTrack !== undefined ||
      serverHo.pmFastTrackAt !== undefined ||
      serverHo.pmFastTrackBy !== undefined ||
      serverHo.pmFastTrackEmail !== undefined ||
      serverHo.pmFastTrackNote !== undefined;

    let fastSource: PhaseHandover | null = null;
    if (localFastAt && serverFastAt) {
      fastSource = localFastAt >= serverFastAt ? localHo : serverHo;
    } else if (localFastAt) {
      fastSource = localHo;
    } else if (serverFastAt) {
      fastSource = serverHo;
    } else if (hasLocalFast) {
      fastSource = localHo;
    } else if (hasServerFast) {
      fastSource = serverHo;
    }

    return {
      ...serverHo,
      decision:
        localHo.decision && localHo.decision !== 'Bekliyor'
          ? localHo.decision
          : serverHo.decision,
      approver: localHo.approver?.trim() ? localHo.approver : serverHo.approver,
      checkDate: localHo.checkDate || serverHo.checkDate,
      note: localHo.note?.trim() ? localHo.note : serverHo.note,
      ...(mergedApprovals ? { disciplineApprovals: mergedApprovals } : {}),
      ...(mergedNotes ? { approvalNotes: mergedNotes } : {}),
      ...(fastSource
        ? {
            pmFastTrack: fastSource.pmFastTrack,
            pmFastTrackBy: fastSource.pmFastTrackBy ?? '',
            pmFastTrackEmail: fastSource.pmFastTrackEmail ?? '',
            pmFastTrackAt: fastSource.pmFastTrackAt ?? null,
            pmFastTrackNote: fastSource.pmFastTrackNote ?? '',
          }
        : {}),
    };
  });
}

function mergePunchLists(
  serverList: PunchItem[],
  localList: PunchItem[],
): PunchItem[] {
  const byId = new Map<string, PunchItem>();
  for (const item of serverList) {
    byId.set(item.id, { ...item });
  }
  for (const localItem of localList) {
    const existing = byId.get(localItem.id);
    if (!existing) {
      byId.set(localItem.id, { ...localItem });
      continue;
    }
    const mergedPhotos = mergePhotoAttachments(
      existing.photos,
      localItem.photos,
    );
    const linkedKanbanCode =
      localItem.linkedKanbanCode?.trim() || existing.linkedKanbanCode?.trim();
    const mergedNotes = Array.from(
      new Set(
        [...(existing.notes ?? []), ...(localItem.notes ?? [])]
          .map((n) => n.trim())
          .filter(Boolean),
      ),
    );
    byId.set(localItem.id, {
      ...existing,
      ...localItem,
      closingNote: localItem.closingNote?.trim()
        ? localItem.closingNote
        : existing.closingNote,
      ...(mergedNotes.length > 0 ? { notes: mergedNotes } : {}),
      ...(linkedKanbanCode ? { linkedKanbanCode } : {}),
      ...(mergedPhotos ? { photos: mergedPhotos } : {}),
    });
  }
  return Array.from(byId.values());
}

const SPEC_TEXT_KEYS = [
  'floorFinish',
  'wallFinish',
  'ceilingFinish',
  'climateTarget',
  'humidityTarget',
  'beamClearHeight',
  'mepSummary',
  'fireClass',
] as const;

function countCustomSpecFields(specs: RoomSpecs, floor: string): number {
  const defaults = defaultRoomSpecs(specs.profile, specs.floorKey || floor);
  let customCount = 0;
  for (const key of SPEC_TEXT_KEYS) {
    const value = specs[key]?.trim() ?? '';
    if (value && value !== defaults[key]) {
      customCount += 1;
    }
  }
  return customCount;
}

function mergeRoomSpecs(
  serverRoom: RoomHandover,
  localDraft: RoomHandover,
): RoomSpecs | undefined {
  const serverSpecs = parseRoomSpecs(serverRoom.specs, {
    regime: serverRoom.regime,
    floor: serverRoom.floor,
  });
  const localSpecs = parseRoomSpecs(localDraft.specs, {
    regime: localDraft.regime,
    floor: localDraft.floor,
  });

  if (!serverSpecs && !localSpecs) return undefined;
  if (!serverSpecs) return localSpecs ?? undefined;
  if (!localSpecs) return serverSpecs;

  const serverInferredProfile = inferProfileFromRegime(serverRoom.regime);
  const localInferredProfile = inferProfileFromRegime(localDraft.regime);
  const localLooksGeneric =
    localDraft.regime === serverRoom.regime &&
    localSpecs.profile === localInferredProfile &&
    serverSpecs.profile !== serverInferredProfile &&
    countCustomSpecFields(localSpecs, localDraft.floor) === 0;

  const mergedProfile: RoomProfile = localLooksGeneric
    ? serverSpecs.profile
    : localSpecs.profile;
  const mergedFloor = localDraft.floor?.trim() || serverRoom.floor;
  const mergedFloorKey =
    localSpecs.floorKey || serverSpecs.floorKey || inferFloorKey(mergedFloor);

  const serverDefaults = defaultRoomSpecs(
    serverSpecs.profile,
    serverSpecs.floorKey || serverRoom.floor,
  );
  const localDefaults = defaultRoomSpecs(
    localSpecs.profile,
    localSpecs.floorKey || localDraft.floor,
  );
  const mergedDefaults = defaultRoomSpecs(
    mergedProfile,
    mergedFloorKey || mergedFloor,
  );

  const pickSpecField = (key: (typeof SPEC_TEXT_KEYS)[number]): string => {
    const serverValue = serverSpecs[key]?.trim() ?? '';
    const localValue = localSpecs[key]?.trim() ?? '';
    const serverIsCustom =
      Boolean(serverValue) && serverValue !== serverDefaults[key];
    const localIsCustom =
      Boolean(localValue) && localValue !== localDefaults[key];

    if (localIsCustom) return localValue;
    if (serverIsCustom) return serverValue;
    return localValue || serverValue || mergedDefaults[key];
  };

  return {
    profile: mergedProfile,
    floorKey: mergedFloorKey,
    floorFinish: pickSpecField('floorFinish'),
    wallFinish: pickSpecField('wallFinish'),
    ceilingFinish: pickSpecField('ceilingFinish'),
    climateTarget: pickSpecField('climateTarget'),
    humidityTarget: pickSpecField('humidityTarget'),
    beamClearHeight: pickSpecField('beamClearHeight'),
    mepSummary: pickSpecField('mepSummary'),
    fireClass: pickSpecField('fireClass'),
  };
}

/**
 * Losslessly merges a server RoomHandover (on optimistic-lock conflict) with a local draft,
 * ensuring no photos, notes, discipline approvals, punch items, or technical specs are ever lost.
 */
export function mergeRoomHandoverConflict(
  serverRoom: RoomHandover,
  localDraft: RoomHandover,
): RoomHandover {
  const mergedSpecs = mergeRoomSpecs(serverRoom, localDraft);
  return {
    ...serverRoom,
    name: localDraft.name?.trim() || serverRoom.name,
    floor: localDraft.floor?.trim() || serverRoom.floor,
    areaSqm: localDraft.areaSqm ?? serverRoom.areaSqm,
    regime: localDraft.regime || serverRoom.regime,
    recordNo: localDraft.recordNo?.trim() || serverRoom.recordNo,
    checklist: mergeChecklistItems(serverRoom.checklist, localDraft.checklist),
    handovers: mergeHandoverPhases(serverRoom.handovers, localDraft.handovers),
    punchList: mergePunchLists(serverRoom.punchList, localDraft.punchList),
    version: serverRoom.version,
    ...(mergedSpecs ? { specs: mergedSpecs } : {}),
  };
}
