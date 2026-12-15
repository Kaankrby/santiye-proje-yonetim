/**
 * Şantiye Proje Yönetim Merkezi · Google Drive Otomatik Arşiv & Saha Fotoğraf Köprüsü v2.2
 * (Sıfır Silme / Sürüm Korumalı)
 *
 * Desteklenen klasörler:
 * - rooms     -> 01_Mahal_Fotograflari / <Kat> / <MahalKodu_MahalAdi>
 * - kanban    -> 02_Kanban_Saha_Konulari / YYYY-MM (veya <KonuKodu>)
 * - reports   -> 03_Saha_Raporlari / YYYY-MM
 * - documents -> 04_Belgeler_ve_Revizyonlar / YYYY-MM (veya <BelgeKodu>)
 *
 * Sıfır Silme Garantisi:
 * - Eski dosya veya önceki girdi ASLA çöpe atılmaz / silinmez (hiçbir silme API çağrısı bulunmaz).
 * - Aynı gün ikinci yükleme yapılırsa dosya adına saat damgası (_HHmmss) eklenerek tüm sürümler korunur.
 *
 * Hızlı Kurulum:
 * 1. Google Drive üzerinde projeniz için boş bir ana klasör oluşturun ve URL'deki ID'yi kopyalayın.
 * 2. https://script.google.com adresinde yeni bir proje açın ve bu dosyanın tüm içeriğini yapıştırın.
 * 3. Aşağıdaki ROOT_FOLDER_ID alanına kendi Drive ana klasör ID'nizi yazın.
 * 4. Proje Ayarları → Komut Dosyası Özellikleri bölümünden `UPLOAD_SECRET` ekleyin
 *    (veya aşağıdaki FALLBACK_UPLOAD_SECRET değerini güçlü bir parola ile değiştirin).
 * 5. Üst araç çubuğundan `setupFolders` fonksiyonunu seçip bir kez Çalıştırın;
 *    4 alt klasörü oluşturur ve `.env` dosyasına yapıştıracağınız satırları Günlük'e (Log) yazar.
 * 6. Sağ üstten "Dağıt" → "Yeni dağıtım" → "Web Uygulaması" (Yürütme: Ben, Erişim: Herkes) ile yayınlayın.
 */

var PROJECT_NAME = 'Şantiye Proje';
var ROOT_FOLDER_ID = 'BURAYA_ANA_DRIVE_KLASOR_ID_YAZIN';

// İsteğe bağlı: Mevcut alt klasör ID'lerini manuel sabitlemek isterseniz doldurun.
// Boş bırakılırsa ROOT_FOLDER_ID altında CATEGORY_FOLDER_NAMES adlarıyla otomatik bulunur/oluşturulur.
var CATEGORY_FOLDERS = {
  rooms: '',
  kanban: '',
  reports: '',
  documents: '',
};

var CATEGORY_FOLDER_NAMES = {
  rooms: '01_Mahal_Fotograflari',
  kanban: '02_Kanban_Saha_Konulari',
  reports: '03_Saha_Raporlari',
  documents: '04_Belgeler_ve_Revizyonlar',
};

// Script Property (`UPLOAD_SECRET`) tanımlı değilse kullanılır. Üretimde mutlaka değiştirin!
var DEFAULT_PLACEHOLDER_SECRET = 'DEGISTIRIN_GIZLI_YUKLEME_ANAHTARI';
var FALLBACK_UPLOAD_SECRET = 'DEGISTIRIN_GIZLI_YUKLEME_ANAHTARI';

var ALLOWED_MIME_PREFIXES = ['image/', 'text/'];
var ALLOWED_EXACT_MIMES = {
  'application/pdf': true,
  'application/json': true,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': true,
  'application/vnd.ms-excel': true,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
  'application/octet-stream': true,
};
var ALLOWED_EXTENSIONS = {
  jpg: true,
  jpeg: true,
  png: true,
  webp: true,
  gif: true,
  md: true,
  txt: true,
  csv: true,
  json: true,
  pdf: true,
  xlsx: true,
  xls: true,
  docx: true,
  dwg: true,
  dxf: true,
};

function getExpectedSecret_() {
  var prop =
    PropertiesService.getScriptProperties().getProperty('UPLOAD_SECRET');
  if (prop && prop.trim()) {
    return prop.trim();
  }
  if (
    typeof FALLBACK_UPLOAD_SECRET === 'undefined' ||
    !String(FALLBACK_UPLOAD_SECRET).trim()
  ) {
    throw new Error(
      'FALLBACK_UPLOAD_SECRET tanımlı değil veya tırnak işaretleri eksik.',
    );
  }
  return String(FALLBACK_UPLOAD_SECRET).trim();
}

function getRootFolder_() {
  var rootId = String(
    PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID') ||
      ROOT_FOLDER_ID ||
      '',
  ).trim();
  if (!rootId || rootId === 'BURAYA_ANA_DRIVE_KLASOR_ID_YAZIN') {
    throw new Error(
      'ROOT_FOLDER_ID henüz ayarlanmadı. Lütfen Code.gs içinde kendi Google Drive klasör ID değerinizi girin.',
    );
  }
  return DriveApp.getFolderById(rootId);
}

function resolveCategoryFolder_(categoryKey) {
  var safeKey = CATEGORY_FOLDER_NAMES[categoryKey] ? categoryKey : 'rooms';
  var explicitId = String(CATEGORY_FOLDERS[safeKey] || '').trim();
  if (explicitId) {
    return DriveApp.getFolderById(explicitId);
  }
  var propId = String(
    PropertiesService.getScriptProperties().getProperty(
      'DRIVE_FOLDER_' + safeKey.toUpperCase(),
    ) || '',
  ).trim();
  if (propId) {
    return DriveApp.getFolderById(propId);
  }
  var rootFolder = getRootFolder_();
  return getOrCreateSubfolder_(rootFolder, CATEGORY_FOLDER_NAMES[safeKey]);
}

/**
 * Kurulum yardımcısı: Apps Script editöründen tek tıkla çalıştırın.
 * Ana klasör altında 4 standart alt klasörü oluşturur ve `.env` için hazır URL satırlarını loglar.
 */
function setupFolders() {
  var rootFolder = getRootFolder_();
  var props = PropertiesService.getScriptProperties();
  var keys = Object.keys(CATEGORY_FOLDER_NAMES);
  var envLines = ['VITE_DRIVE_ROOT_URL=' + rootFolder.getUrl()];

  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var folder = resolveCategoryFolder_(key);
    props.setProperty('DRIVE_FOLDER_' + key.toUpperCase(), folder.getId());
    envLines.push('VITE_DRIVE_' + key.toUpperCase() + '_URL=' + folder.getUrl());
  }

  Logger.log(
    'Klasörler hazır! Aşağıdaki satırları .env dosyanıza kopyalayabilirsiniz:\n\n' +
      envLines.join('\n'),
  );
  return envLines;
}

function transliterateTurkish_(input) {
  var map = {
    ç: 'c',
    Ç: 'C',
    ğ: 'g',
    Ğ: 'G',
    ı: 'i',
    İ: 'I',
    ö: 'o',
    Ö: 'O',
    ş: 's',
    Ş: 'S',
    ü: 'u',
    Ü: 'U',
  };
  return String(input || '').replace(/[çÇğĞıİöÖşŞüÜ]/g, function (ch) {
    return map[ch] || ch;
  });
}

function sanitizeSegment_(value, fallback) {
  var raw = transliterateTurkish_(String(value || '').trim());
  if (!raw) return fallback;
  var cleaned = raw
    .replace(/[/\\:*?"<>|#%&()+.,;\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 64).replace(/_+$/g, '') || fallback;
}

function sanitizeFileName_(fileName, fallbackExt) {
  var raw = transliterateTurkish_(String(fileName || '').trim());
  var dotIdx = raw.lastIndexOf('.');
  var base = dotIdx > 0 ? raw.slice(0, dotIdx) : raw;
  var rawExt = dotIdx > 0 ? raw.slice(dotIdx + 1).toLowerCase() : fallbackExt;
  var cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || fallbackExt;
  var cleanBase =
    base
      .replace(/[/\\:*?"<>|#%&()+.,;\s]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Dosya';
  return cleanBase.slice(0, 88) + '.' + cleanExt;
}

function isAllowedUpload_(mimeType, fileName) {
  var ext = '';
  if (fileName) {
    var idx = String(fileName).lastIndexOf('.');
    if (idx !== -1) {
      ext = String(fileName)
        .slice(idx + 1)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    }
  }
  if (ext === 'html' || ext === 'htm' || ext === 'js' || ext === 'svg') {
    return false;
  }
  if (ALLOWED_EXACT_MIMES[mimeType]) return true;
  for (var i = 0; i < ALLOWED_MIME_PREFIXES.length; i++) {
    if (mimeType.indexOf(ALLOWED_MIME_PREFIXES[i]) === 0) return true;
  }
  return Boolean(ext && ALLOWED_EXTENSIONS[ext]);
}

function defaultExtensionForMime_(mimeType) {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'application/pdf') return 'pdf';
  if (
    mimeType ===
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return 'xlsx';
  }
  if (mimeType === 'text/markdown') return 'md';
  if (mimeType === 'text/csv') return 'csv';
  if (mimeType === 'text/plain') return 'txt';
  if (mimeType === 'application/json') return 'json';
  return 'jpg';
}

function getOrCreateSubfolder_(parentFolder, folderName) {
  var existing = parentFolder.getFoldersByName(folderName);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(folderName);
}

function resolveUniqueFileName_(folder, fileName, now, tz) {
  if (!folder.getFilesByName(fileName).hasNext()) {
    return fileName;
  }
  var dotIdx = fileName.lastIndexOf('.');
  var base = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  var ext = dotIdx > 0 ? fileName.slice(dotIdx) : '';
  var timeTag = Utilities.formatDate(now, tz, 'HHmmss');
  var candidate = base + '_' + timeTag + ext;
  if (!folder.getFilesByName(candidate).hasNext()) {
    return candidate;
  }
  for (var seq = 2; seq <= 100; seq++) {
    var seqCandidate = base + '_' + timeTag + '_' + seq + ext;
    if (!folder.getFilesByName(seqCandidate).hasNext()) {
      return seqCandidate;
    }
  }
  return base + '_' + now.getTime() + ext;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function doGet() {
  try {
    var secret = getExpectedSecret_();
    var rootConfigured =
      Boolean(ROOT_FOLDER_ID) &&
      ROOT_FOLDER_ID !== 'BURAYA_ANA_DRIVE_KLASOR_ID_YAZIN';
    return jsonResponse_({
      ok: true,
      version: '2.2',
      supportsDocuments: true,
      noDeleteMode: true,
      service: 'santiye-drive-bridge',
      projectName: PROJECT_NAME,
      rootConfigured: rootConfigured,
      categories: Object.keys(CATEGORY_FOLDER_NAMES),
      secretConfigured: Boolean(secret) && secret !== DEFAULT_PLACEHOLDER_SECRET,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Boş istek gövdesi.' });
    }

    var payload = JSON.parse(e.postData.contents);
    var expectedSecret = getExpectedSecret_();
    if (!expectedSecret || expectedSecret === DEFAULT_PLACEHOLDER_SECRET) {
      return jsonResponse_({
        ok: false,
        error:
          'Güvenlik anahtarı henüz değiştirilmedi (UPLOAD_SECRET veya FALLBACK_UPLOAD_SECRET ayarlayın).',
      });
    }
    if (!payload.secret || payload.secret !== expectedSecret) {
      return jsonResponse_({
        ok: false,
        error: 'Yetkisiz yükleme isteği (geçersiz anahtar).',
      });
    }

    var base64Data = String(payload.base64Data || '').trim();
    if (!base64Data) {
      return jsonResponse_({ ok: false, error: 'Dosya verisi eksik.' });
    }

    // data:...;base64, önekini temizle
    var commaIdx = base64Data.indexOf(',');
    if (commaIdx !== -1 && base64Data.indexOf('data:') === 0) {
      base64Data = base64Data.slice(commaIdx + 1);
    }

    var mimeType = String(payload.mimeType || 'image/jpeg').trim();
    var requestedFileName = String(payload.fileName || '').trim();
    if (!isAllowedUpload_(mimeType, requestedFileName)) {
      return jsonResponse_({
        ok: false,
        error: 'Bu dosya türü Drive köprüsü üzerinden yüklenemez.',
      });
    }

    var categoryKey = CATEGORY_FOLDER_NAMES[payload.category]
      ? payload.category
      : 'rooms';
    var categoryFolder = resolveCategoryFolder_(categoryKey);

    var floorFolderName = '';
    var targetFolder = categoryFolder;

    if (categoryKey === 'rooms') {
      var roomParent = categoryFolder;
      if (payload.floorFolder) {
        floorFolderName = sanitizeSegment_(payload.floorFolder, 'Genel_Kat');
        roomParent = getOrCreateSubfolder_(categoryFolder, floorFolderName);
      }
      var roomFolderName = sanitizeSegment_(payload.entityCode, 'Genel');
      targetFolder = getOrCreateSubfolder_(roomParent, roomFolderName);
    } else if (payload.subfolder) {
      var subName = sanitizeSegment_(payload.subfolder, 'Genel');
      var subParent = getOrCreateSubfolder_(categoryFolder, subName);
      if (payload.nestEntity === true && payload.entityCode) {
        targetFolder = getOrCreateSubfolder_(
          subParent,
          sanitizeSegment_(payload.entityCode, 'Genel'),
        );
      } else {
        targetFolder = subParent;
      }
    } else if (payload.entityCode) {
      targetFolder = getOrCreateSubfolder_(
        categoryFolder,
        sanitizeSegment_(payload.entityCode, 'Genel'),
      );
    }

    var now = new Date();
    var tz = Session.getScriptTimeZone() || 'Europe/Istanbul';
    var stamp = Utilities.formatDate(now, tz, 'yyyy-MM-dd_HHmmss');
    var disciplineTag = sanitizeSegment_(payload.discipline, 'Saha');
    var actorTag = sanitizeSegment_(payload.actor, 'Ekip');
    var defaultExt = defaultExtensionForMime_(mimeType);

    var baseFileName = requestedFileName
      ? sanitizeFileName_(requestedFileName, defaultExt)
      : stamp + '_' + disciplineTag + '_' + actorTag + '.' + defaultExt;

    // Sıfır Silme Modu: aynı isimde mevcut dosya varsa asla silinmez; yeni sürüm saat damgasıyla yanına eklenir.
    var finalFileName = resolveUniqueFileName_(
      targetFolder,
      baseFileName,
      now,
      tz,
    );
    var preservedExisting = finalFileName !== baseFileName;

    var bytes = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(bytes, mimeType, finalFileName);
    var createdFile = targetFolder.createFile(blob);

    var descriptionLines = [
      'Proje: ' + PROJECT_NAME,
      floorFolderName ? 'Kat Klasörü: ' + floorFolderName : '',
      payload.roomName ? 'Mahal Adı: ' + String(payload.roomName) : '',
      payload.entityCode
        ? 'Kayıt / Klasör Kodu: ' + String(payload.entityCode)
        : '',
      'Disiplin / Bölüm: ' + String(payload.discipline || '-'),
      'Yükleyen: ' + String(payload.actor || '-'),
      'Açıklama: ' + String(payload.caption || '-'),
      'Yükleme Zamanı: ' + Utilities.formatDate(now, tz, 'dd.MM.yyyy HH:mm:ss'),
    ].filter(Boolean);
    createdFile.setDescription(descriptionLines.join('\n'));

    return jsonResponse_({
      ok: true,
      fileId: createdFile.getId(),
      fileName: createdFile.getName(),
      webViewLink: createdFile.getUrl(),
      folderUrl: targetFolder.getUrl(),
      folderName: targetFolder.getName(),
      floorFolder: floorFolderName,
      preservedExisting: preservedExisting,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
