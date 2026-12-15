import type { ConfirmationImport, ConfirmationStatus } from './plan-import';

export const ISSUE_DISCIPLINES = [
  'Sıhhi Tesisat & Altyapı',
  'Kaba İnşaat',
  'Mekanik & HVAC',
  'İnce İşler',
  'IT & Satın Alma',
] as const;

export type IssueDiscipline = (typeof ISSUE_DISCIPLINES)[number];

export const ISSUE_DISCIPLINE_META: Record<
  IssueDiscipline,
  {
    shortLabel: string;
    color: string;
    bg: string;
    border: string;
    dot: string;
  }
> = {
  'Sıhhi Tesisat & Altyapı': {
    shortLabel: 'Tesisat & Altyapı',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    dot: '#2563eb',
  },
  'Kaba İnşaat': {
    shortLabel: 'Kaba İnşaat',
    color: '#c2410c',
    bg: '#fff7ed',
    border: '#fed7aa',
    dot: '#ea580c',
  },
  'Mekanik & HVAC': {
    shortLabel: 'Mekanik & HVAC',
    color: '#0f766e',
    bg: '#f0fdfa',
    border: '#99f6e4',
    dot: '#0d9488',
  },
  'İnce İşler': {
    shortLabel: 'İnce İşler',
    color: '#6d28d9',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    dot: '#7c3aed',
  },
  'IT & Satın Alma': {
    shortLabel: 'IT & Satın Alma',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fde68a',
    dot: '#d97706',
  },
};

export const ISSUE_FLOORS = [
  'Bodrum Kat',
  'Zemin Kat',
  '1. Kat',
  '2. Kat',
  'Çatı Katı',
  'Dış Cephe / Genel',
] as const;

export type IssueFloor = (typeof ISSUE_FLOORS)[number];

export const ISSUE_PRIORITIES = [
  'Kritik',
  'Yüksek',
  'Normal',
  'Düşük',
] as const;

export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export type KanbanStageId =
  | 'todo'
  | 'in_progress'
  | 'review'
  | 'done'
  | 'excluded';

export const KANBAN_STAGES: ReadonlyArray<{
  id: Exclude<KanbanStageId, 'excluded'>;
  label: string;
  shortLabel: string;
  dbStatus: ConfirmationStatus;
}> = [
  {
    id: 'todo',
    label: 'Yapılacaklar',
    shortLabel: 'Yapılacak',
    dbStatus: 'Açık',
  },
  {
    id: 'in_progress',
    label: 'Devam Ediyor',
    shortLabel: 'Devam',
    dbStatus: 'Açık',
  },
  {
    id: 'review',
    label: 'Teyit / Kontrol',
    shortLabel: 'Teyit Bekliyor',
    dbStatus: 'Teyit Bekliyor',
  },
  {
    id: 'done',
    label: 'Kapatıldı',
    shortLabel: 'Kapatıldı',
    dbStatus: 'Kapatıldı',
  },
];

export type IssueMeta = {
  disciplineKey: IssueDiscipline;
  floor: IssueFloor;
  priority: IssuePriority;
  stage: KanbanStageId;
  origin: string;
  notes: string[];
};

export type EnrichedIssue = IssueMeta & {
  item: ConfirmationImport;
};

function normTr(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR');
}

export function normalizeIssueDiscipline(raw: string): IssueDiscipline {
  const n = normTr(raw);
  const exactMatch = ISSUE_DISCIPLINES.find((d) => normTr(d) === n);
  if (exactMatch) {
    return exactMatch;
  }
  const hasWaterproofing = n.includes('yalıtım') || n.includes('yalitim');
  if (
    n.includes('sıhhi') ||
    n.includes('sihhi') ||
    n.includes('tesisat') ||
    n.includes('pimaş') ||
    n.includes('gider') ||
    n.includes('drenaj') ||
    n.includes('yağ') ||
    (!hasWaterproofing && n.includes('su ')) ||
    n === 'sıhhi'
  ) {
    return 'Sıhhi Tesisat & Altyapı';
  }
  if (
    n.includes('satın alma') ||
    n.includes('satin alma') ||
    n.includes('it') ||
    n.includes('rack') ||
    n.includes('işletme') ||
    n.includes('isletme') ||
    n.includes('işveren') ||
    n.includes('isveren') ||
    n.includes('planlama') ||
    n.includes('otomasyon') ||
    n.includes('mutfak') ||
    n.includes('asansör') ||
    n.includes('ihale') ||
    n.includes('tedarik') ||
    n.includes('cam bölme') ||
    n.includes('kapı paketi')
  ) {
    return 'IT & Satın Alma';
  }
  if (
    n.includes('mekanik') ||
    n.includes('hvac') ||
    n.includes('havalandırma') ||
    n.includes('soğutma') ||
    n.includes('sogutma') ||
    n.includes('soğuk') ||
    n.includes('dkp') ||
    n.includes('davlumbaz') ||
    n.includes('elektrik') ||
    n.includes('yangın') ||
    n.includes('yangin') ||
    n.includes('vrv') ||
    n.includes('fcu') ||
    n.includes('mep')
  ) {
    return 'Mekanik & HVAC';
  }
  if (
    n.includes('kaba') ||
    n.includes('çelik') ||
    n.includes('celik') ||
    n.includes('statik') ||
    n.includes('grout') ||
    n.includes('yıkım') ||
    n.includes('moloz') ||
    n.includes('isg') ||
    n.includes('kuyu') ||
    n.includes('platform') ||
    n.includes('şaft')
  ) {
    return 'Kaba İnşaat';
  }
  if (
    n.includes('ince') ||
    n.includes('mimari') ||
    n.includes('seramik') ||
    n.includes('şap') ||
    n.includes('sap') ||
    n.includes('yalıtım') ||
    n.includes('kapı') ||
    n.includes('duvar') ||
    n.includes('döşeme') ||
    n.includes('metraj') ||
    n.includes('qa/qc') ||
    n.includes('kalite') ||
    n.includes('boya')
  ) {
    return 'İnce İşler';
  }
  if (n.includes('saha') || n.includes('proje')) {
    return 'Kaba İnşaat';
  }
  return 'İnce İşler';
}

export function inferIssueFloor(text: string): IssueFloor {
  const n = normTr(text);
  if (n.includes('bodrum') || n.includes('-01 ffl')) {
    return 'Bodrum Kat';
  }
  if (n.includes('zemin') || n.includes('00 ffl')) {
    return 'Zemin Kat';
  }
  if (n.includes('1. kat') || n.includes('1.kat') || n.includes('01 ffl')) {
    return '1. Kat';
  }
  if (n.includes('2. kat') || n.includes('2.kat') || n.includes('02 ffl')) {
    return '2. Kat';
  }
  if (
    n.includes('çatı') ||
    n.includes('cati') ||
    n.includes('3. kat') ||
    n.includes('ofis kat') ||
    n.includes('03 ffl') ||
    n.includes('teras')
  ) {
    return 'Çatı Katı';
  }
  return 'Dış Cephe / Genel';
}

export function serializeIssueSource(opts: {
  floor: IssueFloor;
  priority: IssuePriority;
  stage: KanbanStageId;
  origin?: string;
}): string {
  const parts: string[] = [opts.floor, opts.priority];
  if (opts.stage === 'in_progress') {
    parts.push('Aşama:Devam');
  }
  const cleanOrigin = (opts.origin ?? '')
    .split('|')
    .map((p) => p.trim())
    .filter(
      (p) =>
        p &&
        !ISSUE_FLOORS.includes(p as IssueFloor) &&
        !ISSUE_PRIORITIES.includes(p as IssuePriority) &&
        p !== 'Aşama:Devam',
    )
    .join(' · ');
  if (cleanOrigin) {
    parts.push(cleanOrigin);
  }
  return parts.join(' | ');
}

export function parseIssueNotes(decision: string | null | undefined): string[] {
  return (decision ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function appendIssueNote(
  existingDecision: string,
  note: string,
  actor: string,
  dateLabel?: string,
): string {
  const cleanNote = note.trim();
  if (!cleanNote) return existingDecision;
  const formattedDate =
    dateLabel?.trim() ||
    new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());
  const cleanActor = actor.trim() || 'Saha Ekibi';
  const entry = `[${formattedDate} · ${cleanActor}]: ${cleanNote}`;
  const lines = parseIssueNotes(existingDecision);
  return [...lines, entry].join('\n');
}

export function parseIssueMeta(item: ConfirmationImport): IssueMeta {
  const segments = (item.source ?? '')
    .split('|')
    .map((segment) => segment.trim())
    .filter(Boolean);

  let parsedFloor: IssueFloor | null = null;
  let parsedPriority: IssuePriority | null = null;
  let hasInProgressTag = false;
  const originParts: string[] = [];

  for (const segment of segments) {
    if (ISSUE_FLOORS.includes(segment as IssueFloor)) {
      parsedFloor = segment as IssueFloor;
    } else if (ISSUE_PRIORITIES.includes(segment as IssuePriority)) {
      parsedPriority = segment as IssuePriority;
    } else if (segment === 'Aşama:Devam') {
      hasInProgressTag = true;
    } else {
      originParts.push(segment);
    }
  }

  const combinedText = `${item.code} ${item.subject} ${item.discipline} ${item.source} ${item.decision}`;
  const floor = parsedFloor ?? inferIssueFloor(combinedText);

  let priority: IssuePriority = parsedPriority ?? 'Normal';
  if (!parsedPriority) {
    const n = normTr(combinedText);
    if (
      item.code.startsWith('ACL-') ||
      n.includes('acil') ||
      n.includes('kritik') ||
      n.includes('blokaj') ||
      n.includes('asansör') ||
      n.includes('yalıtım')
    ) {
      priority = 'Kritik';
    } else if (item.status === 'Teyit Bekliyor' || n.includes('yüksek')) {
      priority = 'Yüksek';
    }
  }

  let stage: KanbanStageId = 'todo';
  if (item.status === 'Kapatıldı') {
    stage = 'done';
  } else if (item.status === 'Teyit Bekliyor') {
    stage = 'review';
  } else if (item.status === 'Hariç') {
    stage = 'excluded';
  } else if (hasInProgressTag) {
    stage = 'in_progress';
  }

  const explicitDiscipline = ISSUE_DISCIPLINES.find(
    (d) => normTr(d) === normTr(item.discipline ?? ''),
  );
  const disciplineKey =
    explicitDiscipline ??
    (item.discipline?.trim()
      ? normalizeIssueDiscipline(item.discipline)
      : normalizeIssueDiscipline(item.subject));

  return {
    disciplineKey,
    floor,
    priority,
    stage,
    origin: originParts.join(' · ') || item.source || 'Saha koordinasyonu',
    notes: parseIssueNotes(item.decision),
  };
}

export function enrichIssue(item: ConfirmationImport): EnrichedIssue {
  return {
    item,
    ...parseIssueMeta(item),
  };
}

export function stageToDbStatus(stage: KanbanStageId): ConfirmationStatus {
  if (stage === 'done') return 'Kapatıldı';
  if (stage === 'review') return 'Teyit Bekliyor';
  if (stage === 'excluded') return 'Hariç';
  return 'Açık';
}

export function transitionIssueStage(
  item: ConfirmationImport,
  nextStage: KanbanStageId,
): ConfirmationImport {
  const meta = parseIssueMeta(item);
  const status = stageToDbStatus(nextStage);
  const source = serializeIssueSource({
    floor: meta.floor,
    priority: meta.priority,
    stage: nextStage,
    origin: meta.origin,
  });
  return {
    ...item,
    status,
    source,
  };
}

export function nextIssueCode(
  existing: ConfirmationImport[],
  prefix: 'SH' | 'ACL' | 'TYT' = 'SH',
): string {
  let highest = 0;
  const matcher = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const item of existing) {
    const match = matcher.exec(item.code.trim());
    if (match) {
      const value = Number.parseInt(match[1] ?? '0', 10);
      if (value > highest) highest = value;
    }
  }
  return `${prefix}-${String(highest + 1).padStart(3, '0')}`;
}

export function kanbanStageLabel(stage: KanbanStageId): string {
  if (stage === 'excluded') return 'Hariç';
  return (
    KANBAN_STAGES.find((entry) => entry.id === stage)?.label ?? 'Yapılacaklar'
  );
}

/**
 * Örnek Şantiye Saha & Koordinasyon Kanban Kataloğu (6 anonim başlangıç maddesi)
 */
export const SAMPLE_FIELD_ISSUES_CATALOG: readonly ConfirmationImport[] = [
  {
    code: 'ACL-001',
    subject:
      'Zemin kat ıslak hacim su yalıtımı sızdırmazlık testi ve seramik öncesi onay',
    discipline: 'İnce İşler',
    owner: 'Saha Koordinatörü + Yalıtım Ekibi',
    dueDate: '2026-09-25',
    status: 'Açık',
    source: serializeIssueSource({
      floor: 'Zemin Kat',
      priority: 'Kritik',
      stage: 'in_progress',
      origin: 'Haftalık Saha Kontrolü',
    }),
    decision:
      '[Saha Tespit]: PRJ/101/001 mahallinde 24 saatlik göllenme sızdırmazlık testi tamamlandıktan sonra seramik kaplamaya geçilecek.',
    closingDocument: '',
  },
  {
    code: 'ACL-002',
    subject: 'Dikey ulaşım asansör kuyu rölevesi ve imalat sipariş kilidi',
    discipline: 'Mekanik & HVAC',
    owner: 'Mekanik Koordinatör',
    dueDate: '2026-09-30',
    status: 'Teyit Bekliyor',
    source: serializeIssueSource({
      floor: 'Bodrum Kat',
      priority: 'Kritik',
      stage: 'review',
      origin: 'Kritik Yol Takibi',
    }),
    decision:
      '[Koordinasyon]: Kuyu şakül ve kot ölçüleri tedarikçi ile teyit edilip üretim onayına sunulacak.',
    closingDocument: '',
  },
  {
    code: 'SH-001',
    subject:
      'Ana teknik oda kablo tavası ile havalandırma kanalı kot çakışma çözümü',
    discipline: 'Sıhhi Tesisat & Altyapı',
    owner: 'MEP Koordinasyon Ekibi',
    dueDate: '2026-10-05',
    status: 'Açık',
    source: serializeIssueSource({
      floor: 'Bodrum Kat',
      priority: 'Yüksek',
      stage: 'todo',
      origin: 'Şantiye Koordinasyon Toplantısı',
    }),
    decision:
      'PRJ/002/001 tavan kotunda elektrik tavası alt kota alınarak +3,40 m temiz geçiş korunacak.',
    closingDocument: '',
  },
  {
    code: 'SH-002',
    subject: '1. Kat kuru alan FCU drenaj hatları eğim ve izolasyon kontrolü',
    discipline: 'Mekanik & HVAC',
    owner: 'Mekanik Ekip',
    dueDate: '2026-10-08',
    status: 'Açık',
    source: serializeIssueSource({
      floor: '1. Kat',
      priority: 'Normal',
      stage: 'in_progress',
      origin: 'Saha Turu',
    }),
    decision:
      'PRJ/201/001 mahallindeki yoğuşma drenaj hatları %1 eğim ve kauçuk izolasyonla test edilecek.',
    closingDocument: '',
  },
  {
    code: 'SH-003',
    subject:
      '2. Kat personel soyunma & WC bölümü vitrifiye ve çekvalf montajı',
    discipline: 'Kaba İnşaat',
    owner: 'İnce & Tesisat Ekibi',
    dueDate: '2026-09-18',
    status: 'Kapatıldı',
    source: serializeIssueSource({
      floor: '2. Kat',
      priority: 'Normal',
      stage: 'done',
      origin: 'Haftalık Saha Kontrolü',
    }),
    decision:
      'PRJ/202/001 tesisat basınç testi ve sızdırmazlık kontrolü onaylanarak kapatıldı.',
    closingDocument: 'TUT-2026-09-18',
  },
  {
    code: 'SH-004',
    subject:
      'Çatı ofis katı yükseltilmiş döşeme Floor-Box enerji ve data noktalarının kesinleştirilmesi',
    discipline: 'IT & Satın Alma',
    owner: 'Elektrik & IT Sorumlusu',
    dueDate: '2026-10-12',
    status: 'Açık',
    source: serializeIssueSource({
      floor: 'Çatı Katı',
      priority: 'Yüksek',
      stage: 'todo',
      origin: 'Ofis Yerleşim Revizyonu',
    }),
    decision:
      'PRJ/301/001 toplantı masası altı enerji/UPS ve CAT6A priz kutuları şap öncesi işaretlenecek.',
    closingDocument: '',
  },
];
