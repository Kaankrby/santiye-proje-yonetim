export const ROOM_REGIMES = [
  'Islak Üretim',
  'Kuru Alan',
  'Soğuk Oda',
  'İdari / Sosyal',
] as const;

export const ROOM_PROFILES = [
  'wet-production',
  'cooking-bakery',
  'cold-room',
  'dry-production',
  'basement-storage',
  'roof-office',
  'social-wet',
  'technical-circulation',
] as const;

export const ROOM_FLOOR_KEYS = [
  '-01 FFL',
  '00 FFL',
  '01 FFL',
  '02 FFL',
  '03 FFL',
] as const;

export const CHECK_STATUSES = [
  'Bekliyor',
  'Uygun',
  'Eksik',
  'Uygulanmaz',
] as const;

export const HANDOVER_DECISIONS = [
  'Bekliyor',
  'Uygun',
  'Eksikli',
  'Kesin Teslim',
] as const;

export const PUNCH_STATUSES = ['Açık', 'Kapatıldı'] as const;

export type RoomRegime = (typeof ROOM_REGIMES)[number];
export type RoomProfile = (typeof ROOM_PROFILES)[number];
export type RoomFloorKey = (typeof ROOM_FLOOR_KEYS)[number] | '';
export type CheckStatus = (typeof CHECK_STATUSES)[number];
export type HandoverDecision = (typeof HANDOVER_DECISIONS)[number];
export type PunchStatus = (typeof PUNCH_STATUSES)[number];
export type RoomPhaseNumber = 1 | 2 | 3 | 4 | 5;

export type RoomProfileMeta = {
  id: RoomProfile;
  label: string;
  shortLabel: string;
  regime: RoomRegime;
  defaultFloorFinish: string;
  defaultWallFinish: string;
  defaultCeilingFinish: string;
  defaultFireClass: string;
};

export const ROOM_PROFILE_META: Record<RoomProfile, RoomProfileMeta> = {
  'wet-production': {
    id: 'wet-production',
    label: 'Islak Üretim & Yıkama',
    shortLabel: 'Islak Üretim',
    regime: 'Islak Üretim',
    defaultFloorFinish:
      'Endüstriyel Kaymaz Seramik (R11/R12) + Kimyasal Dayanımlı Epoksi Derz',
    defaultWallFinish:
      'Tam Boy Hijyenik Duvar Seramiği + İçbükey HACCP Süpürgelik',
    defaultCeilingFinish: 'Hijyenik Buhar Dayanımlı Boya / Clip-In Asma Tavan',
    defaultFireClass:
      'OT-2 Üretim · Merkezi Yağ Tutucu / Drenaj & IP65 Islak Hacim',
  },
  'cooking-bakery': {
    id: 'cooking-bakery',
    label: 'Pişirme & Fırın Hattı',
    shortLabel: 'Pişirme & Fırın',
    regime: 'Islak Üretim',
    defaultFloorFinish:
      'Endüstriyel Kaymaz Seramik (R11/R12) + Isı/Kimyasal Dayanımlı Epoksi Derz',
    defaultWallFinish: 'Tam Boy Hijyenik Duvar Seramiği + İçbükey Süpürgelik',
    defaultCeilingFinish:
      'Hijyenik Buhar Dayanımlı Boya / Kiriş Altı Kot Koordinasyonlu Tavan',
    defaultFireClass:
      'OT-2 Üretim · 2 mm Kaynaklı DKP + 120 dk HILTI + UL300 Davlumbaz Söndürme',
  },
  'cold-room': {
    id: 'cold-room',
    label: 'Soğuk & Donuk Oda',
    shortLabel: 'Soğuk Oda',
    regime: 'Soğuk Oda',
    defaultFloorFinish:
      'Gömme Zemin (Rebate) + XPS Isı Yalıtımı + Q188 Donatılı Koruma Şapı + Donmaya Dayanıklı Endüstriyel Kaymaz Seramik',
    defaultWallFinish:
      '80 / 120 / 150 mm PIR/PUR Sandviç Panel (Gıda Tipi PVC / AISI 304)',
    defaultCeilingFinish:
      '80 / 120 / 150 mm PIR/PUR Tavan Paneli (min. 0,60 mm Sac)',
    defaultFireClass: 'OT-2 / B-s2,d0 PIR Panel · Ayrı Soğuk Oda Sözleşmesi',
  },
  'dry-production': {
    id: 'dry-production',
    label: 'Kuru Üretim & Hassas İklim',
    shortLabel: 'Kuru Üretim',
    regime: 'Kuru Alan',
    defaultFloorFinish:
      'Endüstriyel Kaymaz Seramik (R11) + Epoksi/Hijyenik Derz',
    defaultWallFinish: 'Tam Boy Hijyenik Duvar Seramiği + İçbükey Süpürgelik',
    defaultCeilingFinish: 'Hijyenik Boya / Clip-In Asma Tavan',
    defaultFireClass: 'OT-2 Üretim / Sirkülasyon · Hijyenik Kuru Alan',
  },
  'basement-storage': {
    id: 'basement-storage',
    label: 'Bodrum Depo & Lojistik',
    shortLabel: 'Bodrum Depo',
    regime: 'Kuru Alan',
    defaultFloorFinish:
      'Direkt Yüzey Sertleştiricili Helikopter Perdahlı Beton + Poliüretan Kontrol Derzi',
    defaultWallFinish:
      'Kaba/İnce Sıva + Silinebilir Akrilik Boya + Köşe Darbe Bariyeri',
    defaultCeilingFinish: 'Brüt Beton Tavan / Toz Tutmaz Akrilik Boya',
    defaultFireClass:
      'OT-3 Depo · EI 60/90 Kompartıman Duvar & Yangın Kapısı · Max %60 Nem',
  },
  'roof-office': {
    id: 'roof-office',
    label: 'Çatı Ofis & Yönetim',
    shortLabel: 'Çatı Ofis',
    regime: 'İdari / Sosyal',
    defaultFloorFinish:
      'Yükseltilmiş Döşeme + Karo Halı (Floor-Box Enerji/UPS/Data)',
    defaultWallFinish: 'Alçıpan / Akustik Cam Bölme + Su Bazlı Mat Boya',
    defaultCeilingFinish:
      'Akustik Taşyünü / Alçıpan Asma Tavan + Müdahale Kapakları',
    defaultFireClass:
      'İdari Ofis · Adresli Algılama, Acil Anons & 1,5x Kaçış Stratejisi',
  },
  'social-wet': {
    id: 'social-wet',
    label: 'Sosyal & Islak Hacim',
    shortLabel: 'Sosyal / WC',
    regime: 'İdari / Sosyal',
    defaultFloorFinish: 'Sürme Su Yalıtımı Üzeri Kaymaz Seramik (R11)',
    defaultWallFinish: 'Tam Boy Seramik / Silinebilir Hijyenik Boya',
    defaultCeilingFinish:
      'Neme Dayanıklı Yeşil Alçıpan / Clip-In Alüminyum Tavan',
    defaultFireClass: 'Sosyal / Personel Hacmi · BYKHY Kaçış & Algılama',
  },
  'technical-circulation': {
    id: 'technical-circulation',
    label: 'Teknik, Elektrik & Sirkülasyon',
    shortLabel: 'Teknik & Yangın',
    regime: 'Kuru Alan',
    defaultFloorFinish:
      'Yüzey Sertleştiricili Beton / Kaymaz Seramik (+ Elektrikte İzole Paspas)',
    defaultWallFinish: 'Sıva + Toz Tutmaz Boya (EI 60/90 Yangın Kompartımanı)',
    defaultCeilingFinish:
      'Brüt Tavan + Kat Geçişlerinde REI 120 Yangın Durdurucu',
    defaultFireClass:
      'BYKHY Teknik / Yangın Kompartımanı · REI 120 & EI 60/90 Kapı',
  },
};

export const ROOM_FLOOR_LABELS: Record<Exclude<RoomFloorKey, ''>, string> = {
  '-01 FFL': 'Bodrum (-01 FFL)',
  '00 FFL': 'Zemin (00 FFL)',
  '01 FFL': '1. Kat (01 FFL)',
  '02 FFL': '2. Kat (02 FFL)',
  '03 FFL': '3. Kat / Çatı (03 FFL)',
};

export type RoomSpecs = {
  profile: RoomProfile;
  floorKey: RoomFloorKey;
  floorFinish: string;
  wallFinish: string;
  ceilingFinish: string;
  climateTarget: string;
  humidityTarget: string;
  beamClearHeight: string;
  mepSummary: string;
  fireClass: string;
};

export type RoomPhaseDefinition = {
  number: RoomPhaseNumber;
  shortTitle: string;
  title: string;
  subtitle: string;
};

export const APPROVAL_ROLES = [
  {
    id: 'site_coordinator',
    label: 'Saha Koordinatörü',
    shortLabel: 'Saha Koord.',
  },
  {
    id: 'mechanical_coordinator',
    label: 'Mekanik Koordinatör',
    shortLabel: 'Mekanik Koord.',
  },
  {
    id: 'project_manager',
    label: 'Proje Müdürü',
    shortLabel: 'Proje Müdürü',
  },
  {
    id: 'client',
    label: 'İşveren',
    shortLabel: 'İşveren',
  },
] as const;

export type ApprovalRoleId = (typeof APPROVAL_ROLES)[number]['id'];

export const REQUIRED_DISTINCT_APPROVERS = 3;

export const DISCIPLINE_APPROVAL_DECISIONS = [
  'Bekliyor',
  'Onaylandı',
  'Şartlı Onay',
  'Red / Çakışma',
] as const;

export type DisciplineApprovalDecision =
  (typeof DISCIPLINE_APPROVAL_DECISIONS)[number];

export type FieldPhotoAttachment = {
  id: string;
  dataUrl: string;
  caption: string;
  addedBy: string;
  addedAt: string;
  driveFileId?: string;
  driveUrl?: string;
  driveFolderUrl?: string;
  driveStatus?: 'synced' | 'local' | 'failed';
  driveError?: string;
};

export type DisciplineApprovalEntry = {
  role: ApprovalRoleId;
  decision: DisciplineApprovalDecision;
  approverName: string;
  approverEmail: string;
  updatedAt: string | null;
  note: string;
  photos: FieldPhotoAttachment[];
};

export type DisciplineApprovalNote = {
  id: string;
  role: ApprovalRoleId;
  authorName: string;
  authorEmail: string;
  text: string;
  createdAt: string;
  photos: FieldPhotoAttachment[];
};

export type ApprovalConflictSeverity = 'critical' | 'warning';

export type ApprovalConflict = {
  id: string;
  stageCode: PhaseHandover['code'];
  stageLabel: string;
  severity: ApprovalConflictSeverity;
  title: string;
  detail: string;
  involvedRoles: ApprovalRoleId[];
};

export type StageApprovalAnalysis = {
  entries: DisciplineApprovalEntry[];
  approvedRoles: DisciplineApprovalEntry[];
  conditionalRoles: DisciplineApprovalEntry[];
  rejectedRoles: DisciplineApprovalEntry[];
  pendingRoles: DisciplineApprovalEntry[];
  distinctApproverIds: string[];
  distinctApproverCount: number;
  requiredApprovers: number;
  quorumMet: boolean;
  pmFastTrack: boolean;
  pmFastTrackBy: string;
  pmFastTrackAt: string | null;
  pmFastTrackNote: string;
  hasDuplicateActor: boolean;
  conflicts: ApprovalConflict[];
  hasConflict: boolean;
  hasCriticalConflict: boolean;
  noteCount: number;
  photoCount: number;
};

export type RoomApprovalSummary = {
  stageAnalyses: Record<PhaseHandover['code'], StageApprovalAnalysis>;
  conflicts: ApprovalConflict[];
  conflictCount: number;
  criticalConflictCount: number;
  hasConflict: boolean;
  totalPhotos: number;
  totalNotes: number;
  maxDistinctApprovers: number;
  quorumStagesCount: number;
};

export type RoomCheckItem = {
  id: string;
  code: string;
  phase: RoomPhaseNumber;
  title: string;
  criteria: string;
  status: CheckStatus;
  note: string;
  checkedBy: string;
  checkedAt: string | null;
  photos?: FieldPhotoAttachment[];
};

export type PhaseHandover = {
  code: '1-2' | '2-3' | '3-4' | '4-5';
  fromPhase: 1 | 2 | 3 | 4;
  toPhase: 2 | 3 | 4 | 5;
  label: string;
  fromTeam: string;
  toTeam: string;
  checkDate: string | null;
  decision: HandoverDecision;
  approver: string;
  note: string;
  disciplineApprovals?: DisciplineApprovalEntry[];
  approvalNotes?: DisciplineApprovalNote[];
  pmFastTrack?: boolean;
  pmFastTrackBy?: string;
  pmFastTrackEmail?: string;
  pmFastTrackAt?: string | null;
  pmFastTrackNote?: string;
};

export type PunchItem = {
  id: string;
  phase: RoomPhaseNumber;
  description: string;
  owner: string;
  dueDate: string | null;
  status: PunchStatus;
  closingNote: string;
  /** v1.8.1: Sonradan eklenen zaman damgalı saha notları (Kanban ile çift yönlü senkron). */
  notes?: string[];
  createdAt: string;
  photos?: FieldPhotoAttachment[];
  linkedKanbanCode?: string;
};

export type RoomHandover = {
  id: string;
  code: string;
  name: string;
  floor: string;
  areaSqm: number | null;
  regime: RoomRegime;
  recordNo: string;
  checklist: RoomCheckItem[];
  handovers: PhaseHandover[];
  punchList: PunchItem[];
  version: number;
  updatedAt: string;
  specs?: RoomSpecs;
};

export const ROOM_PHASES: readonly RoomPhaseDefinition[] = [
  {
    number: 1,
    shortTitle: 'Faz 1 · Altyapı',
    title: 'Faz 1: Duvar ve Kapatma Öncesi Gömülü Altyapı',
    subtitle:
      'Duvar, sıva ve şap kapatılmadan önce yalnızca gömülü MEP & kot onayı (doğalgaz ve yangın borulaması üstten gideceği için seramik sonrası Faz 4’te yapılır).',
  },
  {
    number: 2,
    shortTitle: 'Faz 2 · Zemin Hazırlık',
    title: 'Faz 2: Şap, Yalıtım, Sertleştirici veya Yükseltilmiş Döşeme Altı',
    subtitle:
      'Mahal rejimine göre eğim şapı / su-ısı yalıtımı / yüzey sertleştirici / ayak şasesi Hold-Point onayı.',
  },
  {
    number: 3,
    shortTitle: 'Faz 3 · Kaplamalar',
    title: 'Faz 3: Zemin, Duvar, Tavan Kaplamaları ve Kapılar',
    subtitle:
      'Endüstriyel seramik, karo halı, sertleştirilmiş beton derzi, sandviç panel, tavan ve kapı montajı.',
  },
  {
    number: 4,
    shortTitle: 'Faz 4 · MEP, Gaz & Yangın',
    title:
      'Faz 4: Mekanik (HVAC / DKP / Doğalgaz), Elektrik ve Yangın Borulaması',
    subtitle:
      'Seramik/kaplama sonrası üstten doğalgaz ve yangın/sprinkler borulaması, FCU, davlumbaz/DKP, soğutma grubu, aydınlatma ve zayıf akım montajları.',
  },
  {
    number: 5,
    shortTitle: 'Faz 5 · Test & Teslim',
    title: 'Faz 5: Test, Yangın/Hijyen Sızdırmazlık ve Final Teslim',
    subtitle:
      'Fonksiyon/debi/soğutma testleri, yangın durdurucu mastikler ve ekipman/mobilya yerleşimine teslim.',
  },
];

type CheckTemplate = {
  code: string;
  phase: RoomPhaseNumber;
  title: string;
  criteria: string;
};

type HandoverStageTemplate = Omit<
  PhaseHandover,
  'checkDate' | 'decision' | 'approver' | 'note'
>;

export const STANDARD_ROOM_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title: 'Bölme duvarlar, kapı boşlukları ve lento kotları tamamlandı',
    criteria:
      'Mimari aks, şakül ve TİP1 (90×220) / TİP3 (180×220) net geçiş ölçü kontrolü',
  },
  {
    code: '1.2',
    phase: 1,
    title: 'Sıva öncesi duvar içi elektrik ve zayıf akım borulaması tamamlandı',
    criteria:
      'Kuvvetli akım (400V/230V), makine besleme, data, kamera ve yangın algılama kasaları (Yangın/doğalgaz borulaması üstten gideceği için seramik sonrası Faz 4’te yapılır)',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Sıva öncesi temiz/sıcak su (+ RO lokal besleme) çekildi ve basınç testi yapıldı',
    criteria:
      'Makine su beslemeleri, 60°C boyler sıcak su, yıkama muslukları ve basınç test tutanağı',
  },
  {
    code: '1.4',
    phase: 1,
    title:
      'Zemin altı pis su hatları, 300×300 paslanmaz süzgeçler / 2000×300 kanallar teraziye alındı',
    criteria:
      'Bitmiş seramik kotuna göre süzgeç/kanal kot ayarı, sızdırmazlık ve merkezi yağ tutucu / drenaj bağlantısı',
  },
  {
    code: '1.5',
    phase: 1,
    title: 'Kaba/ince duvar sıvası ve brüt beton tamiratları tamamlandı',
    criteria: 'Tam boy duvar seramiği altı mastar ve köşe profil kontrolleri',
  },
  {
    code: '2.1',
    phase: 2,
    title: 'Zemin eğim/tesviye şapı giderlere doğru akış eğimiyle döküldü',
    criteria: 'Tipik %1 – %1,5 eğim, yüzey düzgünlüğü ve priz/nem kontrolü',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Duvar-zemin birleşimlerinde pah uygulaması ve gider flanş detayları yapıldı',
    criteria:
      'Elastik pah bandı / pah harcı ile soğuk derz ve paslanmaz süzgeç yaka birleşimleri',
  },
  {
    code: '2.3',
    phase: 2,
    title: 'Şap üstü sürme su yalıtımı belirlenen kat adedinde uygulandı',
    criteria:
      'Katlar arası kür süresi, sarfiyat ve süpürgelik kotuna dönüş yüksekliği kontrolü',
  },
  {
    code: '2.4',
    phase: 2,
    title:
      'Su yalıtımı kürlenme/sızdırmazlık kontrolü onaylandı (Seramiğe geçiş izni)',
    criteria: 'Yalıtım yüzeyinde delinme/kabarma olmadığının Hold-Point teyidi',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Endüstriyel kaymaz zemin seramiği (R11/R12) ve kimyasal dayanımlı epoksi derz tamamlandı',
    criteria:
      'Gider çevresi göllenme testi, dilatasyon profilleri ve boşluksuz yapışma kontrolü (PU beton yok)',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      'Tam boy hijyenik duvar seramikleri ve içbükey (HACCP) süpürgelikler tamamlandı',
    criteria:
      'Zemin-duvar içbükey dönüşleri, köşe profilleri ve antibakteriyel/epoksi derz kontrolü',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'Tavan yüzeylerinde hijyenik buhar dayanımlı boya / clip-in asma tavan tamamlandı',
    criteria:
      'Küf/buhar dayanımlı son kat uygulama, net kiriş altı kotu ve müdahale kapakları',
  },
  {
    code: '3.4',
    phase: 3,
    title:
      'Hijyenik kapı, gözetleme camı ve duvar/köşe darbe koruma bariyerleri monte edildi',
    criteria:
      'Paslanmaz/hijyenik kapı kasaları, eşiksiz geçiş ve sızdırmazlık fitilleri',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'Havalandırma kanalları, buhar egzozu, menfez ve damper montajları tamamlandı',
    criteria:
      'Taze hava ve egzoz hatları askı, sızdırmazlık ve taşyünü izolasyon kontrolü',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'FCU / iklimlendirme üniteleri, yoğuşma drenajı ve otomasyon termostatı bağlandı',
    criteria:
      'Yoğuşma gideri eğimi, boru izolasyonu ve tasarım sıcaklık/nem (+22°C / %40–%60) hazırlığı',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'IP65 gıda tipi aydınlatma, kombinasyon prizleri, 30 mA kaçak akım ve topraklama tamamlandı',
    criteria:
      'Halojensiz kablo (NHXMH/N2XH), eşpotansiyel kuşaklama, etiketleme ve acil yönlendirme',
  },
  {
    code: '4.4',
    phase: 4,
    title:
      'Yangın/sprinkler borulaması (seramik sonrası üstten açık güzergâh) montajı ve basınç testi tamamlandı',
    criteria:
      'Üstten/tavan altından açık güzergâh borulama, kelepçe/askı, hidrostatik basınç testi ve sprinkler hizalaması',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Elektrik enerji, topraklama ve HVAC fonksiyon/debi/nem testleri doğrulandı',
    criteria:
      'Pano şalter/RCD testleri, hava akış yönü ve hedef sıcaklık/nem doğrulaması',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Boru/kablo geçişlerinde yangın durdurucu ve antibakteriyel mastik kapamaları yapıldı',
    criteria:
      'Şaft/duvar geçişlerinde 120 dk yangın durdurucu; haşere ve nem sızıntısına karşı tam kapama',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnşaat sonu ince temizlik tamamlandı; mahal ekipman yerleşimine hazır teslim edildi',
    criteria:
      'Gider/süzgeç içi harç temizliği, seramik koruma ve ekipman taşıma güzergâh kontrolü',
  },
];

const COOKING_BAKERY_CHECKLIST: readonly CheckTemplate[] = [
  ...STANDARD_ROOM_CHECKLIST.slice(0, 4),
  {
    code: '1.5',
    phase: 1,
    title:
      'Kaba/ince duvar sıvası, brüt beton tamiratları ve elektrikli pişirme faz dengesi kaba altyapısı tamamlandı',
    criteria:
      'Tam boy duvar seramiği altı mastar ve köşe profilleri (Doğalgaz ve yangın borulaması üstten gideceği için seramik sonrası Faz 4’te yapılır)',
  },
  ...STANDARD_ROOM_CHECKLIST.slice(5, 9),
  {
    code: '3.1',
    phase: 3,
    title:
      'Endüstriyel kaymaz zemin seramiği (R11/R12) + ısı/kimyasal dayanımlı epoksi derz tamamlandı',
    criteria:
      'Fırın/ocak ısısına ve sıcak yağ yıkamasına dayanıklı seramik + göllenme testi (PU beton yok)',
  },
  ...STANDARD_ROOM_CHECKLIST.slice(10, 13),
  {
    code: '4.1',
    phase: 4,
    title:
      '2,0 mm kaynaklı DKP egzoz kanalı + 50 mm taşyünü + davlumbaz kiriş altı askı montajı tamamlandı',
    criteria:
      'Kiriş altı net kot (2,91–2,97 m) hizalama, EKO/MES bağlantı flanşları ve tam sızdırmaz kaynak',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'MES taze hava üfleme, FCU iklimlendirme ve buharlı fırın RO (<3 °dH) bağlantıları tamamlandı',
    criteria:
      'Egzoz-taze hava debi dengesi, yoğuşma drenajı ve cihaz bazlı su arıtma hazırlığı',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'IP65 gıda tipi aydınlatma, 400V/230V makine prizleri ve faz dengesi bağlantıları tamamlandı',
    criteria:
      'Monofaze indüksiyon hatlarında L1-L2-L3 eşit dağılım, tam kesit nötr ve 30 mA kaçak akım',
  },
  {
    code: '4.4',
    phase: 4,
    title:
      'Doğalgaz borulaması (seramik sonrası üstten/sıva üstü), selenoid vana ve Gazmer/CE branşman montajı tamamlandı',
    criteria:
      'Seramik sonrası üstten/açıktan güzergâh, Gazmer/CE onaylı branşman kotu (H=30–50 cm) ve selenoid vana interlock',
  },
  {
    code: '4.5',
    phase: 4,
    title:
      'Yangın/sprinkler borulaması (seramik sonrası üstten), davlumbaz UL300 ıslak kimyasal söndürme ve gaz/elektrik kesme interlock’u bağlandı',
    criteria:
      'Tavan üstü yangın borulaması, UL300 algılama nozulları, manuel çekme kolu, gaz selenoid ve EKO/fan durdurma senaryosu',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Gaz kaçak/selenoid, UL300 interlock, elektrik faz dengesi ve DKP/MES debi testleri doğrulandı',
    criteria:
      'Devreye alma test tutanakları ve davlumbaz emiş performans kontrolü',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Kat/şaft DKP geçişlerinde 50 mm taşyünü + HILTI 120 dk yangın durdurucu ve hijyenik mastik yapıldı',
    criteria:
      'REI 120 kompartıman bütünlüğü ve haşere/yağ sızıntısına karşı tam kapama',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnce temizlik ve büyük fırın/cihaz sevk güzergâhı (kapı/kiriş/vinç) teyit edilerek teslim edildi',
    criteria:
      'Gider/yağ tutucu temizliği, zemin koruması ve ekipman yerleşimine hazır onay',
  },
];

const COLD_ROOM_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title:
      'Kaba betonarme döşeme şap düşüklüğü (rebate) kotları projeye göre doğrulandı',
    criteria:
      '+4°C: 130–150 mm | -18°C: 180–200 mm | -30°C & -40°C: 200–220 mm eşiksiz gömme zemin kotu',
  },
  {
    code: '1.2',
    phase: 1,
    title:
      'Soğutma grubu bakır boru güzergâhı, elektrik panosu ve HACCP sıcaklık sensör borulaması yapıldı',
    criteria:
      'Oda dışı kontrol panosu, kapı kasa ısıtıcısı ve içeride mahsur kalma alarm hattı',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Evaporatör defrost drenaj hattı (-18/-30/-40°C’de ısıtıcılı heat-trace kablolu) çekildi',
    criteria:
      'Sifonlu kendinden akışlı eğim, donmaya karşı rezistans kablosu ve gider bağlantı testi',
  },
  {
    code: '1.4',
    phase: 1,
    title:
      'Çevre kaba duvarlar, şaft geçiş kovanları ve döşeme yüzeyi yalıtıma hazırlandı',
    criteria: 'Pürüzsüz, kuru ve tozsuz kaba döşeme yüzeyi kontrolü',
  },
  {
    code: '2.1',
    phase: 2,
    title:
      'Çift kat PE buhar kesici membran (15 cm bindirmeli ve bantlı) eksiksiz serildi',
    criteria: 'Isı köprüsü ve yoğuşmaya karşı kesintisiz buhar bariyeri',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Donmuş/şoklama odalarda taban donma önleyici anti-frost rezistans serildi ve test edildi',
    criteria:
      '-18/-30/-40°C odalarda termostat + direnç/megger ölçümü (+4°C odalarda Uygulanmaz)',
  },
  {
    code: '2.3',
    phase: 2,
    title:
      'Yüksek basma dayanımlı XPS ısı yalıtım levhaları şaşırtmalı serildi + ayırıcı folyo kapatıldı',
    criteria:
      '+4°C: 50 mm (≥300 kPa) | -18°C: 2×50 mm (≥300 kPa) | -30/-40°C: 2×60 mm (≥500 kPa) test raporu',
  },
  {
    code: '2.4',
    phase: 2,
    title:
      'Min. 100 mm C25/30 Q188 çelik hasırlı koruma şapı döküldü ve su yalıtımı/kür onaylandı',
    criteria:
      'Helikopter perdahlı donatılı koruma şapı, nem ölçümü ve seramiğe geçiş Hold-Point onayı',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Donmaya dayanıklı endüstriyel kaymaz zemin seramiği + epoksi derz tamamlandı',
    criteria:
      'Eşiksiz düz ayak transpalet geçiş kotu, sıfır boşluk ve termal şoka dayanıklı yapıştırıcı/derz',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      '80 / 120 / 150 mm PIR/PUR duvar ve tavan sandviç panelleri kilitlenerek monte edildi',
    criteria:
      'B-s2,d0 yangın sınıfı, min. 0,50–0,60 mm sac, hijyenik PVC/AISI 304 yüzey ve sıfır ısı köprüsü',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'İç/dış hijyenik PVC köşe profilleri, içbükey süpürgelik ve transpalet darbe bariyerleri takıldı',
    criteria:
      'Panel etek sızdırmazlığı ve raf/araba çarpmalarına karşı koruma bariyeri',
  },
  {
    code: '3.4',
    phase: 3,
    title:
      'Soğuk oda kapısı, kasa rezistansı, içten acil çıkış kolu ve basınç dengeleme valfi takıldı',
    criteria:
      'EPDM conta sızdırmazlığı, -18/-30/-40°C kapı rezistansı ve PVC şerit perde (varsa)',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'Düşük devirli evaporatör montajı ve ısıtmalı defrost drenaj bağlantısı tamamlandı',
    criteria:
      'Unlu mamul kurumasına karşı düşük hava hızı / tekstil kanal ve drenaj akış testi',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'Kompresör/kondanser bağlantıları, bakır boru izolasyonu ve azot/vakum basınç testi yapıldı',
    criteria:
      'Scroll (+4°C) / Yarı-hermetik (-18/-30/-40°C) ünite montajı ve kaçak test tutanağı',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'IP65 soğuk oda LED aydınlatma, dijital kontrol panosu, HACCP kayıt ve mahsur kalma alarmı bağlandı',
    criteria:
      'Oda içi fosforlu acil buton, sesli/ışıklı ikaz ve uzaktan sıcaklık izleme',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Hedef sıcaklık rejimi (+4°C / -18°C / -30°C / -40°C) ve 24 saat kararlılık/defrost testi onaylandı',
    criteria: 'Sensör kalibrasyonu, çekme süresi ve defrost drenaj doğrulaması',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Panel/boru geçişlerinde poliüretan köpük + gıda tipi antibakteriyel mastik ve yoğuşma kontrolü yapıldı',
    criteria:
      'Dış panel/döşeme yüzeyinde terleme ve hava kaçağı olmadığının teyidi',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'Hijyenik ince temizlik tamamlandı; oda AISI 304 istif raflarına hazır teslim edildi',
    criteria: 'Kapı ayarı, drenaj kontrolü ve işletme teslim tutanağı',
  },
];

const DRY_PRODUCTION_CHECKLIST: readonly CheckTemplate[] = [
  ...STANDARD_ROOM_CHECKLIST.slice(0, 3),
  {
    code: '1.4',
    phase: 1,
    title:
      'Kuru üretim/koridor zemin altı tesisat geçişleri ve bakım süzgeçleri (varsa) kotuna alındı',
    criteria:
      'Bitmiş seramik kotuna göre sızdırmaz geçiş ve koku fermanı kontrolü',
  },
  ...STANDARD_ROOM_CHECKLIST.slice(4, 9),
  {
    code: '3.1',
    phase: 3,
    title:
      'Endüstriyel kaymaz zemin seramiği (R11) ve hijyenik/epoksi derz tamamlandı',
    criteria:
      'Yüzey düzgünlüğü, dilatasyon profilleri ve araba/transpalet geçişine uygun derz (PU beton yok)',
  },
  ...STANDARD_ROOM_CHECKLIST.slice(10, 14),
  {
    code: '4.2',
    phase: 4,
    title:
      'Hassas iklimlendirme (FCU / +18°C veya +20°C / laminer difüzör) ve nem kontrolü tamamlandı',
    criteria:
      'Proje tasarım sıcaklık, nem ve hava hızı değerleri (ör. +18°C / +20°C, Max %60 nem)',
  },
  ...STANDARD_ROOM_CHECKLIST.slice(15),
];

const BASEMENT_STORAGE_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title:
      'Depo bölme duvarları (EI 60/90 yangın kompartımanı) ve geniş transpalet/kapı açıklıkları tamamlandı',
    criteria:
      'Mimari aks, şakül, TİP3 (180×220) geçiş ölçüleri ve yangın duvarı sürekliliği',
  },
  {
    code: '1.2',
    phase: 1,
    title:
      'Duvar içi elektrik, aydınlatma ve yangın algılama kaba kablolama borulaması tamamlandı',
    criteria:
      'OT-3 depo kaba elektrik/algılama altyapısı (Yangın/sprinkler borulaması üstten gideceği için Faz 4’te yapılır)',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Bodrum perde/temel nem kontrolü, drenaj ve zemin altı geçiş kovanları tamamlandı',
    criteria:
      'Yeraltı suyu/rutubet sızıntısı olmadığının teyidi ve rögar kot ayarı',
  },
  {
    code: '1.4',
    phase: 1,
    title: 'Kaba/ince duvar sıvası ve brüt beton tamiratları tamamlandı',
    criteria: 'Boya öncesi yüzey düzgünlüğü ve kolon köşe hazırlıkları',
  },
  {
    code: '2.1',
    phase: 2,
    title:
      'Saha betonu öncesi alt zemin temizliği, lazer kot ve donatı/derz profilleri kontrol edildi',
    criteria:
      'Palet/transpalet ve un/kuru gıda istif yüklerine uygun beton kalınlığı ve kot',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Endüstriyel beton dökümü, kuvars/korund yüzey sertleştirici serimi ve helikopter perdah tamamlandı',
    criteria:
      'Direkt sertleştirilmiş beton standardı: homojen sarfiyat, dalgasız yüzey ve pürüzsüz perdah',
  },
  {
    code: '2.3',
    phase: 2,
    title:
      'Beton kür uygulaması ve zamanında kontrol (rötre) derzi kesimleri tamamlandı',
    criteria:
      'Çatlak kontrolü için pano ebatlarına uygun testere kesimi ve 7/28 gün kür takibi',
  },
  {
    code: '2.4',
    phase: 2,
    title:
      'Sertleştirilmiş beton yüzey düzgünlüğü ve tozuma kontrolü onaylandı (Hold-Point)',
    criteria:
      'Çatlak, kabarma, yanık izi ve tozuma olmadığının kontrolü (seramik/PU yok)',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Kontrol derzleri elastik poliüretan derz dolgusuyla kapatıldı ve tozuma önleyici emprenye yapıldı',
    criteria:
      'Transpalet tekerlek darbelerine dayanıklı derz dolgusu ve hijyenik zemin bitişi',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      'Duvar silinebilir akrilik boya, kolon/köşe darbe bariyerleri ve tavan toz tutmaz boya tamamlandı',
    criteria:
      'Depo içi forklift/transpalet darbe korumaları ve brüt tavan temizliği',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'EI 60/90 yangın dayanımlı depo kapıları, eşiksiz rampa geçişleri ve sızdırmazlık fitilleri takıldı',
    criteria: 'Haşere önleyici kapı altı fırça/fitil ve otomatik kapı kapatıcı',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'FCU ve taze hava havalandırma montajları (+20°C Max %60 nem) tamamlandı',
    criteria:
      'Un ve kuru gıda depolarında nem/küf önleyici debi ve yoğuşma drenaj kontrolü',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'Endüstriyel LED aydınlatma, acil çıkış yönlendirme ve priz/transpalet şarj noktaları bağlandı',
    criteria: 'Raf koridorlarına göre homojen lüks seviyesi ve pano etiketleme',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'OT-3 depo üstten yangın/sprinkler borulaması, yangın dolabı, duman algılama ve acil anons montajları tamamlandı',
    criteria:
      'Kaplama/boya sonrası üstten borulama, 30 m yangın dolabı erişimi ve istif yüksekliği sprinkler boşluğu kontrolü',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Elektrik, aydınlatma, HVAC sıcaklık/nem (Max %60) ve yangın algılama testleri doğrulandı',
    criteria: 'Test tutanakları ve nem sensörü doğrulaması',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Boru/kablo şaft geçişlerinde yangın durdurucu ve haşere önleyici mastik kapamaları yapıldı',
    criteria:
      'EI 60/90 kompartıman bütünlüğü ve açık delik kalmadığının kontrolü',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnce temizlik ve zemin/raf aks işaretlemesi tamamlanarak işletmeye teslim edildi',
    criteria:
      'Tozsuz sertleştirilmiş beton yüzeyi ve palet yerleşimine hazır onay',
  },
];

const ROOF_OFFICE_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title:
      'Alçıpan / akustik bölme duvar karkasları, ses yalıtımı ve cam bölme kasa boşlukları tamamlandı',
    criteria: 'Mimari aks, şakül, taşyünü dolgu ve kapı/cam bölme net ölçüleri',
  },
  {
    code: '1.2',
    phase: 1,
    title:
      'Döşeme altı ve duvar içi kuvvetli akım, UPS, data (Cat6A/Fiber), CCTV & kartlı geçiş borulaması yapıldı',
    criteria:
      'Kuvvetli akım ve zayıf akım hatlarının ayrı güzergâhlarda döşenmesi',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Tavan üstü FCU, taze hava kanalı ve yoğuşma drenajı kaba güzergâhı yapıldı',
    criteria:
      'Boru basınç/sızdırmazlık testi ve tavan kotu çakışma kontrolü (Yangın/sprinkler borulaması üstten Faz 4’te yapılır)',
  },
  {
    code: '1.4',
    phase: 1,
    title:
      'Kaba sıva, alçıpan derz bandı/saten ve kaba zemin temizliği tamamlandı',
    criteria: 'Yükseltilmiş döşeme altı düz ve kuru betonarme yüzey kontrolü',
  },
  {
    code: '2.1',
    phase: 2,
    title:
      'Yükseltilmiş döşeme altı beton yüzeye tozuma önleyici astar/epoksi boya uygulandı',
    criteria:
      'Döşeme altı tozlanmasını ve statik yük birikimini önleyen tam kaplama',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Döşeme altı kablo tavaları (Enerji / UPS / Data ayrı) ve floor-box güzergâhları tamamlandı',
    criteria: 'Elektromanyetik girişimi önleyen ayırma mesafesi ve etiketleme',
  },
  {
    code: '2.3',
    phase: 2,
    title:
      'Yükseltilmiş döşeme ayak/stringer şasesi lazer terazide kuruldu ve eşpotansiyel topraklandı',
    criteria:
      'Bitmiş döşeme kotu (karo halı + panel kalınlığı dahil), ayak yapıştırma ve topraklama sürekliliği',
  },
  {
    code: '2.4',
    phase: 2,
    title:
      'Döşeme altı tüm tesisatlar ve ayak şasesi kapatma öncesi onaylandı (Hold-Point)',
    criteria: 'Kablo/tava/topraklama fotoğraflı kayıt ve panel kapatma izni',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Yükseltilmiş döşeme panelleri + karo halı (Sistem Odası’nda antistatik kaplama) tamamlandı',
    criteria:
      'Sallanma/ses kontrolü, yönlü karo halı döşeme, geçiş profilleri ve floor-box kesimleri',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      'Duvar son kat su bazlı mat boya, süpürgelikler ve akustik cam bölme montajları tamamlandı',
    criteria: 'Cam fitilleri, silikon/mastik ve renk/doku homojenliği kontrolü',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'Akustik taşyünü / alçıpan asma tavan ve FCU müdahale kapakları tamamlandı',
    criteria:
      'Aydınlatma, menfez ve dedektör kesimlerinin simetri/terazi kontrolü',
  },
  {
    code: '3.4',
    phase: 3,
    title:
      'Ofis kapıları, cam kapı aksesuarları ve kartlı geçiş kilit/manyetik kontakları monte edildi',
    criteria:
      'Sessiz kapanma ayarı, yangın kaçış yönü ve kilit fonksiyon kontrolü',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'FCU, lineer taze hava/dönüş menfezleri ve oda termostatı (+22°C ±2) montajı tamamlandı',
    criteria: 'Ses seviyesi, drenaj eğimi ve hava üfleme yönü kontrolü',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'LED ofis aydınlatması, zemin buatı (floor-box) enerji/UPS/data prizleri bağlandı ve test edildi',
    criteria: 'Lüks seviyesi, priz etiketleme, Cat6A/Fiber uç sertifikasyonu',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'Üstten yangın/sprinkler borulaması, adresli yangın algılama, acil anons, CCTV ve kartlı geçiş cihaz montajları tamamlandı',
    criteria:
      'Tavan üstü yangın/sprinkler borulaması, Sistem Odası’nda erken algılama / gazlı söndürme & UPS koordinasyonu',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Enerji, UPS, data/ağ, kartlı geçiş ve HVAC konfor/debi fonksiyon testleri doğrulandı',
    criteria: 'Tüm floor-box ve ofis prizlerinin yük/topraklama ölçümü',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Döşeme altı ve tavan üstü şaft geçişlerinde yangın durdurucu kapamalar tamamlandı',
    criteria: 'Akustik ses geçişi ve yangın kompartıman bütünlüğü teyidi',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnce temizlik (vakumlu karo halı/cam temizliği) tamamlandı; mahal mobilya yerleşimine teslim edildi',
    criteria: 'Hasarsız panel/halı yüzeyi ve anahtar teslim tutanağı',
  },
];

const SOCIAL_WET_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title:
      'Bölme duvarlar, kapı boşlukları ve tesisat şaft duvarları tamamlandı',
    criteria:
      'Mimari aks, şakül, engelli WC (150 cm dönüş) ve kapı açılım kontrolü',
  },
  {
    code: '1.2',
    phase: 1,
    title:
      'Sıva öncesi duvar içi elektrik, aydınlatma, el kurutma/priz ve yangın algılama/acil anons kasaları yapıldı',
    criteria:
      'Islak hacimlerde IP44/IP65 zonlama ve 30 mA kaçak akım hattı (Yangın borulaması seramik sonrası üstten Faz 4’te yapılır)',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Temiz/sıcak su, gömme rezervuar ve pis su/yer süzgeci tesisatı çekilip basınç testi yapıldı',
    criteria:
      'WC/abdesthane/duş/lavabo bağlantı kotları ve sızdırmazlık tutanağı',
  },
  {
    code: '1.4',
    phase: 1,
    title: 'Kaba/ince duvar sıvası ve şap altı zemin hazırlığı tamamlandı',
    criteria: 'Seramik/boya altı mastar ve köşe profil kontrolü',
  },
  {
    code: '2.1',
    phase: 2,
    title:
      'Zemin tesviye / eğim şapı (ıslak hacimlerde süzgece %1 eğimle) döküldü',
    criteria: 'Yüzey düzgünlüğü, kuruma/nem ölçümü ve kapı eşik kotu kontrolü',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Islak hacimlerde duvar-zemin pah bandı ve çift kat sürme su yalıtımı uygulandı',
    criteria:
      'WC/Abdesthane/Soyunma/Sauna/Çamaşırhane’de zorunlu (Mescit/Kuru sosyal alanda Uygulanmaz)',
  },
  {
    code: '2.3',
    phase: 2,
    title:
      'Su yalıtımı ve şap nem kontrolü onaylandı (Zemin kaplamasına geçiş Hold-Point)',
    criteria:
      'Sızdırmazlık kontrolü; halı/parke/kauçuk alanlarda CM nem ölçümü',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Mahal tipine uygun zemin kaplaması (Seramik / Halı / Kauçuk / Parke) tamamlandı',
    criteria:
      'WC·Yemekhane·Kafeterya: Seramik | Mescit: Halı | Spor: Kauçuk | 2.Kat Suit: Parke/Halı | Sauna: Seramik+Ahşap ızgara',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      'Duvar kaplamaları (seramik / boya / sauna ahşabı) ve WC seperatör bölmeleri tamamlandı',
    criteria:
      'Kompakt laminat seperatörler, aynalar, süpürgelikler ve antibakteriyel derz',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'Yeşil alçıpan / clip-in alüminyum veya akustik asma tavan ve müdahale kapakları tamamlandı',
    criteria: 'Neme dayanıklı tavan bitişi ve havalandırma menfez hizalaması',
  },
  {
    code: '3.4',
    phase: 3,
    title:
      'Kapılar, vitrifiye/armatürler, engelli tutunma barları ve dolap/hijyen aksesuarları takıldı',
    criteria:
      'Klozet, lavabo, batarya, sabunluk, soyunma/kuşgözü dolap sabitlenmesi',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'WC/duş/sauna egzozu (600×250 kolon bağlantılı), FCU ve taze hava montajları tamamlandı',
    criteria:
      'Negatif basınç (koku kaçışını önleme) ve mescit/soyunma yüksek taze hava debisi',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'IP44/IP65 aydınlatma, prizler, acil yönlendirme ve sauna/soyunma güvenlik ekipmanları bağlandı',
    criteria:
      'Sauna ısı/kaçak akım koruması, engelli WC acil çağrı ipi ve hijyen bariyeri (varsa)',
  },
  {
    code: '4.3',
    phase: 4,
    title:
      'Üstten yangın/sprinkler borulaması (seramik sonrası) ve acil anons/algılama montajları tamamlandı',
    criteria:
      'Seramik/tavan sonrası üstten açık güzergâh yangın borulaması ve basınç testi',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Sıhhi tesisat akış/sızdırmazlık, elektrik RCD (30 mA) ve HVAC/egzoz testleri doğrulandı',
    criteria: 'Sıcak/soğuk su debisi, gider tahliyesi ve koku fermanı kontrolü',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Islak birleşimlerde antibakteriyel silikon ve şaft geçişlerinde yangın durdurucu uygulandı',
    criteria: 'Vitrifiye/tezgâh kenarı tam sızdırmazlık ve haşere/nem koruması',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnce temizlik tamamlandı; sosyal/personel mahali kullanıma hazır teslim edildi',
    criteria: 'Korumaların sökümü, aksesuar tamlığı ve anahtar teslim tutanağı',
  },
];

const TECHNICAL_CIRCULATION_CHECKLIST: readonly CheckTemplate[] = [
  {
    code: '1.1',
    phase: 1,
    title:
      'Yangın kompartıman duvarları (EI 60/90), merdiven/asansör boşlukları ve şaft açıklıkları tamamlandı',
    criteria:
      'BYKHY kaçış genişlikleri, asansör kuyu ölçüleri (AS001/AS002-003) ve şakül kontrolü',
  },
  {
    code: '1.2',
    phase: 1,
    title:
      'Ana kablo tavaları, busbar, topraklama barası ve yangın algılama/basınçlandırma kaba altyapısı yapıldı',
    criteria:
      'Ana mekanik şaft (385×275 cm) bakır boru 70 cm servis boşluğu ve elektrik güzergâhı (Yangın/doğalgaz borulaması üstten Faz 4’te tamamlanır)',
  },
  {
    code: '1.3',
    phase: 1,
    title:
      'Teknik oda gider/süzgeçleri, kolektör kaideleri ve kaba duvar tamiratları tamamlandı',
    criteria: 'Kazan/hidrofor/chiller drenaj bağlantısı ve su baskını önlemi',
  },
  {
    code: '2.1',
    phase: 2,
    title:
      'Zemin tesviye / yüzey sertleştiricili beton (veya kaçış yolunda şap + basamak kalıbı) tamamlandı',
    criteria:
      'Bodrum teknik/elektrik odalarında direkt sertleştirilmiş beton; kaçış yolunda eşiksiz kot',
  },
  {
    code: '2.2',
    phase: 2,
    title:
      'Zemin kuruma/düzgünlük ve teknik cihaz beton kaideleri onaylandı (Hold-Point)',
    criteria:
      'Titreşim takozu/ankraj hazırlığı ve yüzeyde tozuma/su birikmesi olmaması',
  },
  {
    code: '3.1',
    phase: 3,
    title:
      'Zemin bitişi tamamlandı (Sertleştirilmiş beton derzi / Kaymaz seramik / Elektrikte izole kauçuk paspas)',
    criteria:
      'Elektrik pano önlerinde TS EN 61111 izole paspas; kaçış merdiveninde kaymaz burunluk',
  },
  {
    code: '3.2',
    phase: 3,
    title:
      'Duvar ve tavan toz tutmaz boyası ile korkuluk/küpeşte montajları tamamlandı',
    criteria:
      'Tozsuz elektrik/teknik hacim ve merdiven korkuluk sağlamlık kontrolü',
  },
  {
    code: '3.3',
    phase: 3,
    title:
      'EI 60/90 sertifikalı yangın kapıları, panik barlar ve kendinden kapanır hidrolikler takıldı',
    criteria:
      'Kaçış yönüne açılım, duman fitili ve yangın güvenlik holü kapı senkronizasyonu',
  },
  {
    code: '4.1',
    phase: 4,
    title:
      'Teknik oda havalandırması, merdiven/hol basınçlandırma ve mekanik ekipman bağlantıları tamamlandı',
    criteria:
      'Yangın anında pozitif basınçlandırma ve teknik oda ısı tahliyesi',
  },
  {
    code: '4.2',
    phase: 4,
    title:
      'Ana/tali elektrik panoları, üstten yangın/doğalgaz borulaması (varsa), acil aydınlatma (bataryalı), yangın dolabı ve dedektörler bağlandı',
    criteria:
      'Kaplama sonrası üstten borulama, pano tek hat şeması, etiketleme, topraklama direnci ve 30 m hortum erişimi',
  },
  {
    code: '5.1',
    phase: 5,
    title:
      'Kat/şaft geçişlerinde REI 120 yangın durdurucu (50 mm taşyünü + HILTI 120 dk boya/mastik) tamamlandı',
    criteria:
      'Elektrik ve mekanik şaftlarda sıfır açık boşluk — fotoğraflı yangın durdurucu onayı',
  },
  {
    code: '5.2',
    phase: 5,
    title:
      'Yangın senaryosu, acil aydınlatma, panik bar, topraklama ve mekanik/asansör testleri doğrulandı',
    criteria: 'BYKHY uyumluluk kontrolü ve devreye alma tutanakları',
  },
  {
    code: '5.3',
    phase: 5,
    title:
      'İnce temizlik ve güvenlik levhaları (yüksek gerilim / kaçış yönü) tamamlanarak teslim edildi',
    criteria: 'Engelsiz kaçış yolu ve pano/ekipman erişim kontrolü',
  },
];

const PROFILE_CHECKLISTS: Record<RoomProfile, readonly CheckTemplate[]> = {
  'wet-production': STANDARD_ROOM_CHECKLIST,
  'cooking-bakery': COOKING_BAKERY_CHECKLIST,
  'cold-room': COLD_ROOM_CHECKLIST,
  'dry-production': DRY_PRODUCTION_CHECKLIST,
  'basement-storage': BASEMENT_STORAGE_CHECKLIST,
  'roof-office': ROOF_OFFICE_CHECKLIST,
  'social-wet': SOCIAL_WET_CHECKLIST,
  'technical-circulation': TECHNICAL_CIRCULATION_CHECKLIST,
};

export const STANDARD_PHASE_HANDOVERS: readonly HandoverStageTemplate[] = [
  {
    code: '1-2',
    fromPhase: 1,
    toPhase: 2,
    label: 'Faz 1 → Faz 2 (Altyapıdan Şapa)',
    fromTeam: 'Duvar + MEP Altyapı Ekibi',
    toTeam: 'Şap & Yalıtım Ekibi',
  },
  {
    code: '2-3',
    fromPhase: 2,
    toPhase: 3,
    label: 'Faz 2 → Faz 3 (Yalıtımdan Kaplamaya)',
    fromTeam: 'Şap & Yalıtım Ekibi',
    toTeam: 'Seramik / İnce İşler Ekibi',
  },
  {
    code: '3-4',
    fromPhase: 3,
    toPhase: 4,
    label: 'Faz 3 → Faz 4 (İnce İşten Montaja)',
    fromTeam: 'İnce İşler Ekibi',
    toTeam: 'MEP & Yangın Montaj Ekibi',
  },
  {
    code: '4-5',
    fromPhase: 4,
    toPhase: 5,
    label: 'Faz 4 → Faz 5 (Final Mahal Teslimi)',
    fromTeam: 'Tüm Disiplinler',
    toTeam: 'İşveren / İşletme Ekibi',
  },
];

const PROFILE_HANDOVERS: Partial<
  Record<RoomProfile, readonly HandoverStageTemplate[]>
> = {
  'cold-room': [
    {
      code: '1-2',
      fromPhase: 1,
      toPhase: 2,
      label: 'Faz 1 → Faz 2 (Rebate Kottan Isı Yalıtımına)',
      fromTeam: 'Kaba Yapı + MEP Altyapı',
      toTeam: 'Soğuk Oda Zemin & XPS Ekibi',
    },
    {
      code: '2-3',
      fromPhase: 2,
      toPhase: 3,
      label: 'Faz 2 → Faz 3 (Koruma Şapından Seramik & Panele)',
      fromTeam: 'XPS + Q188 Koruma Şapı Ekibi',
      toTeam: 'Seramik & PIR Panel Ekibi',
    },
    {
      code: '3-4',
      fromPhase: 3,
      toPhase: 4,
      label: 'Faz 3 → Faz 4 (Panelden Soğutma Montajına)',
      fromTeam: 'Seramik & Panel Ekibi',
      toTeam: 'Soğutma & Otomasyon Ekibi',
    },
    {
      code: '4-5',
      fromPhase: 4,
      toPhase: 5,
      label: 'Faz 4 → Faz 5 (24s Rejim Testi & Teslim)',
      fromTeam: 'Soğutma Yüklenicisi',
      toTeam: 'İşveren / İşletme Ekibi',
    },
  ],
  'basement-storage': [
    {
      code: '1-2',
      fromPhase: 1,
      toPhase: 2,
      label: 'Faz 1 → Faz 2 (Altyapıdan Saha Betonuna)',
      fromTeam: 'Duvar + MEP Altyapı',
      toTeam: 'Endüstriyel Beton Ekibi',
    },
    {
      code: '2-3',
      fromPhase: 2,
      toPhase: 3,
      label: 'Faz 2 → Faz 3 (Sertleştirilmiş Betondan Derz & Boyaya)',
      fromTeam: 'Endüstriyel Beton Ekibi',
      toTeam: 'Derz, Boya & Kapı Ekibi',
    },
    {
      code: '3-4',
      fromPhase: 3,
      toPhase: 4,
      label: 'Faz 3 → Faz 4 (Kapı/Boyadan MEP & Yangına)',
      fromTeam: 'İnce İşler Ekibi',
      toTeam: 'MEP & Yangın Ekibi',
    },
    {
      code: '4-5',
      fromPhase: 4,
      toPhase: 5,
      label: 'Faz 4 → Faz 5 (Final Depo Teslimi)',
      fromTeam: 'Tüm Disiplinler',
      toTeam: 'İşveren / Lojistik İşletme',
    },
  ],
  'roof-office': [
    {
      code: '1-2',
      fromPhase: 1,
      toPhase: 2,
      label: 'Faz 1 → Faz 2 (Kaba Altyapıdan Döşeme Altına)',
      fromTeam: 'Alçıpan + MEP Kaba Ekibi',
      toTeam: 'Yükseltilmiş Döşeme & Zayıf Akım',
    },
    {
      code: '2-3',
      fromPhase: 2,
      toPhase: 3,
      label: 'Faz 2 → Faz 3 (Döşeme Altı Onayından Karo Halıya)',
      fromTeam: 'Yükseltilmiş Döşeme Ekibi',
      toTeam: 'Karo Halı, Cam Bölme & Tavan Ekibi',
    },
    {
      code: '3-4',
      fromPhase: 3,
      toPhase: 4,
      label: 'Faz 3 → Faz 4 (İnce İşten Floor-Box & FCU Montajına)',
      fromTeam: 'İnce İşler Ekibi',
      toTeam: 'Elektrik, Data & HVAC Ekibi',
    },
    {
      code: '4-5',
      fromPhase: 4,
      toPhase: 5,
      label: 'Faz 4 → Faz 5 (Final Ofis Teslimi)',
      fromTeam: 'Tüm Disiplinler',
      toTeam: 'İşveren / Yönetim',
    },
  ],
};

export function inferProfileFromRegime(regime: RoomRegime): RoomProfile {
  if (regime === 'Soğuk Oda') return 'cold-room';
  if (regime === 'İdari / Sosyal') return 'roof-office';
  if (regime === 'Kuru Alan') return 'dry-production';
  return 'wet-production';
}

export function inferFloorKey(floor: string): RoomFloorKey {
  const upper = floor.toUpperCase();
  if (
    upper.includes('-01') ||
    upper.includes('BODRUM') ||
    upper.includes('-3,99') ||
    upper.includes('-3.99')
  ) {
    return '-01 FFL';
  }
  if (
    upper.includes('00 FFL') ||
    upper.includes('ZEMİN') ||
    upper.includes('ZEMIN') ||
    upper.includes('GROUND')
  ) {
    return '00 FFL';
  }
  if (
    upper.includes('01 FFL') ||
    upper.includes('1. KAT') ||
    upper.includes('1. NORMAL')
  ) {
    return '01 FFL';
  }
  if (
    upper.includes('02 FFL') ||
    upper.includes('2. KAT') ||
    upper.includes('2. NORMAL')
  ) {
    return '02 FFL';
  }
  if (
    upper.includes('03 FFL') ||
    upper.includes('3. KAT') ||
    upper.includes('ÇATI') ||
    upper.includes('CATI')
  ) {
    return '03 FFL';
  }
  return '';
}

export function defaultRoomSpecs(profile: RoomProfile, floor = ''): RoomSpecs {
  const meta = ROOM_PROFILE_META[profile];
  const floorKey = inferFloorKey(floor);
  const beamClearHeight =
    floorKey === '-01 FFL'
      ? '3,29 m net kiriş altı'
      : floorKey === '00 FFL'
        ? '2,91 m net kiriş altı (62 cm kiriş sarkması)'
        : floorKey === '01 FFL'
          ? '2,91–2,95 m net kiriş altı'
          : floorKey === '02 FFL'
            ? '2,97 m net kiriş altı'
            : floorKey === '03 FFL'
              ? 'Çatı / ofis katı (+11,085 m)'
              : 'Proje kesit kotuna göre teyit';
  return {
    profile,
    floorKey,
    floorFinish: meta.defaultFloorFinish,
    wallFinish: meta.defaultWallFinish,
    ceilingFinish: meta.defaultCeilingFinish,
    climateTarget: profile === 'cold-room' ? '+4°C / -18°C (±2)' : '+22°C (±2)',
    humidityTarget:
      profile === 'basement-storage'
        ? 'MAX %60'
        : profile === 'wet-production' ||
            profile === 'cooking-bakery' ||
            profile === 'dry-production'
          ? '%40-%60 ARASI'
          : 'Standart',
    beamClearHeight,
    mepSummary: 'Proje MEP / FCU ve tesisat paftalarına göre kontrol',
    fireClass: meta.defaultFireClass,
  };
}

export function getChecklistTemplateForProfile(
  profile: RoomProfile,
): readonly CheckTemplate[] {
  return PROFILE_CHECKLISTS[profile] ?? STANDARD_ROOM_CHECKLIST;
}

export function getHandoverStagesForProfile(
  profile: RoomProfile,
): readonly HandoverStageTemplate[] {
  return PROFILE_HANDOVERS[profile] ?? STANDARD_PHASE_HANDOVERS;
}

export function createDefaultRoomHandover(input: {
  id?: string;
  code: string;
  name: string;
  floor: string;
  areaSqm: number | null;
  regime: RoomRegime;
  recordNo?: string;
  profile?: RoomProfile;
  specs?: RoomSpecs;
}): RoomHandover {
  const cleanCode = input.code.trim();
  const normalizedCode = cleanCode
    .replace(/[^a-zA-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toUpperCase();
  const profile =
    input.specs?.profile ??
    input.profile ??
    inferProfileFromRegime(input.regime);
  const resolvedSpecs =
    input.specs ?? defaultRoomSpecs(profile, input.floor.trim());
  const nowIso = new Date().toISOString();
  const checklistTemplate = getChecklistTemplateForProfile(profile);
  const handoverTemplate = getHandoverStagesForProfile(profile);

  return {
    id: input.id ?? `room-${normalizedCode || Date.now()}`,
    code: cleanCode,
    name: input.name.trim(),
    floor: input.floor.trim(),
    areaSqm: input.areaSqm,
    regime: input.regime,
    recordNo: input.recordNo?.trim() || `QA-${normalizedCode || 'MAHAL'}`,
    checklist: checklistTemplate.map((item) => ({
      id: `${normalizedCode}-${item.code}`,
      code: item.code,
      phase: item.phase,
      title: item.title,
      criteria: item.criteria,
      status: 'Bekliyor',
      note: '',
      checkedBy: '',
      checkedAt: null,
    })),
    handovers: handoverTemplate.map((stage) => ({
      ...stage,
      checkDate: null,
      decision: 'Bekliyor',
      approver: '',
      note: '',
    })),
    punchList: [],
    version: 1,
    updatedAt: nowIso,
    specs: resolvedSpecs,
  };
}

/**
 * Migrates stored room checklists to the latest phase rules (e.g. moving overhead
 * natural gas and fire/sprinkler piping out of Faz 1 into post-ceramic Faz 4)
 * while preserving all saved statuses, notes, timestamps, and photos.
 */
export function normalizeRoomChecklistWithTemplate(
  room: RoomHandover,
): RoomHandover {
  const profile = room.specs?.profile ?? inferProfileFromRegime(room.regime);
  const template = getChecklistTemplateForProfile(profile);
  const normalizedRoomCode = room.code
    .trim()
    .replace(/[^a-zA-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toUpperCase();

  const existingByCode = new Map<string, RoomCheckItem>();
  for (const item of room.checklist) {
    existingByCode.set(item.code, item);
  }

  // Legacy cooking-bakery migration: old 4.4 was UL300 fire suppression -> move to 4.5, freeing 4.4 for post-ceramic natural gas
  if (profile === 'cooking-bakery') {
    const legacy44 = existingByCode.get('4.4');
    if (
      legacy44 &&
      !existingByCode.has('4.5') &&
      /UL300/i.test(legacy44.title)
    ) {
      existingByCode.set('4.5', {
        ...legacy44,
        id: `${normalizedRoomCode}-4.5`,
        code: '4.5',
      });
      existingByCode.delete('4.4');
    }
  }

  const templateCodes = new Set(template.map((t) => t.code));
  const merged: RoomCheckItem[] = template.map((tpl) => {
    const existing = existingByCode.get(tpl.code);
    if (existing) {
      const refreshText = tpl.phase === 1 || tpl.phase === 4;
      return {
        ...existing,
        phase: tpl.phase,
        title: refreshText ? tpl.title : existing.title,
        criteria: refreshText ? tpl.criteria : existing.criteria,
      };
    }
    return {
      id: `${normalizedRoomCode || 'MAHAL'}-${tpl.code}`,
      code: tpl.code,
      phase: tpl.phase,
      title: tpl.title,
      criteria: tpl.criteria,
      status: 'Bekliyor',
      note: '',
      checkedBy: '',
      checkedAt: null,
    };
  });

  // Preserve any custom non-template checklist entries added on site
  for (const item of room.checklist) {
    if (!templateCodes.has(item.code)) {
      merged.push(item);
    }
  }

  return {
    ...room,
    checklist: merged,
  };
}

export type PhaseStats = {
  total: number;
  applicable: number;
  passed: number;
  missing: number;
  pending: number;
  na: number;
  openPunchCount: number;
  readyForHandover: boolean;
};

export function getPhaseStats(
  room: RoomHandover,
  phase: RoomPhaseNumber,
): PhaseStats {
  const items = room.checklist.filter((item) => item.phase === phase);
  let passed = 0;
  let missing = 0;
  let pending = 0;
  let na = 0;
  for (const item of items) {
    if (item.status === 'Uygun') passed += 1;
    else if (item.status === 'Eksik') missing += 1;
    else if (item.status === 'Uygulanmaz') na += 1;
    else pending += 1;
  }
  const openPunchCount = room.punchList.filter(
    (punch) => punch.phase === phase && punch.status === 'Açık',
  ).length;
  const total = items.length;
  const applicable = total - na;
  const readyForHandover =
    total > 0 && pending === 0 && missing === 0 && openPunchCount === 0;
  return {
    total,
    applicable,
    passed,
    missing,
    pending,
    na,
    openPunchCount,
    readyForHandover,
  };
}

export function getApprovalRoleMeta(role: ApprovalRoleId) {
  return APPROVAL_ROLES.find((item) => item.id === role) ?? APPROVAL_ROLES[0];
}

export function createDefaultDisciplineApprovals(): DisciplineApprovalEntry[] {
  return APPROVAL_ROLES.map((role) => ({
    role: role.id,
    decision: 'Bekliyor',
    approverName: '',
    approverEmail: '',
    updatedAt: null,
    note: '',
    photos: [],
  }));
}

export function getStageDisciplineApprovals(
  stage: PhaseHandover,
): DisciplineApprovalEntry[] {
  const existing = new Map(
    (stage.disciplineApprovals ?? []).map((entry) => [entry.role, entry]),
  );
  return APPROVAL_ROLES.map((role) => {
    const found = existing.get(role.id);
    if (!found) {
      return {
        role: role.id,
        decision: 'Bekliyor',
        approverName: '',
        approverEmail: '',
        updatedAt: null,
        note: '',
        photos: [],
      };
    }
    return {
      ...found,
      photos: Array.isArray(found.photos) ? found.photos : [],
    };
  });
}

function normalizeApproverIdentity(entry: DisciplineApprovalEntry): string {
  const email = entry.approverEmail.trim().toLocaleLowerCase('tr-TR');
  if (email) return email;
  const name = entry.approverName.trim().toLocaleLowerCase('tr-TR');
  if (name) return `name:${name}`;
  return '';
}

export function canActorFastTrackHandover(input: {
  isLive: boolean;
  canEdit: boolean;
  isAdmin?: boolean;
  roleKey?: string | null;
  disciplineRole?: ApprovalRoleId | 'admin' | null;
  actorEmail?: string | null;
}): boolean {
  if (!input.canEdit) return false;
  if (!input.isLive) return true;
  return Boolean(
    input.isAdmin ||
    input.roleKey === 'proje_muduru' ||
    input.disciplineRole === 'project_manager' ||
    input.disciplineRole === 'admin',
  );
}

export function analyzeStageApprovals(
  stage: PhaseHandover,
): StageApprovalAnalysis {
  const entries = getStageDisciplineApprovals(stage);
  const approvedRoles = entries.filter((item) => item.decision === 'Onaylandı');
  const conditionalRoles = entries.filter(
    (item) => item.decision === 'Şartlı Onay',
  );
  const rejectedRoles = entries.filter(
    (item) => item.decision === 'Red / Çakışma',
  );
  const pendingRoles = entries.filter((item) => item.decision === 'Bekliyor');

  const distinctApproverSet = new Set<string>();
  for (const entry of approvedRoles) {
    const id = normalizeApproverIdentity(entry);
    if (id) distinctApproverSet.add(id);
  }
  const distinctApproverIds = Array.from(distinctApproverSet);
  const distinctApproverCount = distinctApproverIds.length;
  const hasDuplicateActor = approvedRoles.length > distinctApproverCount;
  const pmFastTrack = Boolean(stage.pmFastTrack);
  const quorumMet =
    (distinctApproverCount >= REQUIRED_DISTINCT_APPROVERS || pmFastTrack) &&
    rejectedRoles.length === 0;

  const conflicts: ApprovalConflict[] = [];

  if (rejectedRoles.length > 0 && approvedRoles.length > 0) {
    const rejLabels = rejectedRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    const appLabels = approvedRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    const rejNotes = rejectedRoles
      .map((item) =>
        item.note.trim()
          ? `${getApprovalRoleMeta(item.role).shortLabel}: "${item.note.trim()}"`
          : null,
      )
      .filter(Boolean)
      .join(' · ');
    conflicts.push({
      id: `${stage.code}-approve-reject`,
      stageCode: stage.code,
      stageLabel: stage.label,
      severity: 'critical',
      title: 'Disiplinler Arası Onay / Red Çakışması',
      detail: `${appLabels} onay verirken ${rejLabels} Red / Çakışma işaretledi.${rejNotes ? ` (${rejNotes})` : ''}`,
      involvedRoles: [
        ...approvedRoles.map((item) => item.role),
        ...rejectedRoles.map((item) => item.role),
      ],
    });
  } else if (rejectedRoles.length > 0) {
    const rejLabels = rejectedRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    const rejNotes = rejectedRoles
      .map((item) =>
        item.note.trim()
          ? `${getApprovalRoleMeta(item.role).shortLabel}: "${item.note.trim()}"`
          : null,
      )
      .filter(Boolean)
      .join(' · ');
    conflicts.push({
      id: `${stage.code}-reject-block`,
      stageCode: stage.code,
      stageLabel: stage.label,
      severity: 'critical',
      title: 'Disiplin Red / Çakışma Blokajı',
      detail: `${rejLabels} bu faz geçişinde Red / Çakışma bildirdi.${rejNotes ? ` (${rejNotes})` : ''}`,
      involvedRoles: rejectedRoles.map((item) => item.role),
    });
  }

  if (approvedRoles.length > 0 && conditionalRoles.length > 0) {
    const condLabels = conditionalRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    const appLabels = approvedRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    const condNotes = conditionalRoles
      .map((item) =>
        item.note.trim()
          ? `${getApprovalRoleMeta(item.role).shortLabel}: "${item.note.trim()}"`
          : null,
      )
      .filter(Boolean)
      .join(' · ');
    conflicts.push({
      id: `${stage.code}-approve-conditional`,
      stageCode: stage.code,
      stageLabel: stage.label,
      severity: 'warning',
      title: 'Onay / Şartlı Onay Uyuşmazlığı',
      detail: `${appLabels} tam onay verirken ${condLabels} şartlı onay düştü.${condNotes ? ` (${condNotes})` : ''}`,
      involvedRoles: [
        ...approvedRoles.map((item) => item.role),
        ...conditionalRoles.map((item) => item.role),
      ],
    });
  }

  if (hasDuplicateActor && !quorumMet && !pmFastTrack) {
    conflicts.push({
      id: `${stage.code}-duplicate-actor`,
      stageCode: stage.code,
      stageLabel: stage.label,
      severity: 'warning',
      title: 'Bağımsız 3 Kişi Onayı Eksik (Aynı Kullanıcı)',
      detail: `Aynı giriş yapan kullanıcı birden fazla disiplinde onay verdi (${approvedRoles.length} disiplin onayı / ${distinctApproverCount} farklı kişi). Kesin onay için en az ${REQUIRED_DISTINCT_APPROVERS} farklı kişi onayı gerekir.`,
      involvedRoles: approvedRoles.map((item) => item.role),
    });
  }

  const stageNotes = Array.isArray(stage.approvalNotes)
    ? stage.approvalNotes
    : [];
  const entryNoteCount = entries.filter((entry) => entry.note.trim()).length;
  const entryPhotoCount = entries.reduce(
    (sum, entry) => sum + entry.photos.length,
    0,
  );
  const threadPhotoCount = stageNotes.reduce(
    (sum, item) => sum + (Array.isArray(item.photos) ? item.photos.length : 0),
    0,
  );

  return {
    entries,
    approvedRoles,
    conditionalRoles,
    rejectedRoles,
    pendingRoles,
    distinctApproverIds,
    distinctApproverCount,
    requiredApprovers: REQUIRED_DISTINCT_APPROVERS,
    quorumMet,
    pmFastTrack,
    pmFastTrackBy: stage.pmFastTrackBy ?? '',
    pmFastTrackAt: stage.pmFastTrackAt ?? null,
    pmFastTrackNote: stage.pmFastTrackNote ?? '',
    hasDuplicateActor,
    conflicts,
    hasConflict: conflicts.length > 0,
    hasCriticalConflict: conflicts.some((item) => item.severity === 'critical'),
    noteCount: entryNoteCount + stageNotes.length,
    photoCount: entryPhotoCount + threadPhotoCount,
  };
}

export function analyzeRoomApprovals(room: RoomHandover): RoomApprovalSummary {
  const stageAnalyses = {} as Record<
    PhaseHandover['code'],
    StageApprovalAnalysis
  >;
  const conflicts: ApprovalConflict[] = [];
  let totalPhotos = 0;
  let totalNotes = 0;
  let maxDistinctApprovers = 0;
  let quorumStagesCount = 0;

  for (const stage of room.handovers) {
    const analysis = analyzeStageApprovals(stage);
    stageAnalyses[stage.code] = analysis;
    conflicts.push(...analysis.conflicts);
    totalPhotos += analysis.photoCount;
    totalNotes += analysis.noteCount;
    if (analysis.distinctApproverCount > maxDistinctApprovers) {
      maxDistinctApprovers = analysis.distinctApproverCount;
    }
    if (analysis.quorumMet) {
      quorumStagesCount += 1;
    }
  }

  for (const item of room.checklist) {
    if (Array.isArray(item.photos)) totalPhotos += item.photos.length;
  }
  for (const punch of room.punchList) {
    if (Array.isArray(punch.photos)) totalPhotos += punch.photos.length;
  }

  const criticalConflictCount = conflicts.filter(
    (item) => item.severity === 'critical',
  ).length;

  return {
    stageAnalyses,
    conflicts,
    conflictCount: conflicts.length,
    criticalConflictCount,
    hasConflict: conflicts.length > 0,
    totalPhotos,
    totalNotes,
    maxDistinctApprovers,
    quorumStagesCount,
  };
}

export function canApproveHandover(
  room: RoomHandover,
  handover: PhaseHandover,
  options?: { requireQuorum?: boolean; allowPmFastTrack?: boolean },
): { allowed: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const effectiveFastTrack = Boolean(
    options?.allowPmFastTrack || handover.pmFastTrack,
  );
  const requiredPhases: RoomPhaseNumber[] =
    handover.code === '4-5'
      ? [1, 2, 3, 4, 5]
      : ([1, 2, 3, 4] as const).filter((num) => num <= handover.fromPhase);

  for (const phaseNumber of requiredPhases) {
    const stats = getPhaseStats(room, phaseNumber);
    if (stats.missing > 0) {
      reasons.push(
        `Faz ${phaseNumber} içinde ${stats.missing} eksik madde var.`,
      );
    }
    if (!effectiveFastTrack && stats.pending > 0) {
      reasons.push(
        `Faz ${phaseNumber} içinde ${stats.pending} bekleyen madde tamamlanmadı.`,
      );
    }
    if (stats.openPunchCount > 0) {
      reasons.push(
        `Faz ${phaseNumber} için ${stats.openPunchCount} açık Punch List kaydı kapanmadı.`,
      );
    }
  }

  const approvalAnalysis = analyzeStageApprovals(handover);
  if (approvalAnalysis.rejectedRoles.length > 0) {
    const roles = approvalAnalysis.rejectedRoles
      .map((item) => getApprovalRoleMeta(item.role).label)
      .join(', ');
    reasons.push(
      `Disiplin çakışması / red var (${roles}). Çakışma giderilmeden onay verilemez.`,
    );
  }
  if (
    options?.requireQuorum &&
    !effectiveFastTrack &&
    !approvalAnalysis.quorumMet
  ) {
    reasons.push(
      `En az ${REQUIRED_DISTINCT_APPROVERS} farklı giriş yapan kişi onayı gerekir (mevcut: ${approvalAnalysis.distinctApproverCount}/${REQUIRED_DISTINCT_APPROVERS}).`,
    );
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

export function computeRoomProgress(room: RoomHandover): {
  completed: number;
  applicable: number;
  percent: number;
  openPunchCount: number;
  missingCount: number;
  status: 'Teslim Edildi' | 'Eksikli' | 'Devam Ediyor' | 'Planlandı';
} {
  let completed = 0;
  let applicable = 0;
  let missingCount = 0;
  for (const item of room.checklist) {
    if (item.status === 'Uygulanmaz') continue;
    applicable += 1;
    if (item.status === 'Uygun') completed += 1;
    else if (item.status === 'Eksik') missingCount += 1;
  }
  const openPunchCount = room.punchList.filter(
    (punch) => punch.status === 'Açık',
  ).length;
  const percent = applicable ? Math.round((completed / applicable) * 100) : 0;
  const finalHandover = room.handovers.find((item) => item.code === '4-5');
  const finalApproved =
    finalHandover?.decision === 'Kesin Teslim' ||
    finalHandover?.decision === 'Uygun';

  let status: 'Teslim Edildi' | 'Eksikli' | 'Devam Ediyor' | 'Planlandı';
  if (
    finalApproved &&
    percent === 100 &&
    missingCount === 0 &&
    openPunchCount === 0
  ) {
    status = 'Teslim Edildi';
  } else if (missingCount > 0 || openPunchCount > 0) {
    status = 'Eksikli';
  } else if (completed > 0) {
    status = 'Devam Ediyor';
  } else {
    status = 'Planlandı';
  }

  return {
    completed,
    applicable,
    percent,
    openPunchCount,
    missingCount,
    status,
  };
}

export function nextRoomCode(rooms: RoomHandover[]): string {
  let highest = 100;
  for (const room of rooms) {
    const match = /^M-(\d+)$/i.exec(room.code.trim());
    if (match) {
      const value = Number.parseInt(match[1] ?? '0', 10);
      if (value > highest) highest = value;
    }
  }
  return `M-${String(highest + 1).padStart(3, '0')}`;
}

export type RoomSeedInput = {
  code: string;
  name: string;
  floorKey: Exclude<RoomFloorKey, ''>;
  floor: string;
  areaSqm: number | null;
  regime: RoomRegime;
  profile: RoomProfile;
  floorFinish: string;
  wallFinish: string;
  ceilingFinish: string;
  climateTarget: string;
  humidityTarget: string;
  beamClearHeight: string;
  mepSummary: string;
  fireClass: string;
};

export function buildRoomCatalogFromSeeds(
  seeds: readonly RoomSeedInput[],
): RoomHandover[] {
  return seeds.map((seed) =>
    createDefaultRoomHandover({
      id: `room-${seed.code.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      code: seed.code,
      name: seed.name,
      floor: seed.floor,
      areaSqm: seed.areaSqm,
      regime: seed.regime,
      profile: seed.profile,
      specs: {
        profile: seed.profile,
        floorKey: seed.floorKey,
        floorFinish: seed.floorFinish,
        wallFinish: seed.wallFinish,
        ceilingFinish: seed.ceilingFinish,
        climateTarget: seed.climateTarget,
        humidityTarget: seed.humidityTarget,
        beamClearHeight: seed.beamClearHeight,
        mepSummary: seed.mepSummary,
        fireClass: seed.fireClass,
      },
    }),
  );
}

const VALID_ROOM_PROFILES = new Set<string>(ROOM_PROFILES);
const VALID_ROOM_FLOOR_KEYS = new Set<string>(ROOM_FLOOR_KEYS);
const VALID_ROOM_REGIMES = new Set<string>(ROOM_REGIMES);
const VALID_CHECK_STATUSES = new Set<string>(CHECK_STATUSES);
const VALID_HANDOVER_DECISIONS = new Set<string>(HANDOVER_DECISIONS);
const VALID_PUNCH_STATUSES = new Set<string>(PUNCH_STATUSES);
const VALID_APPROVAL_ROLES = new Set<string>(
  APPROVAL_ROLES.map((role) => role.id),
);
const VALID_DISCIPLINE_DECISIONS = new Set<string>(
  DISCIPLINE_APPROVAL_DECISIONS,
);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const clean = readTrimmedString(value);
  return clean || null;
}

function readRoomPhase(
  value: unknown,
  fallback: RoomPhaseNumber = 1,
): RoomPhaseNumber {
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number.parseInt(value.trim(), 10)
        : Number.NaN;
  if (
    numeric === 1 ||
    numeric === 2 ||
    numeric === 3 ||
    numeric === 4 ||
    numeric === 5
  ) {
    return numeric;
  }
  return fallback;
}

function parseValidRoomProfile(value: unknown): RoomProfile | null {
  const clean = readTrimmedString(value);
  return VALID_ROOM_PROFILES.has(clean) ? (clean as RoomProfile) : null;
}

function parseValidFloorKey(value: unknown): RoomFloorKey {
  const clean = readTrimmedString(value);
  if (!clean) return '';
  if (VALID_ROOM_FLOOR_KEYS.has(clean)) {
    return clean as Exclude<RoomFloorKey, ''>;
  }
  return inferFloorKey(clean);
}

function sanitizeFieldPhotos(raw: unknown): FieldPhotoAttachment[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const photos: FieldPhotoAttachment[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    const id = readTrimmedString(item.id) || `photo-${i + 1}`;
    const dataUrl = typeof item.dataUrl === 'string' ? item.dataUrl : '';
    const driveUrl = readTrimmedString(item.driveUrl);
    if (!dataUrl && !driveUrl) continue;
    const driveStatusRaw = readTrimmedString(item.driveStatus);
    const driveStatus =
      driveStatusRaw === 'synced' ||
      driveStatusRaw === 'local' ||
      driveStatusRaw === 'failed'
        ? driveStatusRaw
        : undefined;
    const driveFileId = readTrimmedString(item.driveFileId);
    const driveFolderUrl = readTrimmedString(item.driveFolderUrl);
    const driveError = readTrimmedString(item.driveError);
    photos.push({
      id,
      dataUrl,
      caption: readTrimmedString(item.caption),
      addedBy: readTrimmedString(item.addedBy),
      addedAt: readTrimmedString(item.addedAt) || new Date().toISOString(),
      ...(driveFileId ? { driveFileId } : {}),
      ...(driveUrl ? { driveUrl } : {}),
      ...(driveFolderUrl ? { driveFolderUrl } : {}),
      ...(driveStatus ? { driveStatus } : {}),
      ...(driveError ? { driveError } : {}),
    });
  }
  return photos.length > 0 ? photos : undefined;
}

function sanitizeDisciplineApprovals(
  raw: unknown,
): DisciplineApprovalEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const entries: DisciplineApprovalEntry[] = [];
  for (const item of raw) {
    if (!isPlainRecord(item)) continue;
    const roleRaw = readTrimmedString(item.role);
    if (!VALID_APPROVAL_ROLES.has(roleRaw)) continue;
    const decisionRaw = readTrimmedString(item.decision);
    const decision: DisciplineApprovalDecision = VALID_DISCIPLINE_DECISIONS.has(
      decisionRaw,
    )
      ? (decisionRaw as DisciplineApprovalDecision)
      : 'Bekliyor';
    entries.push({
      role: roleRaw as ApprovalRoleId,
      decision,
      approverName: readTrimmedString(item.approverName),
      approverEmail: readTrimmedString(item.approverEmail),
      updatedAt: readNullableString(item.updatedAt),
      note: typeof item.note === 'string' ? item.note : '',
      photos: sanitizeFieldPhotos(item.photos) ?? [],
    });
  }
  return entries.length > 0 ? entries : undefined;
}

function sanitizeApprovalNotes(
  raw: unknown,
): DisciplineApprovalNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const notes: DisciplineApprovalNote[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    const roleRaw = readTrimmedString(item.role);
    const role: ApprovalRoleId = VALID_APPROVAL_ROLES.has(roleRaw)
      ? (roleRaw as ApprovalRoleId)
      : 'site_coordinator';
    const text = readTrimmedString(item.text);
    const photos = sanitizeFieldPhotos(item.photos) ?? [];
    if (!text && photos.length === 0) continue;
    notes.push({
      id: readTrimmedString(item.id) || `note-${i + 1}`,
      role,
      authorName: readTrimmedString(item.authorName),
      authorEmail: readTrimmedString(item.authorEmail),
      text,
      createdAt: readTrimmedString(item.createdAt) || new Date().toISOString(),
      photos,
    });
  }
  return notes.length > 0 ? notes : undefined;
}

/**
 * Validates and normalizes a RoomSpecs object from Supabase JSONB or JSON catalog import.
 * Partial objects are safely completed via defaultRoomSpecs(). Returns null when raw is
 * not an object or contains no recognized technical spec fields.
 */
export function parseRoomSpecs(
  raw: unknown,
  fallback?: { profile?: RoomProfile; regime?: RoomRegime; floor?: string },
): RoomSpecs | null {
  if (!isPlainRecord(raw)) return null;

  const validProfile = parseValidRoomProfile(raw.profile);
  const validFloorKey = parseValidFloorKey(raw.floorKey);
  const floorFinish = readTrimmedString(raw.floorFinish);
  const wallFinish = readTrimmedString(raw.wallFinish);
  const ceilingFinish = readTrimmedString(raw.ceilingFinish);
  const climateTarget = readTrimmedString(raw.climateTarget);
  const humidityTarget = readTrimmedString(raw.humidityTarget);
  const beamClearHeight = readTrimmedString(raw.beamClearHeight);
  const mepSummary = readTrimmedString(raw.mepSummary);
  const fireClass = readTrimmedString(raw.fireClass);

  const hasAnyRecognizedField = Boolean(
    validProfile ||
    validFloorKey ||
    floorFinish ||
    wallFinish ||
    ceilingFinish ||
    climateTarget ||
    humidityTarget ||
    beamClearHeight ||
    mepSummary ||
    fireClass,
  );
  if (!hasAnyRecognizedField) return null;

  const profile: RoomProfile =
    validProfile ??
    fallback?.profile ??
    (fallback?.regime
      ? inferProfileFromRegime(fallback.regime)
      : 'wet-production');
  const floorKey: RoomFloorKey =
    validFloorKey || inferFloorKey(fallback?.floor ?? '');
  const defaults = defaultRoomSpecs(profile, floorKey || fallback?.floor || '');

  return {
    profile,
    floorKey,
    floorFinish: floorFinish || defaults.floorFinish,
    wallFinish: wallFinish || defaults.wallFinish,
    ceilingFinish: ceilingFinish || defaults.ceilingFinish,
    climateTarget: climateTarget || defaults.climateTarget,
    humidityTarget: humidityTarget || defaults.humidityTarget,
    beamClearHeight: beamClearHeight || defaults.beamClearHeight,
    mepSummary: mepSummary || defaults.mepSummary,
    fireClass: fireClass || defaults.fireClass,
  };
}

export const ROOM_CATALOG_SCHEMA_VERSION = 1;

export type RoomCatalogManifest = {
  schemaVersion: number;
  projectCode?: string;
  exportedAt: string;
  rooms: RoomHandover[];
};

export function serializeRoomCatalogManifest(
  rooms: readonly RoomHandover[],
  projectCode?: string,
): string {
  const normalizedRooms: RoomHandover[] = rooms.map((room) => {
    const specs =
      parseRoomSpecs(room.specs, {
        regime: room.regime,
        floor: room.floor,
      }) ?? defaultRoomSpecs(inferProfileFromRegime(room.regime), room.floor);
    return {
      ...room,
      specs,
    };
  });
  const cleanProjectCode = projectCode?.trim();
  const manifest: RoomCatalogManifest = {
    schemaVersion: ROOM_CATALOG_SCHEMA_VERSION,
    ...(cleanProjectCode ? { projectCode: cleanProjectCode } : {}),
    exportedAt: new Date().toISOString(),
    rooms: normalizedRooms,
  };
  return JSON.stringify(manifest, null, 2);
}

const FLAT_SPEC_KEYS = [
  'profile',
  'floorKey',
  'floorFinish',
  'wallFinish',
  'ceilingFinish',
  'climateTarget',
  'humidityTarget',
  'beamClearHeight',
  'mepSummary',
  'fireClass',
] as const;

export function parseRoomCatalogManifest(rawJson: string): {
  rooms: RoomHandover[];
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return {
      rooms: [],
      errors: ['JSON içeriği boş. Geçerli bir mahal kataloğu dosyası seçin.'],
      warnings,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      rooms: [],
      errors: ['Geçersiz JSON formatı: dosya ayrıştırılamadı.'],
      warnings,
    };
  }

  let rawItems: unknown[];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (isPlainRecord(parsed) && Array.isArray(parsed.rooms)) {
    if (
      typeof parsed.schemaVersion === 'number' &&
      Number.isFinite(parsed.schemaVersion) &&
      parsed.schemaVersion > ROOM_CATALOG_SCHEMA_VERSION
    ) {
      warnings.push(
        `Katalog şema sürümü (v${parsed.schemaVersion}) desteklenen sürümden (v${ROOM_CATALOG_SCHEMA_VERSION}) yeni; uyumlu alanlar okundu.`,
      );
    }
    rawItems = parsed.rooms;
  } else {
    return {
      rooms: [],
      errors: [
        'JSON kökü bir mahal dizisi veya { rooms: [...] } manifest nesnesi olmalıdır.',
      ],
      warnings,
    };
  }

  if (rawItems.length === 0) {
    return {
      rooms: [],
      errors: ['Katalog dosyasında içe aktarılacak mahal kaydı bulunamadı.'],
      warnings,
    };
  }

  const orderedCodes: string[] = [];
  const roomsByKey = new Map<string, RoomHandover>();

  for (let index = 0; index < rawItems.length; index += 1) {
    const rowLabel = `Satır #${index + 1}`;
    const item = rawItems[index];
    if (!isPlainRecord(item)) {
      errors.push(`${rowLabel}: Geçersiz kayıt (JSON nesnesi bekleniyor).`);
      continue;
    }

    const code = readTrimmedString(item.code);
    const name = readTrimmedString(item.name);
    if (!code) {
      errors.push(`${rowLabel}: Zorunlu 'code' (mahal kodu) alanı eksik.`);
      continue;
    }
    if (!name) {
      errors.push(
        `${rowLabel} (${code}): Zorunlu 'name' (mahal adı) alanı eksik.`,
      );
      continue;
    }

    // Parse areaSqm (accepts numeric or Turkish comma decimal string)
    let areaSqm: number | null = null;
    if (
      item.areaSqm !== undefined &&
      item.areaSqm !== null &&
      item.areaSqm !== ''
    ) {
      const numeric =
        typeof item.areaSqm === 'number'
          ? item.areaSqm
          : typeof item.areaSqm === 'string'
            ? Number(item.areaSqm.trim().replace(',', '.'))
            : Number.NaN;
      if (Number.isFinite(numeric) && numeric >= 0) {
        areaSqm = numeric;
      } else {
        warnings.push(`${code}: Geçersiz alan değeri ('areaSqm') yok sayıldı.`);
      }
    }

    // Merge flat seed spec properties with nested `specs` object (nested wins on conflict)
    const nestedSpecs = isPlainRecord(item.specs) ? item.specs : null;
    const combinedSpecsRaw: Record<string, unknown> = {};
    for (const key of FLAT_SPEC_KEYS) {
      if (item[key] !== undefined && item[key] !== null) {
        combinedSpecsRaw[key] = item[key];
      }
    }
    if (nestedSpecs) {
      for (const key of FLAT_SPEC_KEYS) {
        if (nestedSpecs[key] !== undefined && nestedSpecs[key] !== null) {
          combinedSpecsRaw[key] = nestedSpecs[key];
        }
      }
    }

    const rawProfileCandidate = combinedSpecsRaw.profile;
    const validProfile = parseValidRoomProfile(rawProfileCandidate);
    if (
      typeof rawProfileCandidate === 'string' &&
      rawProfileCandidate.trim() &&
      !validProfile
    ) {
      warnings.push(
        `${code}: Bilinmeyen mahal profili '${rawProfileCandidate.trim()}' yerine varsayılan profil atandı.`,
      );
    }

    const rawRegime = readTrimmedString(item.regime);
    let regime: RoomRegime;
    if (VALID_ROOM_REGIMES.has(rawRegime)) {
      regime = rawRegime as RoomRegime;
    } else {
      if (rawRegime) {
        warnings.push(
          `${code}: Bilinmeyen rejim '${rawRegime}' yerine profil/varsayılan rejim atandı.`,
        );
      }
      regime = validProfile
        ? ROOM_PROFILE_META[validProfile].regime
        : 'Islak Üretim';
    }

    const initialFloor = readTrimmedString(item.floor);
    const resolvedProfile: RoomProfile =
      validProfile ?? inferProfileFromRegime(regime);
    const parsedSpecs =
      parseRoomSpecs(combinedSpecsRaw, {
        profile: resolvedProfile,
        regime,
        floor: initialFloor,
      }) ?? defaultRoomSpecs(resolvedProfile, initialFloor);

    const floor =
      initialFloor ||
      (parsedSpecs.floorKey ? ROOM_FLOOR_LABELS[parsedSpecs.floorKey] : '');
    const finalSpecs: RoomSpecs = {
      ...parsedSpecs,
      floorKey: parsedSpecs.floorKey || inferFloorKey(floor),
    };

    const rawId = readTrimmedString(item.id);
    const rawRecordNo = readTrimmedString(item.recordNo);
    const baseRoom = createDefaultRoomHandover({
      ...(rawId ? { id: rawId } : {}),
      code,
      name,
      floor,
      areaSqm,
      regime,
      ...(rawRecordNo ? { recordNo: rawRecordNo } : {}),
      profile: finalSpecs.profile,
      specs: finalSpecs,
    });

    const normalizedCode = code
      .replace(/[^a-zA-Z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toUpperCase();

    // Preserve valid checklist items if provided
    let checklist = baseRoom.checklist;
    if (Array.isArray(item.checklist) && item.checklist.length > 0) {
      const sanitizedChecklist: RoomCheckItem[] = [];
      for (let ci = 0; ci < item.checklist.length; ci += 1) {
        const entry = item.checklist[ci];
        if (!isPlainRecord(entry)) continue;
        const entryCode = readTrimmedString(entry.code);
        const entryTitle = readTrimmedString(entry.title);
        if (!entryCode || !entryTitle) continue;
        const statusRaw = readTrimmedString(entry.status);
        const status: CheckStatus = VALID_CHECK_STATUSES.has(statusRaw)
          ? (statusRaw as CheckStatus)
          : 'Bekliyor';
        const photos = sanitizeFieldPhotos(entry.photos);
        sanitizedChecklist.push({
          id: readTrimmedString(entry.id) || `${normalizedCode}-${entryCode}`,
          code: entryCode,
          phase: readRoomPhase(entry.phase, 1),
          title: entryTitle,
          criteria: readTrimmedString(entry.criteria),
          status,
          note: typeof entry.note === 'string' ? entry.note : '',
          checkedBy: readTrimmedString(entry.checkedBy),
          checkedAt: readNullableString(entry.checkedAt),
          ...(photos ? { photos } : {}),
        });
      }
      if (sanitizedChecklist.length > 0) {
        checklist = sanitizedChecklist;
      }
    }

    // Preserve valid handovers if provided
    let handovers = baseRoom.handovers;
    if (Array.isArray(item.handovers) && item.handovers.length > 0) {
      const incomingByCode = new Map<string, Record<string, unknown>>();
      for (const stage of item.handovers) {
        if (!isPlainRecord(stage)) continue;
        const stageCode = readTrimmedString(stage.code);
        if (stageCode) incomingByCode.set(stageCode, stage);
      }
      if (incomingByCode.size > 0) {
        handovers = baseRoom.handovers.map((templateStage) => {
          const incoming = incomingByCode.get(templateStage.code);
          if (!incoming) return templateStage;
          const decisionRaw = readTrimmedString(incoming.decision);
          const decision: HandoverDecision = VALID_HANDOVER_DECISIONS.has(
            decisionRaw,
          )
            ? (decisionRaw as HandoverDecision)
            : 'Bekliyor';
          const disciplineApprovals = sanitizeDisciplineApprovals(
            incoming.disciplineApprovals,
          );
          const approvalNotes = sanitizeApprovalNotes(incoming.approvalNotes);
          const hasFastTrack =
            typeof incoming.pmFastTrack === 'boolean' ||
            Boolean(readTrimmedString(incoming.pmFastTrackAt));
          return {
            ...templateStage,
            label: readTrimmedString(incoming.label) || templateStage.label,
            fromTeam:
              readTrimmedString(incoming.fromTeam) || templateStage.fromTeam,
            toTeam: readTrimmedString(incoming.toTeam) || templateStage.toTeam,
            checkDate: readNullableString(incoming.checkDate),
            decision,
            approver: readTrimmedString(incoming.approver),
            note: typeof incoming.note === 'string' ? incoming.note : '',
            ...(disciplineApprovals ? { disciplineApprovals } : {}),
            ...(approvalNotes ? { approvalNotes } : {}),
            ...(hasFastTrack
              ? {
                  pmFastTrack: Boolean(incoming.pmFastTrack),
                  pmFastTrackBy: readTrimmedString(incoming.pmFastTrackBy),
                  pmFastTrackEmail: readTrimmedString(
                    incoming.pmFastTrackEmail,
                  ),
                  pmFastTrackAt: readNullableString(incoming.pmFastTrackAt),
                  pmFastTrackNote: readTrimmedString(incoming.pmFastTrackNote),
                }
              : {}),
          };
        });
      }
    }

    // Preserve valid punchList items if provided
    let punchList: PunchItem[] = [];
    if (Array.isArray(item.punchList) && item.punchList.length > 0) {
      const sanitizedPunches: PunchItem[] = [];
      for (let pi = 0; pi < item.punchList.length; pi += 1) {
        const punch = item.punchList[pi];
        if (!isPlainRecord(punch)) continue;
        const description = readTrimmedString(punch.description);
        if (!description) continue;
        const statusRaw = readTrimmedString(punch.status);
        const status: PunchStatus = VALID_PUNCH_STATUSES.has(statusRaw)
          ? (statusRaw as PunchStatus)
          : 'Açık';
        const photos = sanitizeFieldPhotos(punch.photos);
        const linkedKanbanCode = readTrimmedString(punch.linkedKanbanCode);
        const notes = Array.isArray(punch.notes)
          ? punch.notes
              .filter((n): n is string => typeof n === 'string')
              .map((n) => n.trim())
              .filter(Boolean)
          : [];
        sanitizedPunches.push({
          id:
            readTrimmedString(punch.id) || `punch-${normalizedCode}-${pi + 1}`,
          phase: readRoomPhase(punch.phase, 1),
          description,
          owner: readTrimmedString(punch.owner) || 'İlgili taşeron',
          dueDate: readNullableString(punch.dueDate),
          status,
          closingNote:
            typeof punch.closingNote === 'string' ? punch.closingNote : '',
          ...(notes.length > 0 ? { notes } : {}),
          createdAt:
            readTrimmedString(punch.createdAt) ||
            new Date().toISOString().slice(0, 10),
          ...(photos ? { photos } : {}),
          ...(linkedKanbanCode ? { linkedKanbanCode } : {}),
        });
      }
      punchList = sanitizedPunches;
    }

    const version =
      typeof item.version === 'number' &&
      Number.isInteger(item.version) &&
      item.version > 0
        ? item.version
        : 1;
    const updatedAt = readTrimmedString(item.updatedAt) || baseRoom.updatedAt;

    const builtRoom = normalizeRoomChecklistWithTemplate({
      ...baseRoom,
      checklist,
      handovers,
      punchList,
      version,
      updatedAt,
      specs: finalSpecs,
    });

    const dedupeKey = code.toUpperCase();
    if (roomsByKey.has(dedupeKey)) {
      warnings.push(
        `Yinelenen mahal kodu (${code}) tespit edildi; dosyadaki son kayıt esas alındı.`,
      );
    } else {
      orderedCodes.push(dedupeKey);
    }
    roomsByKey.set(dedupeKey, builtRoom);
  }

  const rooms = orderedCodes
    .map((key) => roomsByKey.get(key))
    .filter((room): room is RoomHandover => Boolean(room));

  return { rooms, errors, warnings };
}

function normalizeRoomCodeSeparators(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

/**
 * Resolves a room by raw code across exact case-insensitive match,
 * split-room suffix prefix (e.g. `CODE` -> `CODE-A`), and separator-normalized match.
 */
export function resolveRoomByCode(
  rooms: readonly RoomHandover[],
  rawCode: string,
): RoomHandover | null {
  const target = rawCode.trim().toUpperCase();
  if (!target) return null;

  // Pass 1: exact trimmed case-insensitive match
  const exact = rooms.find((room) => room.code.trim().toUpperCase() === target);
  if (exact) return exact;

  // Pass 2: split-room prefix match (e.g. PRJ/319/101 -> PRJ/319/101-A)
  const splitPrefix = `${target}-`;
  const splitMatches = rooms
    .filter((room) => room.code.trim().toUpperCase().startsWith(splitPrefix))
    .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
  if (splitMatches[0]) return splitMatches[0];

  // Pass 3: separator-normalized match (spaces, underscores, hyphens -> '/')
  const normTarget = normalizeRoomCodeSeparators(target);
  if (!normTarget) return null;

  const normExact = rooms.find(
    (room) => normalizeRoomCodeSeparators(room.code) === normTarget,
  );
  if (normExact) return normExact;

  const normPrefix = `${normTarget}/`;
  const normPrefixMatches = rooms
    .filter((room) =>
      normalizeRoomCodeSeparators(room.code).startsWith(normPrefix),
    )
    .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
  return normPrefixMatches[0] ?? null;
}

/**
 * Sorts rooms in canonical floor order (-01 FFL -> 03 FFL, unknown last),
 * then by room code using Turkish numeric collation.
 */
export function sortRoomsByFloorAndCode(
  rooms: readonly RoomHandover[],
): RoomHandover[] {
  const floorOrder = new Map<string, number>(
    ROOM_FLOOR_KEYS.map((key, index) => [key, index]),
  );
  const unknownOrder = ROOM_FLOOR_KEYS.length;

  return [...rooms].sort((a, b) => {
    const floorA = a.specs?.floorKey || inferFloorKey(a.floor);
    const floorB = b.specs?.floorKey || inferFloorKey(b.floor);
    const orderA = floorOrder.get(floorA) ?? unknownOrder;
    const orderB = floorOrder.get(floorB) ?? unknownOrder;
    if (orderA !== orderB) return orderA - orderB;
    return a.code.localeCompare(b.code, 'tr', { numeric: true });
  });
}

/**
 * Builds a portal deep link to a room card while preserving subpath deployments
 * (e.g. GitHub Pages `/repo-name/`) and stripping trailing `index.html`.
 */
export function buildRoomDeepLinkUrl(
  roomCode: string,
  base: { origin: string; pathname?: string },
): string {
  const origin = base.origin.trim().replace(/\/+$/, '');
  const rawPath = (base.pathname ?? '/').trim();
  const stripped = rawPath
    .replace(/\/index\.html?$/i, '')
    .replace(/\/+$/, '')
    .replace(/^\/+/, '');
  const cleanPath = stripped ? `/${stripped}/` : '/';
  return `${origin}${cleanPath}?room=${encodeURIComponent(roomCode.trim())}`;
}

