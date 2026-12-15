import { APP_NAME, APP_SHORT_NAME } from './app-config.ts';
import { downloadXlsxFile, type MiniXlsxSheet } from './mini-xlsx.ts';
import {
  ROOM_FLOOR_KEYS,
  ROOM_FLOOR_LABELS,
  computeRoomProgress,
  inferFloorKey,
  inferProfileFromRegime,
  type RoomCheckItem,
  type RoomHandover,
  type RoomProfile,
} from './room-handover.ts';

export type BoqTradeRow = {
  id: string;
  title: string;
  subtitle: string;
  unitLabel: string;
  roomCount: number;
  scopeAreaSqm: number;
  completedSqm: number;
  defectiveSqm: number;
  remainingSqm: number;
  percent: number;
};

export type BoqFloorRow = {
  floorKey: string;
  label: string;
  roomCount: number;
  totalAreaSqm: number;
  ceramicDoneSqm: number;
  ceramicTotalSqm: number;
  altFloorDoneSqm: number;
  altFloorTotalSqm: number;
  deliveredSqm: number;
  weightedPercent: number;
};

export type BoqProgressSummary = {
  totalRooms: number;
  totalAreaSqm: number;
  deliveredAreaSqm: number;
  deliveredRooms: number;
  weightedPercent: number;
  ceramicCompletedSqm: number;
  ceramicTotalSqm: number;
  trades: BoqTradeRow[];
  floors: BoqFloorRow[];
};

type TradeDefinition = {
  id: string;
  title: string;
  subtitle: string;
  unitLabel: string;
  matchesRoom: (
    room: RoomHandover,
    profile: RoomProfile,
    floorFinish: string,
  ) => boolean;
  selectItems: (
    room: RoomHandover,
    profile: RoomProfile,
  ) => readonly RoomCheckItem[];
};

const SCREED_PROFILES = new Set<RoomProfile>([
  'wet-production',
  'cooking-bakery',
  'dry-production',
  'social-wet',
  'cold-room',
]);

const WATERPROOF_PROFILES = new Set<RoomProfile>([
  'wet-production',
  'cooking-bakery',
  'social-wet',
  'cold-room',
]);

const CERAMIC_PROFILES = new Set<RoomProfile>([
  'wet-production',
  'cooking-bakery',
  'cold-room',
  'dry-production',
  'social-wet',
]);

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function safeArea(areaSqm: number | null | undefined): number {
  return typeof areaSqm === 'number' && Number.isFinite(areaSqm) && areaSqm > 0
    ? areaSqm
    : 0;
}

function selectByCodes(
  checklist: readonly RoomCheckItem[],
  codes: readonly string[],
): RoomCheckItem[] {
  const codeSet = new Set(codes);
  return checklist.filter((item) => codeSet.has(item.code));
}

function isCeramicRoom(profile: RoomProfile, floorFinish: string): boolean {
  return CERAMIC_PROFILES.has(profile) || /seramik/i.test(floorFinish);
}

function isHardenedConcreteRoom(
  profile: RoomProfile,
  floorFinish: string,
): boolean {
  return profile === 'basement-storage' || /sertleştirici/i.test(floorFinish);
}

function isRaisedFloorCarpetRoom(
  profile: RoomProfile,
  floorFinish: string,
): boolean {
  return (
    profile === 'roof-office' || /yükseltilmiş|karo halı/i.test(floorFinish)
  );
}

const TRADE_DEFINITIONS: readonly TradeDefinition[] = [
  {
    id: 'wall_plaster',
    title: 'Bölme Duvar & Sıva Altyapısı',
    subtitle:
      'Duvar, zemin altı pis su/süzgeç ve sıva kalemleri (1.1, 1.4, 1.5)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile) => profile !== 'cold-room',
    selectItems: (room) => selectByCodes(room.checklist, ['1.1', '1.4', '1.5']),
  },
  {
    id: 'screed_concrete',
    title: 'Zemin Şap & Eğim Betonu',
    subtitle: 'Eğim şapı ve soğuk oda Q188 koruma şapı (2.1 / +2.4)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile) => SCREED_PROFILES.has(profile),
    selectItems: (room, profile) =>
      selectByCodes(
        room.checklist,
        profile === 'cold-room' ? ['2.1', '2.4'] : ['2.1'],
      ),
  },
  {
    id: 'waterproofing_insulation',
    title: 'Su & Isı Yalıtımı',
    subtitle:
      'Sürme su yalıtımı & XPS ısı yalıtımı (Bodrum hariç, Uygulanmaz hariç)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile) => WATERPROOF_PROFILES.has(profile),
    selectItems: (room, profile) =>
      selectByCodes(
        room.checklist,
        profile === 'cold-room' ? ['2.3'] : ['2.3', '2.4'],
      ),
  },
  {
    id: 'ceramic_floor',
    title: 'Endüstriyel Zemin Seramiği & Epoksi Derz',
    subtitle: 'R11/R12 endüstriyel seramik ve kimyasal epoksi derz (3.1)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile, floorFinish) =>
      isCeramicRoom(profile, floorFinish),
    selectItems: (room) => selectByCodes(room.checklist, ['3.1']),
  },
  {
    id: 'hardened_concrete',
    title: 'Direkt Yüzey Sertleştiricili Beton (Bodrum Depolar)',
    subtitle:
      'Helikopter perdahlı beton, kontrol derzi & emprenye (2.2, 2.4, 3.1)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile, floorFinish) =>
      isHardenedConcreteRoom(profile, floorFinish),
    selectItems: (room) => selectByCodes(room.checklist, ['2.2', '2.4', '3.1']),
  },
  {
    id: 'raised_floor_carpet',
    title: 'Yükseltilmiş Döşeme & Karo Halı (Çatı Ofisler)',
    subtitle:
      'Ayak/stringer şasesi, döşeme altı Hold-Point & karo halı (2.3, 2.4, 3.1)',
    unitLabel: 'm²',
    matchesRoom: (_room, profile, floorFinish) =>
      isRaisedFloorCarpetRoom(profile, floorFinish),
    selectItems: (room) => selectByCodes(room.checklist, ['2.3', '2.4', '3.1']),
  },
  {
    id: 'cold_room_panel',
    title: 'Soğuk Oda PIR/PUR Sandviç Panel (Taban Alanı Bazlı)',
    subtitle:
      'Duvar/tavan PIR/PUR sandviç panel & soğuk oda kapıları (3.2, 3.4)',
    unitLabel: 'm² taban',
    matchesRoom: (_room, profile) => profile === 'cold-room',
    selectItems: (room) => selectByCodes(room.checklist, ['3.2', '3.4']),
  },
  {
    id: 'mep_overhead',
    title: 'MEP, DKP & Seramik Sonrası Üstten Yangın/Doğalgaz',
    subtitle:
      'Faz 4 mekanik, DKP, elektrik, üstten yangın & doğalgaz montajları',
    unitLabel: 'm²',
    matchesRoom: () => true,
    selectItems: (room) => room.checklist.filter((item) => item.phase === 4),
  },
];

function computeTradeCompletionForRoom(items: readonly RoomCheckItem[]): {
  applicableCount: number;
  ratio: number;
  hasDefect: boolean;
} {
  const applicable = items.filter((item) => item.status !== 'Uygulanmaz');
  if (applicable.length === 0) {
    return { applicableCount: 0, ratio: 0, hasDefect: false };
  }
  const uygunCount = applicable.filter(
    (item) => item.status === 'Uygun',
  ).length;
  const eksikCount = applicable.filter(
    (item) => item.status === 'Eksik',
  ).length;
  return {
    applicableCount: applicable.length,
    ratio: uygunCount / applicable.length,
    hasDefect: eksikCount > 0,
  };
}

export function computeBoqProgress(
  rooms: readonly RoomHandover[],
): BoqProgressSummary {
  let totalRawArea = 0;
  let deliveredRawArea = 0;
  let deliveredRooms = 0;
  let weightedAreaSum = 0;
  let unweightedPercentSum = 0;

  const tradeAccumulators = TRADE_DEFINITIONS.map((def) => ({
    def,
    roomCount: 0,
    rawScope: 0,
    rawCompleted: 0,
    rawDefective: 0,
  }));

  let finalScope = 0;
  let finalCompleted = 0;
  let finalDefective = 0;

  type FloorAccumulator = {
    floorKey: string;
    label: string;
    roomCount: number;
    rawTotalArea: number;
    rawCeramicDone: number;
    rawCeramicTotal: number;
    rawAltFloorDone: number;
    rawAltFloorTotal: number;
    rawDelivered: number;
    weightedPercentAreaSum: number;
    unweightedPercentSum: number;
  };

  const floorMap = new Map<string, FloorAccumulator>();
  for (const fk of ROOM_FLOOR_KEYS) {
    floorMap.set(fk, {
      floorKey: fk,
      label: ROOM_FLOOR_LABELS[fk],
      roomCount: 0,
      rawTotalArea: 0,
      rawCeramicDone: 0,
      rawCeramicTotal: 0,
      rawAltFloorDone: 0,
      rawAltFloorTotal: 0,
      rawDelivered: 0,
      weightedPercentAreaSum: 0,
      unweightedPercentSum: 0,
    });
  }

  for (const room of rooms) {
    const area = safeArea(room.areaSqm);
    const profile = room.specs?.profile ?? inferProfileFromRegime(room.regime);
    const floorFinish = room.specs?.floorFinish ?? '';
    const resolvedFloorKey =
      room.specs?.floorKey || inferFloorKey(room.floor) || 'Diğer';
    const progress = computeRoomProgress(room);

    totalRawArea += area;
    weightedAreaSum += area * progress.percent;
    unweightedPercentSum += progress.percent;

    if (progress.status === 'Teslim Edildi') {
      deliveredRooms += 1;
      deliveredRawArea += area;
      finalCompleted += area;
    } else if (progress.status === 'Eksikli') {
      finalDefective += area;
    }
    finalScope += area;

    // Accumulate 8 trade packages
    for (const acc of tradeAccumulators) {
      if (!acc.def.matchesRoom(room, profile, floorFinish)) continue;
      const items = acc.def.selectItems(room, profile);
      const { applicableCount, ratio, hasDefect } =
        computeTradeCompletionForRoom(items);
      if (applicableCount === 0) continue;

      acc.roomCount += 1;
      acc.rawScope += area;
      acc.rawCompleted += area * ratio;
      if (hasDefect) {
        acc.rawDefective += area * (1 - ratio);
      }
    }

    // Floor breakdown
    let floorAcc = floorMap.get(resolvedFloorKey);
    if (!floorAcc) {
      floorAcc = {
        floorKey: resolvedFloorKey,
        label:
          resolvedFloorKey in ROOM_FLOOR_LABELS
            ? ROOM_FLOOR_LABELS[
                resolvedFloorKey as keyof typeof ROOM_FLOOR_LABELS
              ]
            : resolvedFloorKey,
        roomCount: 0,
        rawTotalArea: 0,
        rawCeramicDone: 0,
        rawCeramicTotal: 0,
        rawAltFloorDone: 0,
        rawAltFloorTotal: 0,
        rawDelivered: 0,
        weightedPercentAreaSum: 0,
        unweightedPercentSum: 0,
      };
      floorMap.set(resolvedFloorKey, floorAcc);
    }

    floorAcc.roomCount += 1;
    floorAcc.rawTotalArea += area;
    floorAcc.weightedPercentAreaSum += area * progress.percent;
    floorAcc.unweightedPercentSum += progress.percent;
    if (progress.status === 'Teslim Edildi') {
      floorAcc.rawDelivered += area;
    }

    // Ceramic on floor
    let roomCountedAsCeramic = false;
    if (isCeramicRoom(profile, floorFinish)) {
      const ceramicResult = computeTradeCompletionForRoom(
        selectByCodes(room.checklist, ['3.1']),
      );
      if (ceramicResult.applicableCount > 0) {
        roomCountedAsCeramic = true;
        floorAcc.rawCeramicTotal += area;
        floorAcc.rawCeramicDone += area * ceramicResult.ratio;
      }
    }

    // Alternative floor finishes on floor (hardened concrete or raised floor/carpet)
    if (isHardenedConcreteRoom(profile, floorFinish)) {
      const hardResult = computeTradeCompletionForRoom(
        selectByCodes(room.checklist, ['2.2', '2.4', '3.1']),
      );
      if (hardResult.applicableCount > 0) {
        floorAcc.rawAltFloorTotal += area;
        floorAcc.rawAltFloorDone += area * hardResult.ratio;
      }
    } else if (
      !roomCountedAsCeramic &&
      isRaisedFloorCarpetRoom(profile, floorFinish)
    ) {
      const raisedResult = computeTradeCompletionForRoom(
        selectByCodes(room.checklist, ['2.3', '2.4', '3.1']),
      );
      if (raisedResult.applicableCount > 0) {
        floorAcc.rawAltFloorTotal += area;
        floorAcc.rawAltFloorDone += area * raisedResult.ratio;
      }
    }
  }

  const trades: BoqTradeRow[] = tradeAccumulators.map((acc) => {
    const scopeAreaSqm = round1(acc.rawScope);
    const completedSqm = round1(acc.rawCompleted);
    const defectiveSqm = round1(acc.rawDefective);
    const remainingSqm = round1(
      Math.max(0, scopeAreaSqm - completedSqm - defectiveSqm),
    );
    const percent =
      acc.rawScope > 0
        ? Math.min(100, Math.round((acc.rawCompleted / acc.rawScope) * 100))
        : 0;
    return {
      id: acc.def.id,
      title: acc.def.title,
      subtitle: acc.def.subtitle,
      unitLabel: acc.def.unitLabel,
      roomCount: acc.roomCount,
      scopeAreaSqm,
      completedSqm,
      defectiveSqm,
      remainingSqm,
      percent,
    };
  });

  const finalScopeSqm = round1(finalScope);
  const finalCompletedSqm = round1(finalCompleted);
  const finalDefectiveSqm = round1(finalDefective);
  const finalRemainingSqm = round1(
    Math.max(0, finalScopeSqm - finalCompletedSqm - finalDefectiveSqm),
  );
  trades.push({
    id: 'final_handover',
    title: 'Kesin Teslim Onaylı Net Alan',
    subtitle: 'Faz 4→5 kesin teslim onayı verilmiş ve tüm kontrolleri tam alan',
    unitLabel: 'm²',
    roomCount: rooms.length,
    scopeAreaSqm: finalScopeSqm,
    completedSqm: finalCompletedSqm,
    defectiveSqm: finalDefectiveSqm,
    remainingSqm: finalRemainingSqm,
    percent:
      finalScope > 0
        ? Math.min(100, Math.round((finalCompleted / finalScope) * 100))
        : 0,
  });

  const ceramicTrade = trades.find((t) => t.id === 'ceramic_floor');

  const floors: BoqFloorRow[] = Array.from(floorMap.values()).map((acc) => {
    const weightedPercent =
      acc.rawTotalArea > 0
        ? Math.round(acc.weightedPercentAreaSum / acc.rawTotalArea)
        : acc.roomCount > 0
          ? Math.round(acc.unweightedPercentSum / acc.roomCount)
          : 0;
    return {
      floorKey: acc.floorKey,
      label: acc.label,
      roomCount: acc.roomCount,
      totalAreaSqm: round1(acc.rawTotalArea),
      ceramicDoneSqm: round1(acc.rawCeramicDone),
      ceramicTotalSqm: round1(acc.rawCeramicTotal),
      altFloorDoneSqm: round1(acc.rawAltFloorDone),
      altFloorTotalSqm: round1(acc.rawAltFloorTotal),
      deliveredSqm: round1(acc.rawDelivered),
      weightedPercent,
    };
  });

  const weightedPercent =
    totalRawArea > 0
      ? Math.round(weightedAreaSum / totalRawArea)
      : rooms.length > 0
        ? Math.round(unweightedPercentSum / rooms.length)
        : 0;

  return {
    totalRooms: rooms.length,
    totalAreaSqm: round1(totalRawArea),
    deliveredAreaSqm: round1(deliveredRawArea),
    deliveredRooms,
    weightedPercent,
    ceramicCompletedSqm: ceramicTrade?.completedSqm ?? 0,
    ceramicTotalSqm: ceramicTrade?.scopeAreaSqm ?? 0,
    trades,
    floors,
  };
}

export function buildBoqWorkbookSheets(
  summary: BoqProgressSummary,
  projectName: string,
): MiniXlsxSheet[] {
  const reportDate = new Date().toISOString().slice(0, 10);

  const summarySheet: MiniXlsxSheet = {
    name: 'Hakedis_Ozeti',
    headers: ['Gösterge', 'Değer'],
    colWidths: [34, 42],
    rows: [
      ['Proje', projectName || APP_NAME],
      ['Rapor Tarihi', reportDate],
      ['Toplam Mahal Sayısı', summary.totalRooms],
      ['Toplam Net Alan (m²)', summary.totalAreaSqm],
      ['Alan Ağırlıklı Genel İlerleme (%)', summary.weightedPercent],
      ['Seramik Kapsamı (m²)', summary.ceramicTotalSqm],
      ['Seramik Tamamlanan (m²)', summary.ceramicCompletedSqm],
      ['Kesin Teslim Edilen Mahal', summary.deliveredRooms],
      ['Kesin Teslim Edilen Alan (m²)', summary.deliveredAreaSqm],
    ],
  };

  const tradesSheet: MiniXlsxSheet = {
    name: 'Taseron_Is_Paketleri',
    headers: [
      'Paket ID',
      'İş Paketi / Taşeron Kalemi',
      'Kapsam Açıklaması',
      'Birim',
      'Mahal Sayısı',
      'Kapsam (m²)',
      'Tamamlanan (m²)',
      'Eksikli (m²)',
      'Kalan (m²)',
      'İlerleme (%)',
    ],
    colWidths: [22, 42, 48, 12, 13, 15, 16, 14, 14, 14],
    rows: summary.trades.map((row) => [
      row.id,
      row.title,
      row.subtitle,
      row.unitLabel,
      row.roomCount,
      row.scopeAreaSqm,
      row.completedSqm,
      row.defectiveSqm,
      row.remainingSqm,
      row.percent,
    ]),
  };

  const floorsSheet: MiniXlsxSheet = {
    name: 'Kat_Bazli_Metraj',
    headers: [
      'Kat Kodu',
      'Kat Adı',
      'Mahal Sayısı',
      'Toplam Alan (m²)',
      'Seramik Tamamlanan (m²)',
      'Seramik Kapsam (m²)',
      'Sertleştirici / Yüks. Tamamlanan (m²)',
      'Sertleştirici / Yüks. Kapsam (m²)',
      'Kesin Teslim (m²)',
      'Ağırlıklı İlerleme (%)',
    ],
    colWidths: [12, 26, 13, 16, 22, 18, 28, 24, 17, 20],
    rows: summary.floors.map((floor) => [
      floor.floorKey,
      floor.label,
      floor.roomCount,
      floor.totalAreaSqm,
      floor.ceramicDoneSqm,
      floor.ceramicTotalSqm,
      floor.altFloorDoneSqm,
      floor.altFloorTotalSqm,
      floor.deliveredSqm,
      floor.weightedPercent,
    ]),
  };

  return [summarySheet, tradesSheet, floorsSheet];
}

export function exportBoqWorkbookXlsx(
  summary: BoqProgressSummary,
  projectName: string,
): void {
  const sheets = buildBoqWorkbookSheets(summary, projectName);
  const stamp = new Date().toISOString().slice(0, 10);
  const slug =
    (projectName || APP_SHORT_NAME)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'Proje';
  downloadXlsxFile(`${slug}_Metraj_Hakedis_${stamp}.xlsx`, sheets);
}

function formatSqm(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatBoqWhatsAppSummary(
  summary: BoqProgressSummary,
  projectName: string,
): string {
  const today = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const lines = [
    `*${projectName || APP_NAME} — Metraj & Hakediş Özeti (${today})*`,
    '',
    `📐 *Toplam Net Alan:* ${formatSqm(summary.totalAreaSqm)} m² (${summary.totalRooms} mahal)`,
    `📊 *Alan Ağırlıklı İlerleme:* %${summary.weightedPercent}`,
    `🧱 *Zemin Seramiği:* ${formatSqm(summary.ceramicCompletedSqm)} / ${formatSqm(summary.ceramicTotalSqm)} m²`,
    `✅ *Kesin Teslim Alan:* ${formatSqm(summary.deliveredAreaSqm)} m² (${summary.deliveredRooms} mahal)`,
    '',
    '🏗️ *9 İş Paketi Hakediş Durumu:*',
    ...summary.trades.map(
      (row, idx) =>
        `${idx + 1}. ${row.title}: ${formatSqm(row.completedSqm)} / ${formatSqm(row.scopeAreaSqm)} m² (%${row.percent})${row.defectiveSqm > 0 ? ` · ⚠️ ${formatSqm(row.defectiveSqm)} m² eksikli` : ''}`,
    ),
    '',
    '🏢 *Kat Bazlı Dağılım:*',
    ...summary.floors.map(
      (floor) =>
        `• *${floor.floorKey}* (${floor.roomCount} mahal · ${formatSqm(floor.totalAreaSqm)} m²): %${floor.weightedPercent} · Seramik ${formatSqm(floor.ceramicDoneSqm)}/${formatSqm(floor.ceramicTotalSqm)} m²`,
    ),
  ];

  return lines.join('\n');
}
