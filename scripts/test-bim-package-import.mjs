import assert from 'node:assert/strict';

import {
  BIM_PACKAGE_FORMAT,
  BIM_PACKAGE_SCHEMA_VERSION,
  BIM_PACKAGE_VERSION,
  applyBimMergePlanToLocalState,
  applyBimMergePlanWithPermissions,
  bimSvgToSafeDataUrl,
  parseBimPackageV1,
  planBimPackageMerge,
  sanitizeBimSvg,
} from '../lib/bim-package-import.ts';
import {
  isDemoDrawingSheet,
  mergeProjectDrawings,
  packProjectDrawingsState,
  parseDrawingCatalogManifest,
  stripDemoDrawingSheets,
  unpackProjectDrawingsState,
} from '../lib/project-drawings.ts';
import { createEmptyProjectProfile } from '../lib/project-profile.ts';
import { createDefaultRoomHandover } from '../lib/room-handover.ts';

function buildSamplePackage(overrides = {}) {
  return {
    format: BIM_PACKAGE_FORMAT,
    schemaVersion: BIM_PACKAGE_SCHEMA_VERSION,
    packageVersion: BIM_PACKAGE_VERSION,
    projectCode: 'TSF-FABRIKA',
    snapshotSha256:
      '45c82faa19008b483bc1fc3f5d55b2bc47bd5d05bca75645f326fa5b26d70a1c',
    exportedAt: '2026-12-22T15:00:00Z',
    exportedAtUtc: '2026-12-22T15:00:00Z',
    source: {
      exporter: 'Parametrically.Solve.JsonExporter',
      exporterVersion: '2.5.2',
      revitVersion: '2026',
      revitBuild: '26.4.10.51',
      documentTitle: 'TSF_Fabrika_R26.rvt',
      documentUid: 'doc-uid-tsf-001',
      isWorkshared: true,
      mappingPreset: 'default',
    },
    summary: {
      levelCount: 1,
      roomCount: 2,
      totalRoomAreaSqm: 68.12,
      drawingCount: 2,
      hotspotCount: 1,
      floorPlanSvgCount: 1,
      documentCount: 2,
      scheduleCount: 1,
      linkCount: 1,
    },
    projectProfile: {
      schemaVersion: 1,
      exportedAt: '2026-12-22T15:00:00Z',
      profile: {
        projectCode: 'TSF-FABRIKA',
        projectName: 'Tarihi Safranbolu Fırını Yeni İmalat',
        location: 'Safranbolu / Karabük',
        siteAddress: 'Safranbolu / Karabük OSB',
        clientCompany: 'TSF Gıda A.Ş.',
        architectFirm: 'Parametrically Architecture',
        parcelInfo: '124/8',
        permitNumber: '2026-445',
        totalAreaSqm: 68.12,
        floorCount: '1 Kat',
        updatedAt: '2026-12-22T15:00:00Z',
      },
    },
    roomCatalog: {
      schemaVersion: 1,
      projectCode: 'TSF-FABRIKA',
      exportedAt: '2026-12-22T15:00:00Z',
      rooms: [
        {
          code: 'TSF/201/001',
          name: 'Pişirme & Fırın Hattı',
          floor: 'Zemin (00 FFL)',
          areaSqm: 48.12,
          regime: 'Islak Üretim',
          recordNo: '9007199254740993',
          specs: {
            profile: 'cooking-bakery',
            floorKey: '00 FFL',
            floorFinish: 'Endüstriyel Kaymaz Seramik (R11/R12)',
            wallFinish: 'Hijyenik Duvar Seramiği',
            ceilingFinish: 'Clip-In Asma Tavan',
            climateTarget: '',
            humidityTarget: '',
            beamClearHeight: '3,29 m net kiriş altı',
            mepSummary: 'Davlumbaz · 2× FWD08AT',
            fireClass: '',
          },
          bim: {
            revitUniqueId: 'rm-uid-201',
            revitElementId: '9007199254740993',
            levelName: '00 Zemin Kat',
            department: '',
            volumeCum: 158.31,
            perimeterMeters: 28,
            clearHeightMeters: 3.29,
            equipmentCount: 3,
            sourceHash:
              '23a4394c6cf01eb600e797bf17f4a1b7c211f871b169f3ad935a83d38958271d',
          },
        },
        {
          code: 'TSF/218/001',
          name: 'Soğuk Hava Deposu',
          floor: 'Zemin (00 FFL)',
          areaSqm: 20,
          regime: 'Soğuk Oda',
          recordNo: '202',
          specs: {
            profile: 'cold-room',
            floorKey: '00 FFL',
            floorFinish: '',
            wallFinish: '',
            ceilingFinish: '',
            climateTarget: '',
            humidityTarget: '',
            beamClearHeight: '',
            mepSummary: '',
            fireClass: '',
          },
          bim: {
            revitUniqueId: 'rm-uid-218',
            revitElementId: '202',
            levelName: '00 Zemin Kat',
            department: '',
            volumeCum: 60,
            perimeterMeters: 18,
            clearHeightMeters: 0,
            equipmentCount: 0,
            sourceHash:
              '5ec404adb8e6d6d8e682435296d655218709e89e9e11ba64e25e16d1ccba8761',
          },
        },
      ],
    },
    drawingCatalog: {
      schemaVersion: 1,
      projectCode: 'TSF-FABRIKA',
      exportedAt: '2026-12-22T15:00:00Z',
      sourceTag: 'revit-json-exporter',
      sheets: [
        {
          id: 'rvt-sh-a101',
          code: 'A-101',
          title: 'Zemin Kat Planı',
          floor: '00 FFL',
          floorPlanKey: '00 FFL',
          discipline: 'Mimari',
          revision: 'Rev.02',
          updatedAt: '2026-12-22T15:00:00Z',
          revitUniqueId: 'sh-a101',
          sourcePdfName: 'A-101.pdf',
          sourcePageNumber: 1,
          pdfWidthMm: 841,
          pdfHeightMm: 594,
          scaleDenominator: 50,
          calibratedMetersPerPercentX: 0.4205,
          calibratedMetersPerPercentY: 0.297,
          mainCategory: '1_UP',
          subCategory: '101_FLOOR PLANS',
          sourceTag: 'revit-json-exporter',
          roomHotspots: [
            {
              roomCode: 'TSF/201/001',
              roomName: 'Pişirme & Fırın Hattı',
              xPercent: 34.5,
              yPercent: 52.1,
              label: 'TSF/201/001',
            },
          ],
          revitRevisions: [
            {
              sequence: '1',
              revisionNumber: 'Rev.01',
              date: '2026-12-01',
              description: 'İlk yayın',
            },
          ],
        },
        {
          id: 'rvt-sh-a102',
          code: 'A-102',
          title: 'Zemin Kat Ekipman Yerleşimi',
          floor: '00 FFL',
          floorPlanKey: '00 FFL',
          discipline: 'Mutfak & Üretim',
          revision: 'Rev.01',
          updatedAt: '2026-12-22T15:00:00Z',
          revitUniqueId: 'sh-a102',
          sourcePdfName: 'A-102.pdf',
          sourcePageNumber: 1,
          pdfWidthMm: 841,
          pdfHeightMm: 594,
          scaleDenominator: 50,
          calibratedMetersPerPercentX: 0.4205,
          calibratedMetersPerPercentY: 0.297,
          mainCategory: '1_UP',
          subCategory: '101_FLOOR PLANS',
          sourceTag: 'revit-json-exporter',
          roomHotspots: [],
          revitRevisions: [],
        },
      ],
    },
    floorPlans: [
      {
        id: 'rvt-fp-00-ffl',
        floorKey: '00 FFL',
        floorLabel: 'Zemin (00 FFL)',
        levelIdStr: '101',
        levelName: '00 Zemin Kat',
        elevationMeters: 0,
        width: 840,
        height: 480,
        pixelsPerMeter: 60,
        worldWidthMeters: 14,
        worldHeightMeters: 8,
        calibratedMetersPerPercentX: 0.14,
        calibratedMetersPerPercentY: 0.08,
        svgContent:
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 480" width="840" height="480"><rect x="0" y="0" width="840" height="480" fill="#ffffff"/><polygon data-room-code="TSF/201/001" points="60,420 540,420 540,60 60,60" fill="#dbeafe" stroke="#94a3b8" stroke-width="1"/><line x1="60" y1="420" x2="540" y2="420" stroke="#0f172a" stroke-width="10"/><text x="300" y="240" font-size="10">TSF/201/001</text></svg>',
        roomHotspots: [
          {
            roomCode: 'TSF/201/001',
            roomName: 'Pişirme & Fırın Hattı',
            xPercent: 35.71,
            yPercent: 50,
            label: 'TSF/201/001',
          },
        ],
        roomOverlays: [
          {
            roomCode: 'TSF/201/001',
            roomName: 'Pişirme & Fırın Hattı',
            regime: 'Islak Üretim',
            profile: 'cooking-bakery',
            areaSqm: 48.12,
            labelXPercent: 35.71,
            labelYPercent: 50,
            polygonPercent: [
              [7.14, 87.5],
              [64.29, 87.5],
              [64.29, 12.5],
              [7.14, 12.5],
            ],
          },
        ],
      },
    ],
    documents: [
      {
        BelgeKodu: 'A-101',
        BelgeAdi: 'Zemin Kat Planı',
        Disiplin: 'Mimari',
        Revizyon: 'Rev.02',
        BelgeTarihi: '2026-12-22',
        Durum: 'Güncel',
        IlgiliGorevler: 'TSK-01, TSK-02',
        DosyaAdi: 'A-101.pdf',
        Not: 'Revit JSON Exporter · Ölçek: 1:50',
      },
      {
        BelgeKodu: 'A-102',
        BelgeAdi: 'Ekipman Yerleşim Planı',
        Disiplin: 'Mutfak & Üretim',
        Revizyon: 'Rev.01',
        BelgeTarihi: '20.12.2026',
        Durum: 'Uygulamada',
        IlgiliGorevler: 'TSK-05',
        DosyaAdi: 'A-102.pdf',
        Not: 'Revit çıktısı',
      },
    ],
    quantities: {
      totalRoomAreaSqm: 68.12,
      totalWallNetAreaSqm: 42,
      byFloor: [
        {
          floorKey: '00 FFL',
          roomCount: 2,
          totalAreaSqm: 68.12,
          totalVolumeCum: 218.31,
        },
      ],
      byFinish: [],
    },
    schedules: [
      {
        elementIdStr: '801',
        uniqueId: 'sch-rooms',
        name: 'Mahal Listesi',
        categoryName: 'Rooms',
        headers: ['Number', 'Name', 'Area'],
        rows: [
          {
            Number: 'TSF/201/001',
            Name: 'Pişirme & Fırın Hattı',
            Area: '48.12 m²',
          },
        ],
      },
    ],
    modelContext: {
      coordinates: {
        projectBasePointMeters: { x: 0, y: 0, z: 0 },
        surveyPointMeters: { x: 0, y: 0, z: 0 },
        trueNorthAngleDeg: 0,
      },
      phases: [],
      designOptions: [],
      worksets: [],
      links: [
        {
          elementIdStr: '9007199254740993',
          uniqueId: 'lnk-mep',
          name: 'MEP.rvt',
          path: '',
          loadStatus: 'Loaded',
          transformMatrix4x4: [],
        },
      ],
      levels: [
        {
          elementIdStr: '101',
          uniqueId: 'lvl-00',
          name: '00 Zemin Kat',
          floorKey: '00 FFL',
          elevationMeters: 0,
          elevationFeet: 0,
        },
      ],
      modelHealth: {
        warningCount: 12,
        inPlaceFamilyCount: 2,
        importCadCount: 0,
        unplacedRoomCount: 1,
        untemplatedViewCount: 3,
      },
    },
    diff: {
      previousSha256: 'abc123',
      currentSha256:
        '45c82faa19008b483bc1fc3f5d55b2bc47bd5d05bca75645f326fa5b26d70a1c',
      hasChanges: true,
      addedRooms: 1,
      removedRooms: 0,
      modifiedRooms: 1,
      addedSheets: 1,
      removedSheets: 0,
      modifiedSheets: 0,
      levelDelta: 0,
      linkDelta: 0,
      scheduleDelta: 0,
      roomDeltas: [],
      sheetDeltas: [],
    },
    retailFlowLevels: null,
    ...overrides,
  };
}

// 1. Parse valid v1 package & reject invalid formats
const sampleObj = buildSamplePackage();
const parsedGood = parseBimPackageV1(JSON.stringify(sampleObj));
assert.equal(parsedGood.errors.length, 0);
assert.ok(parsedGood.pkg);
assert.equal(parsedGood.pkg.projectCode, 'TSF-FABRIKA');
assert.equal(parsedGood.parsedRooms.length, 2);
assert.equal(parsedGood.parsedRooms[0].recordNo, '9007199254740993');
assert.equal(parsedGood.sanitizedFloorPlans.length, 1);
assert.equal(parsedGood.parsedDocuments.length, 2);
assert.deepEqual(parsedGood.parsedDocuments[0].relatedTasks, ['TSK-01', 'TSK-02']);
assert.equal(parsedGood.parsedDocuments[1].date, '2026-12-20');

assert.ok(parseBimPackageV1('').errors.length > 0);
assert.ok(parseBimPackageV1('{bad json').errors.length > 0);
assert.ok(
  parseBimPackageV1(JSON.stringify(buildSamplePackage({ format: 'wrong' })))
    .errors.length > 0,
);
assert.ok(
  parseBimPackageV1(
    JSON.stringify(buildSamplePackage({ schemaVersion: 'v999' })),
  ).errors.length > 0,
);
assert.ok(
  parseBimPackageV1(JSON.stringify(buildSamplePackage({ packageVersion: 2 })))
    .errors.length > 0,
);
assert.ok(
  parseBimPackageV1(JSON.stringify(buildSamplePackage({ projectCode: '' })))
    .errors.length > 0,
);
assert.ok(
  parseBimPackageV1(JSON.stringify({ format: BIM_PACKAGE_FORMAT })).errors
    .length > 0,
);

// 2. Strict SVG XSS sanitizer
const dirtySvg = `<?xml version="1.0"?><!DOCTYPE svg><svg onload="alert(1)" viewBox="0 0 100 100">
  <script>alert('xss')</script>
  <foreignObject><div>evil</div></foreignObject>
  <iframe src="https://evil.example"></iframe>
  <style>.x { background: url(javascript:alert(1)); }</style>
  <use href="evil.svg#x"/>
  <a xlink:href="&#106;avascript:alert(1)" onclick="steal()">link</a>
  <polygon data-room-code="TSF/201/001" points="0,0 50,0 50,50 0,50" fill="#dbeafe" onmouseenter="evil()" style="fill:url(javascript:alert(1))"/>
  <line x1="0" y1="0" x2="100" y2="100" stroke="#0f172a"/>
  <text x="10" y="20">TSF/201/001</text>
</svg>`;
const cleanSvg = sanitizeBimSvg(dirtySvg);
assert.ok(cleanSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
assert.ok(!/<script/i.test(cleanSvg));
assert.ok(!/<foreignObject/i.test(cleanSvg));
assert.ok(!/<iframe/i.test(cleanSvg));
assert.ok(!/<style/i.test(cleanSvg));
assert.ok(!/<use/i.test(cleanSvg));
assert.ok(!/\bonload\s*=/i.test(cleanSvg));
assert.ok(!/\bonclick\s*=/i.test(cleanSvg));
assert.ok(!/\bonmouseenter\s*=/i.test(cleanSvg));
assert.ok(!/javascript:/i.test(cleanSvg));
assert.ok(!/xlink:href/i.test(cleanSvg));
assert.ok(cleanSvg.includes('data-room-code="TSF/201/001"'));
assert.ok(cleanSvg.includes('<line x1="0" y1="0" x2="100" y2="100"'));
assert.ok(cleanSvg.includes('<text x="10" y="20">TSF/201/001</text>'));
assert.equal(sanitizeBimSvg('<div>not an svg</div>'), '');
assert.ok(
  bimSvgToSafeDataUrl(cleanSvg).startsWith('data:image/svg+xml;charset=utf-8,'),
);
assert.equal(bimSvgToSafeDataUrl('<script>alert(1)</script>'), '');

// 3. Non-destructive room merge (checklist, handovers, punchList, version, manual specs, missingInRevit)
const existingRoom201 = createDefaultRoomHandover({
  id: 'room-existing-201',
  code: 'TSF/201/001',
  name: 'Eski Pişirme Adı',
  floor: 'Zemin (00 FFL)',
  areaSqm: 45,
  regime: 'Islak Üretim',
  recordNo: 'QA-MANUAL-201',
  profile: 'cooking-bakery',
  specs: {
    profile: 'cooking-bakery',
    floorKey: '00 FFL',
    floorFinish: 'Özel Manuel Epoksi',
    wallFinish: '',
    ceilingFinish: '',
    climateTarget: '24°C manuel hedef',
    humidityTarget: '',
    beamClearHeight: '',
    mepSummary: '',
    fireClass: '',
  },
});
existingRoom201.version = 7;
existingRoom201.checklist[0].status = 'Uygun';
existingRoom201.checklist[0].note = 'Sahada doğrulandı';
existingRoom201.handovers[0].decision = 'Onaylandı';
existingRoom201.punchList = [
  {
    id: 'punch-1',
    phase: 1,
    description: 'Süzgeç kapağı takılacak',
    owner: 'Mekanik',
    dueDate: '2026-12-30',
    status: 'Açık',
    closingNote: '',
    createdAt: '2026-12-10',
  },
];

const existingOnlyInPortalRoom = createDefaultRoomHandover({
  id: 'room-portal-999',
  code: 'TSF/999/001',
  name: 'Geçici Saha Ofisi',
  floor: 'Zemin (00 FFL)',
  areaSqm: 12,
  regime: 'İdari / Sosyal',
});

// 4. Existing profile with manual fields
const existingProfile = {
  ...createEmptyProjectProfile({
    projectCode: 'TSF-FABRIKA',
    projectName: 'Mevcut Portal Proje Adı',
    location: 'Safranbolu',
  }),
  heroEyebrow: 'Özel Üst Başlık',
  heroTitle: 'Özel Vitrin Başlığı',
  heroSubtitle: 'Özel Alt Metin',
  coverImageUrl: 'https://cdn.example.com/cover.jpg',
  clientCompany: 'Mevcut İşveren Unvanı',
  mainContractor: 'Ana Yüklenici Ltd.',
  emergencyPhone: '+90 555 000 11 22',
  totalAreaSqm: 50,
  floorCount: '',
  subcontractors: [
    {
      id: 'sub-1',
      companyName: 'Ege Seramik',
      discipline: 'İnce İşler & Mimari',
      contactName: 'Kalfa',
      phone: '+90 530 111 22 33',
      email: 'ege@example.com',
      scopeSummary: 'Seramik işleri',
      status: 'Aktif',
    },
  ],
};

// 5. Existing sheet with uploaded WebP/PDF, pins, revisions, archived flag
const existingSheetA101 = {
  id: 'sheet-existing-a101',
  code: 'A-101',
  title: 'Eski Başlık',
  floor: '00 FFL',
  discipline: 'Mimari',
  revision: 'Rev.01',
  updatedAt: '2026-12-01T00:00:00Z',
  storagePath: 'uploads/A-101/Rev01_full.webp',
  thumbStoragePath: 'uploads/A-101/Rev01_thumb.webp',
  pdfStoragePath: 'uploads/A-101/Rev01.pdf',
  driveUrl: 'https://drive.google.com/file/d/abc/view',
  width: 3200,
  height: 2200,
  fileSizeKb: 640,
  sourcePdfName: 'A-101_OLD.pdf',
  sourcePageNumber: 2,
  isArchived: false,
  roomHotspots: [
    {
      roomCode: 'TSF/999/001',
      roomName: 'Geçici Saha Ofisi',
      xPercent: 10,
      yPercent: 20,
      label: 'MANUAL',
    },
  ],
  pins: [
    {
      id: 'pin-keep-1',
      xPercent: 55,
      yPercent: 45,
      title: 'Tesisat çakışması',
      author: 'Saha Şefi',
      createdAt: '2026-12-15T10:00:00Z',
      resolved: false,
    },
  ],
  revisions: [
    {
      revision: 'Rev.01',
      storagePath: 'uploads/A-101/Rev01_full.webp',
      uploadedBy: 'Saha Şefi',
      uploadedAt: '2026-12-01T00:00:00Z',
    },
  ],
};

const existingDocs = [
  {
    code: 'A-101',
    name: 'Eski Zemin Kat',
    discipline: 'Mimari',
    revision: 'Rev.01',
    date: '2026-12-01',
    status: 'İncelemede',
    relatedTasks: ['TSK-01', 'TSK-09'],
    fileName: 'old.pdf',
    note: 'Manuel saha notu korunmalı',
  },
  {
    code: 'MAN-001',
    name: 'Sözleşme Eki',
    discipline: 'Sözleşme & İdari',
    revision: 'Rev.01',
    date: '2026-11-01',
    status: 'Onaylandı',
    relatedTasks: [],
    fileName: 'sozlesme.pdf',
    note: 'Revit dışı belge',
  },
];

const initialState = {
  projectProfile: existingProfile,
  rooms: [existingRoom201, existingOnlyInPortalRoom],
  drawings: [existingSheetA101],
  floorPlansByKey: {},
  documents: existingDocs,
};

// Default plan (`overwriteNonEmptySpecs: false`)
const planDefault = planBimPackageMerge(initialState, parsedGood);
assert.equal(planDefault.options.overwriteNonEmptySpecs, false);

// Profile assertions
assert.equal(planDefault.profile.nextProfile.heroEyebrow, 'Özel Üst Başlık');
assert.equal(planDefault.profile.nextProfile.heroTitle, 'Özel Vitrin Başlığı');
assert.equal(
  planDefault.profile.nextProfile.coverImageUrl,
  'https://cdn.example.com/cover.jpg',
);
assert.equal(
  planDefault.profile.nextProfile.clientCompany,
  'Mevcut İşveren Unvanı',
);
assert.equal(planDefault.profile.nextProfile.subcontractors.length, 1);
assert.equal(planDefault.profile.nextProfile.totalAreaSqm, 68.12);
assert.equal(planDefault.profile.nextProfile.floorCount, '1 Kat');
assert.equal(
  planDefault.profile.nextProfile.siteAddress,
  'Safranbolu / Karabük OSB',
);
assert.equal(
  planDefault.profile.nextProfile.architectFirm,
  'Parametrically Architecture',
);

// Room assertions (default preserves manual non-empty specs)
assert.equal(planDefault.rooms.toInsert.length, 1);
assert.equal(planDefault.rooms.toInsert[0].code, 'TSF/218/001');
assert.equal(planDefault.rooms.toUpdate.length, 1);
assert.equal(planDefault.rooms.missingInRevit.length, 1);
assert.equal(planDefault.rooms.missingInRevit[0].code, 'TSF/999/001');
const updated201 = planDefault.rooms.toUpdate[0];
assert.equal(updated201.id, 'room-existing-201');
assert.equal(updated201.recordNo, 'QA-MANUAL-201');
assert.equal(updated201.version, 7);
assert.equal(updated201.checklist[0].status, 'Uygun');
assert.equal(updated201.checklist[0].note, 'Sahada doğrulandı');
assert.equal(updated201.handovers[0].decision, 'Onaylandı');
assert.equal(updated201.punchList.length, 1);
assert.equal(updated201.specs.floorFinish, 'Özel Manuel Epoksi'); // preserved
assert.equal(updated201.specs.wallFinish, 'Hijyenik Duvar Seramiği'); // filled empty
assert.equal(updated201.specs.climateTarget, '24°C manuel hedef'); // preserved

// Room assertions with overwriteNonEmptySpecs: true (never erases with empty Revit "")
const planOverwrite = planBimPackageMerge(initialState, parsedGood, {
  overwriteNonEmptySpecs: true,
});
const overwritten201 = planOverwrite.rooms.toUpdate[0];
assert.equal(
  overwritten201.specs.floorFinish,
  'Endüstriyel Kaymaz Seramik (R11/R12)',
);
assert.equal(overwritten201.specs.climateTarget, '24°C manuel hedef'); // empty in Revit -> kept
assert.equal(overwritten201.checklist[0].status, 'Uygun'); // field data still untouched!
assert.equal(overwritten201.version, 7);

// Drawing assertions
assert.equal(planDefault.drawings.toUpdate.length, 1);
assert.equal(planDefault.drawings.toInsert.length, 1);
assert.equal(planDefault.drawings.pdfPendingCount, 1);
const updatedA101 = planDefault.drawings.toUpdate[0];
assert.equal(updatedA101.id, 'sheet-existing-a101');
assert.equal(updatedA101.storagePath, 'uploads/A-101/Rev01_full.webp');
assert.equal(updatedA101.thumbStoragePath, 'uploads/A-101/Rev01_thumb.webp');
assert.equal(updatedA101.pdfStoragePath, 'uploads/A-101/Rev01.pdf');
assert.equal(updatedA101.driveUrl, 'https://drive.google.com/file/d/abc/view');
assert.equal(updatedA101.width, 3200);
assert.equal(updatedA101.height, 2200);
assert.equal(updatedA101.fileSizeKb, 640);
assert.equal(updatedA101.pins.length, 1);
assert.equal(updatedA101.revisions.length, 1);
assert.equal(updatedA101.title, 'Zemin Kat Planı');
assert.equal(updatedA101.revision, 'Rev.02');
assert.equal(updatedA101.scaleDenominator, 50);
assert.equal(updatedA101.calibratedMetersPerPercentX, 0.4205);
assert.equal(updatedA101.roomHotspots.length, 2); // Revit + preserved manual

// New PDF-less sheet must NOT look like a demo sheet
const newA102 = planDefault.drawings.toInsert[0];
assert.equal(newA102.code, 'A-102');
assert.equal(newA102.storagePath, '');
assert.equal(newA102.floorPlanKey, '00 FFL');
assert.equal(isDemoDrawingSheet(newA102), false);
assert.equal(stripDemoDrawingSheets([newA102]).length, 1);
assert.equal(newA102.vectorSvgPreview, undefined); // deduplicated in floorPlansByKey

// Pack / unpack deduplication + legacy array compatibility
const packedDrawings = packProjectDrawingsState(
  [
    {
      ...newA102,
      vectorSvgPreview: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      roomOverlays: sampleObj.floorPlans[0].roomOverlays,
    },
    updatedA101,
  ],
  planDefault.floorPlans.nextFloorPlansByKey,
);
assert.ok(!Array.isArray(packedDrawings));
assert.equal(packedDrawings.schemaVersion, 2);
assert.equal(packedDrawings.sheets[0].vectorSvgPreview, undefined);
assert.equal(packedDrawings.sheets[0].roomOverlays, undefined);
assert.ok(packedDrawings.floorPlansByKey['00 FFL'].svgContent.includes('<svg'));
const unpackedV2 = unpackProjectDrawingsState(packedDrawings);
assert.equal(unpackedV2.sheets.length, 2);
assert.ok(unpackedV2.floorPlansByKey['00 FFL']);
const unpackedLegacy = unpackProjectDrawingsState([existingSheetA101]);
assert.equal(unpackedLegacy.sheets.length, 1);
assert.deepEqual(unpackedLegacy.floorPlansByKey, {});

// Later PDF/WebP upload onto PDF-less sheet keeps Revit hotspots & calibration
const uploadedA102 = {
  ...newA102,
  updatedAt: '2026-12-23T10:00:00Z',
  storagePath: 'uploads/A-102/Rev01_full.webp',
  thumbStoragePath: 'uploads/A-102/Rev01_thumb.webp',
  pdfStoragePath: 'uploads/A-102/Rev01.pdf',
  width: 3000,
  height: 2100,
  fileSizeKb: 512,
};
const afterPdfUpload = mergeProjectDrawings([uploadedA102], [newA102]);
assert.equal(afterPdfUpload.length, 1);
assert.equal(afterPdfUpload[0].storagePath, 'uploads/A-102/Rev01_full.webp');
assert.equal(afterPdfUpload[0].width, 3000);
assert.equal(afterPdfUpload[0].calibratedMetersPerPercentX, 0.4205);
assert.equal(afterPdfUpload[0].floorPlanKey, '00 FFL');

// parseDrawingCatalogManifest still rejects INVALID-NO-PATH, allows floorPlanKey fallback
const manifestCheck = parseDrawingCatalogManifest(
  JSON.stringify([
    { code: 'INVALID-NO-PATH', title: 'Eksik Yol' },
    { code: 'RVT-001', title: 'Vektör Pafta', floorPlanKey: '00 FFL' },
  ]),
  { rejectDemoPaths: true },
);
assert.equal(manifestCheck.errors.length, 1);
assert.equal(manifestCheck.sheets.length, 1);
assert.equal(manifestCheck.sheets[0].storagePath, '');
assert.equal(manifestCheck.sheets[0].revisions.length, 0);

// Document assertions
assert.equal(planDefault.documents.toInsert.length, 1);
assert.equal(planDefault.documents.toUpdate.length, 1);
assert.equal(planDefault.documents.missingInRevit.length, 1);
assert.equal(
  planDefault.documents.toUpdate[0].note,
  'Manuel saha notu korunmalı',
);
assert.deepEqual(planDefault.documents.toUpdate[0].relatedTasks, [
  'TSK-01',
  'TSK-02',
  'TSK-09',
]);

// 6. RBAC selective apply
const called = [];
const rbacReport = await applyBimMergePlanWithPermissions(
  planDefault,
  {
    canWriteProfile: false,
    canWriteRooms: true,
    canWriteDrawings: false,
    canWriteDocuments: true,
  },
  {
    applyProfile: async () => {
      called.push('profile');
    },
    applyRooms: async (rooms) => {
      called.push(`rooms:${rooms.length}`);
      return { created: 1, updated: 1 };
    },
    applyDrawingsAndFloorPlans: async () => {
      called.push('drawings');
    },
    applyDocuments: async (docs) => {
      called.push(`documents:${docs.length}`);
      return { created: 1, updated: 1 };
    },
  },
);
assert.deepEqual(called, ['rooms:2', 'documents:2']);
assert.equal(rbacReport.profile.status, 'locked');
assert.equal(rbacReport.rooms.status, 'applied');
assert.equal(rbacReport.drawings.status, 'locked');
assert.equal(rbacReport.documents.status, 'applied');
assert.equal(rbacReport.hasErrors, false);

// 7. Re-import idempotency
const afterApply = applyBimMergePlanToLocalState(initialState, planDefault);
const secondPlan = planBimPackageMerge(afterApply, parsedGood);
assert.equal(secondPlan.profile.hasChanges, false);
assert.equal(secondPlan.rooms.toInsert.length, 0);
assert.equal(secondPlan.rooms.toUpdate.length, 0);
assert.equal(secondPlan.drawings.toInsert.length, 0);
assert.equal(secondPlan.drawings.toUpdate.length, 0);
assert.equal(secondPlan.documents.toInsert.length, 0);
assert.equal(secondPlan.documents.toUpdate.length, 0);
assert.equal(secondPlan.floorPlans.addedKeys.length, 0);
assert.equal(secondPlan.floorPlans.updatedKeys.length, 0);

console.log(
  'BIM package import: all parse, SVG sanitize, non-destructive merge, dedup, RBAC, and idempotency checks passed.',
);
