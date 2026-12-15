import type {
  RoomFloorKey,
  RoomProfile,
  RoomRegime,
  RoomSpecs,
} from './room-handover.ts';

export type SampleRoomSeed = {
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

/**
 * Örnek şantiye mahal listesi (5 kat, 8 standart mahal profili).
 * Gerçek projelerde kullanıcılar yeni mahalleri doğrudan panelden veya kurulum paketinden ekleyebilir.
 */
export const SAMPLE_ROOM_SEEDS: readonly SampleRoomSeed[] = [
  {
    code: 'PRJ/001/001',
    name: 'ANA DEPO & MAL KABUL ALANI',
    floorKey: '-01 FFL',
    floor: 'Bodrum Kat (-01 FFL)',
    areaSqm: 145.5,
    regime: 'Kuru Alan',
    profile: 'basement-storage',
    floorFinish:
      'Direkt Yüzey Sertleştiricili Helikopter Perdahlı Beton + Poliüretan Derz',
    wallFinish: 'Sıva + Silinebilir Akrilik Boya + Köşe Darbe Bariyeri',
    ceilingFinish: 'Brüt Beton Tavan / Toz Tutmaz Boya',
    climateTarget: '+18°C (±3)',
    humidityTarget: 'Max %60',
    beamClearHeight: '3,60 m net kiriş altı',
    mepSummary: 'Genel havalandırma, adresli yangın algılama ve acil aydınlatma',
    fireClass: 'OT-3 Depo · EI 60/90 Kompartıman Duvar & Yangın Kapısı',
  },
  {
    code: 'PRJ/002/001',
    name: 'ANA TEKNİK & TRAFO / PANO ODASI',
    floorKey: '-01 FFL',
    floor: 'Bodrum Kat (-01 FFL)',
    areaSqm: 38.4,
    regime: 'Kuru Alan',
    profile: 'technical-circulation',
    floorFinish:
      'Yüzey Sertleştiricili Beton + İzole Paspas (Kablo Galerisi Koordinasyonlu)',
    wallFinish: 'Sıva + Toz Tutmaz Boya (EI 60/90 Yangın Kompartımanı)',
    ceilingFinish: 'Brüt Tavan + Kat Geçişlerinde REI 120 Yangın Durdurucu',
    climateTarget: '+20°C (±3)',
    humidityTarget: 'Standart',
    beamClearHeight: '3,40 m net kiriş altı',
    mepSummary: 'Topraklama barası, pano besleme kanalları ve duman tahliye',
    fireClass: 'BYKHY Teknik Kompartıman · REI 120 & EI 60/90 Kapı',
  },
  {
    code: 'PRJ/101/001',
    name: 'ISLAK ÜRETİM & YIKAMA BÖLÜMÜ',
    floorKey: '00 FFL',
    floor: 'Zemin Kat (00 FFL)',
    areaSqm: 96.0,
    regime: 'Islak Üretim',
    profile: 'wet-production',
    floorFinish:
      'Endüstriyel Kaymaz Seramik (R11/R12) + Epoksi Derz (%1,5-2 Süzgeç Eğimli)',
    wallFinish: 'Tam Boy Hijyenik Duvar Seramiği + İçbükey Süpürgelik',
    ceilingFinish: 'Hijyenik Buhar Dayanımlı Boya / Clip-In Asma Tavan',
    climateTarget: '+18°C / +22°C',
    humidityTarget: 'Havalandırma Kontrollü',
    beamClearHeight: '3,80 m net kiriş altı',
    mepSummary:
      'Paslanmaz yer kanalı, sıcak/soğuk su hatları ve IP65 aydınlatma',
    fireClass: 'OT-2 Üretim · IP65 Islak Hacim & Drenaj Altyapısı',
  },
  {
    code: 'PRJ/102/001',
    name: 'PİŞİRME & ISIL İŞLEM HATTI',
    floorKey: '00 FFL',
    floor: 'Zemin Kat (00 FFL)',
    areaSqm: 84.2,
    regime: 'Islak Üretim',
    profile: 'cooking-bakery',
    floorFinish:
      'Endüstriyel Kaymaz Seramik (R11/R12) + Isı/Kimyasal Dayanımlı Epoksi Derz',
    wallFinish: 'Tam Boy Hijyenik Duvar Seramiği + İçbükey Süpürgelik',
    ceilingFinish: 'Hijyenik Buhar Dayanımlı Boya / Davlumbaz Kotu Koordineli',
    climateTarget: '+22°C (±3)',
    humidityTarget: 'Emiş & Taze Hava Dengeli',
    beamClearHeight: '4,10 m net kiriş altı',
    mepSummary:
      'Kaynaklı DKP davlumbaz egzozu, doğalgaz emniyet vanası, 380V güç ve su bağlantısı',
    fireClass: 'OT-2 Üretim · 2 mm DKP Kanal + 120 dk İzolasyon + UL300 Söndürme',
  },
  {
    code: 'PRJ/103/001',
    name: 'SOĞUK MUHAFAZA ODASI (+4°C)',
    floorKey: '01 FFL',
    floor: '1. Kat (01 FFL)',
    areaSqm: 42.8,
    regime: 'Soğuk Oda',
    profile: 'cold-room',
    floorFinish:
      'Gömme Zemin + XPS Isı Yalıtımı + Donatılı Koruma Şapı + Kaymaz Seramik',
    wallFinish: '100 mm PIR/PUR Sandviç Panel (Gıda Tipi Sac)',
    ceilingFinish: '100 mm PIR/PUR Tavan Paneli',
    climateTarget: '+2°C / +4°C',
    humidityTarget: '%75 - %85',
    beamClearHeight: '3,50 m panel içi net',
    mepSummary:
      'Evaporatör drenajı, ısıtmalı kapı eşiği, sıcaklık sensörü ve acil alarm',
    fireClass: 'OT-2 / B-s2,d0 PIR Panel',
  },
  {
    code: 'PRJ/201/001',
    name: 'KURU PAKETLEME & AMBALAJ HOLÜ',
    floorKey: '01 FFL',
    floor: '1. Kat (01 FFL)',
    areaSqm: 118.4,
    regime: 'Kuru Alan',
    profile: 'dry-production',
    floorFinish: 'Endüstriyel Kaymaz Seramik (R11) + Hijyenik Derz',
    wallFinish: 'Tam Boy Hijyenik Duvar Seramiği + İçbükey Süpürgelik',
    ceilingFinish: 'Hijyenik Boya / Clip-In Asma Tavan',
    climateTarget: '+20°C (±2)',
    humidityTarget: 'Max %60',
    beamClearHeight: '3,65 m net kiriş altı',
    mepSummary: 'FCU iklimlendirme, data/priz hatları ve yüksek verimli LED',
    fireClass: 'OT-2 Kuru Alan · Yangın Algılama & Acil Çıkış Yönlendirme',
  },
  {
    code: 'PRJ/202/001',
    name: 'PERSONEL SOYUNMA & ISLAK HACİM',
    floorKey: '02 FFL',
    floor: '2. Kat (02 FFL)',
    areaSqm: 34.6,
    regime: 'İdari / Sosyal',
    profile: 'social-wet',
    floorFinish: 'Sürme Su Yalıtımı Üzeri Kaymaz Seramik (R11)',
    wallFinish: 'Tam Boy Seramik / Silinebilir Hijyenik Boya',
    ceilingFinish: 'Neme Dayanıklı Yeşil Alçıpan / Clip-In Tavan',
    climateTarget: '+22°C (±2)',
    humidityTarget: 'Egzoz Kontrollü',
    beamClearHeight: '3,10 m net tavan altı',
    mepSummary: 'Vitrifiye, sıcak/soğuk su kolektörü, çekvalf ve egzoz fanı',
    fireClass: 'Sosyal / Personel Hacmi · BYKHY Kaçış & Algılama',
  },
  {
    code: 'PRJ/301/001',
    name: 'PROJE YÖNETİM & TOPLANTI OFİSİ',
    floorKey: '03 FFL',
    floor: '3. Kat / Çatı Ofis (03 FFL)',
    areaSqm: 64.0,
    regime: 'İdari / Sosyal',
    profile: 'roof-office',
    floorFinish: 'Yükseltilmiş Döşeme + Karo Halı (Floor-Box Enerji/Data)',
    wallFinish: 'Alçıpan / Akustik Cam Bölme + Su Bazlı Mat Boya',
    ceilingFinish: 'Akustik Asma Tavan + Müdahale Kapakları',
    climateTarget: '+22°C (±1)',
    humidityTarget: '%45 - %55',
    beamClearHeight: '3,00 m net tavan altı',
    mepSummary: 'VRF iç ünite, taze hava menfezi, CAT6A data ve UPS prizler',
    fireClass: 'İdari Ofis · Adresli Algılama & Acil Anons',
  },
];

const SPECS_BY_CODE = new Map<string, RoomSpecs>(
  SAMPLE_ROOM_SEEDS.map((seed) => [
    seed.code.toUpperCase(),
    {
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
  ]),
);

export function findSampleRoomSpecs(code: string): RoomSpecs | null {
  return SPECS_BY_CODE.get(code.trim().toUpperCase()) ?? null;
}
