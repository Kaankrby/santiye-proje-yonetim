'use client';

import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent as ReactDragEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDashed,
  FileJson,
  FileText,
  Layers,
  Lock,
  RotateCcw,
  ShieldCheck,
  Table2,
  Upload,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DEFAULT_BIM_IMPORT_OPTIONS,
  bimSvgToSafeDataUrl,
  parseBimPackageV1,
  planBimPackageMerge,
  type BimApplyReport,
  type BimImportOptions,
  type BimMergePlan,
  type BimModuleApplyResult,
  type BimModulePermissions,
  type BimPackageParseResult,
  type BimWorkspaceSnapshot,
} from '@/lib/bim-package-import';
import { formatAuditDate } from '@/lib/format';
import { cn } from '@/lib/utils';

type WizardStep = 1 | 2 | 3;

function formatArea(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} m²`;
}

function ResultBadge({ result }: { result: BimModuleApplyResult }) {
  if (result.status === 'applied') {
    return (
      <Badge
        variant="outline"
        className="border-[#a9d6c9] bg-[#e7f5ef] text-[10px] font-bold text-[#174d3d]"
      >
        Uygulandı
      </Badge>
    );
  }
  if (result.status === 'locked') {
    return (
      <Badge
        variant="outline"
        className="border-[#efd19d] bg-[#fff5df] text-[10px] font-bold text-[#8a5d17]"
      >
        Yetki Kilitli
      </Badge>
    );
  }
  if (result.status === 'error') {
    return (
      <Badge
        variant="outline"
        className="border-[#efc4b8] bg-[#fff1ed] text-[10px] font-bold text-[#9e3322]"
      >
        Hata
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-[#d6e1dc] bg-[#f4f7f6] text-[10px] font-bold text-[#5d736c]"
    >
      Atlandı
    </Badge>
  );
}

export function BimPackageImportWizard({
  activeProjectCode,
  activeProjectName,
  currentState,
  permissions,
  isLive,
  onApplyPlan,
  onNavigate,
  onClose,
}: {
  activeProjectCode: string;
  activeProjectName: string;
  currentState: BimWorkspaceSnapshot;
  permissions: BimModulePermissions;
  isLive: boolean;
  onApplyPlan: (plan: BimMergePlan) => Promise<BimApplyReport>;
  onNavigate?: (view: 'drawings' | 'rooms') => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<WizardStep>(1);
  const [fileName, setFileName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [reading, setReading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [parseResult, setParseResult] = useState<BimPackageParseResult | null>(
    null,
  );
  const [options, setOptions] = useState<BimImportOptions>(() => ({
    ...DEFAULT_BIM_IMPORT_OPTIONS,
    importProfile: permissions.canWriteProfile,
    importRooms: permissions.canWriteRooms,
    importDrawings: permissions.canWriteDrawings,
    importFloorPlanSvgs: permissions.canWriteDrawings,
    importDocuments: permissions.canWriteDocuments,
  }));
  const [previewTab, setPreviewTab] = useState<
    'overview' | 'rooms' | 'drawings' | 'floorplans' | 'quantities'
  >('overview');
  const [applyError, setApplyError] = useState('');
  const [applyReport, setApplyReport] = useState<BimApplyReport | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mergePlan = useMemo(() => {
    if (!parseResult?.pkg) return null;
    try {
      return planBimPackageMerge(currentState, parseResult, options);
    } catch {
      return null;
    }
  }, [currentState, parseResult, options]);

  const floorPlanThumbnails = useMemo(() => {
    if (!parseResult?.sanitizedFloorPlans.length) return [];
    return parseResult.sanitizedFloorPlans.map((fp) => ({
      ...fp,
      dataUrl: bimSvgToSafeDataUrl(fp.svgContent),
    }));
  }, [parseResult]);

  const projectCodeMismatch = Boolean(
    parseResult?.pkg &&
      activeProjectCode.trim() &&
      parseResult.pkg.projectCode.trim().toUpperCase() !==
        activeProjectCode.trim().toUpperCase(),
  );

  const canApplyAny = Boolean(
    mergePlan &&
      ((options.importProfile &&
        permissions.canWriteProfile &&
        mergePlan.profile.hasChanges) ||
        (options.importRooms &&
          permissions.canWriteRooms &&
          mergePlan.rooms.upsertRooms.length > 0) ||
        ((options.importDrawings || options.importFloorPlanSvgs) &&
          permissions.canWriteDrawings &&
          (mergePlan.drawings.toInsert.length > 0 ||
            mergePlan.drawings.toUpdate.length > 0 ||
            mergePlan.floorPlans.addedKeys.length > 0 ||
            mergePlan.floorPlans.updatedKeys.length > 0)) ||
        (options.importDocuments &&
          permissions.canWriteDocuments &&
          mergePlan.documents.toUpsert.length > 0)),
  );

  async function processFile(file: File) {
    setReading(true);
    setApplyError('');
    setApplyReport(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseBimPackageV1(text);
      setParseResult(parsed);
      setPreviewTab('overview');
    } catch (cause) {
      setParseResult({
        pkg: null,
        parsedProfile: null,
        parsedRooms: [],
        rawRoomSpecsByCode: {},
        sanitizedFloorPlans: [],
        parsedDocuments: [],
        errors: [
          cause instanceof Error
            ? `Dosya okunamadı: ${cause.message}`
            : 'Dosya okunamadı.',
        ],
        warnings: [],
      });
    } finally {
      setReading(false);
    }
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void processFile(file);
  }

  function handleDrop(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void processFile(file);
  }

  function handleResetWizard() {
    setStep(1);
    setFileName('');
    setParseResult(null);
    setApplyError('');
    setApplyReport(null);
  }

  async function handleExecuteApply() {
    if (!mergePlan || !canApplyAny || applying) return;
    setApplying(true);
    setApplyError('');
    try {
      const report = await onApplyPlan(mergePlan);
      setApplyReport(report);
      setStep(3);
    } catch (cause) {
      setApplyError(
        cause instanceof Error
          ? cause.message
          : 'BIM paketi uygulanırken beklenmeyen bir hata oluştu.',
      );
    } finally {
      setApplying(false);
    }
  }

  const pkg = parseResult?.pkg ?? null;

  return (
    <section
      aria-label="BIM Paketi İçe Aktar Sihirbazı"
      className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-[#cfe0d8] bg-[#fafcfb] shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2ece7] bg-white px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#b9dbc9] bg-[#ecf8f2] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#1f5c4a]">
              <FileJson className="h-3 w-3" />
              .bim.json v1
            </span>
            <Badge
              variant="outline"
              className={cn(
                'text-[10px] font-bold',
                isLive
                  ? 'border-[#b9dbc9] bg-[#ecf8f2] text-[#1f5c4a]'
                  : 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
              )}
            >
              {isLive ? 'Canlı Supabase' : 'Yerel Çalışma Alanı'}
            </Badge>
          </div>
          <h2 className="mt-1.5 text-base font-bold tracking-[-0.02em] text-[#18352e] sm:text-lg">
            BIM Paketi İçe Aktar (Diff &amp; Merge) · {activeProjectName}
          </h2>
          <p className="mt-0.5 text-xs text-[#5d736c]">
            Mevcut saha verileri (kontrol listeleri, onaylar, eksikler, yüklü
            PDF/WebP paftalar ve saha iğneleri) asla ezilmez.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={applying}
          onClick={onClose}
          className="h-8 gap-1 border-[#d6e1dc] bg-white text-xs text-[#355249]"
        >
          <X className="h-3.5 w-3.5" />
          Kapat
        </Button>
      </div>

      {/* Step Indicator */}
      <div className="border-b border-[#e5ede9] bg-[#f4f8f6] px-4 py-2.5 sm:px-6">
        <ol className="flex flex-wrap items-center gap-2 text-xs font-bold sm:gap-3">
          {[
            { num: 1 as const, label: '1. Paket Yükle' },
            { num: 2 as const, label: '2. Diff Önizleme & Seçim' },
            { num: 3 as const, label: '3. Uygula & Özet' },
          ].map((item) => {
            const isCurrent = step === item.num;
            const isCompleted = step > item.num;
            return (
              <li
                key={item.num}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors',
                  isCurrent
                    ? 'border-[#236b58] bg-[#236b58] text-white'
                    : isCompleted
                      ? 'border-[#a9d6c9] bg-[#e7f5ef] text-[#174d3d]'
                      : 'border-[#dce7e2] bg-white text-[#6a7f78]',
                )}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : null}
                <span>{item.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        {/* STEP 1: Upload & Summary */}
        {step === 1 ? (
          <div className="space-y-4">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors',
                dragOver
                  ? 'border-[#236b58] bg-[#e9f5ef]'
                  : 'border-[#bfd5ca] bg-white hover:border-[#236b58]/70 hover:bg-[#f6fbf8]',
              )}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf4ef] text-[#236b58]">
                {reading ? (
                  <CircleDashed className="h-6 w-6 animate-spin" />
                ) : (
                  <Upload className="h-6 w-6" />
                )}
              </div>
              <p className="mt-3 text-sm font-bold text-[#18352e]">
                {reading
                  ? 'BIM paketi ayrıştırılıyor…'
                  : 'Revit .bim.json dosyasını buraya sürükleyip bırakın'}
              </p>
              <p className="mt-1 max-w-md text-xs text-[#5d736c]">
                Tek dosya UTF-8 JSON (<code>parametrically-bim-package</code> ·{' '}
                <code>tsf-bim-sync-v1</code>). Tarayıcıda doğrudan okunur, ek
                ZIP kütüphanesi gerekmez.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={reading}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                >
                  <FileJson className="h-4 w-4" />
                  Dosya Seç (.bim.json)
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".bim.json,.json,application/json"
                  aria-label="BIM paketi dosyası seç"
                  className="sr-only"
                  onChange={handleFileInputChange}
                />
              </div>
              {fileName ? (
                <p className="mt-2.5 font-mono text-[11px] font-semibold text-[#3f5951]">
                  Seçili dosya: {fileName}
                </p>
              ) : null}
            </div>

            {parseResult && parseResult.errors.length > 0 ? (
              <div
                role="alert"
                className="space-y-1.5 rounded-xl border border-[#f0cfc6] bg-[#fff1ec] p-4"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#9e3322]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Paket doğrulaması başarısız ({parseResult.errors.length} hata)
                </div>
                <ul className="list-disc space-y-1 pl-5 text-xs text-[#7e5147]">
                  {parseResult.errors.map((err, index) => (
                    <li key={index}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {parseResult && parseResult.warnings.length > 0 ? (
              <div className="space-y-1 rounded-xl border border-[#edd29f] bg-[#fff8e9] p-3 text-xs text-[#8a5d17]">
                <p className="font-bold">
                  Uyarılar ({parseResult.warnings.length})
                </p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {parseResult.warnings.slice(0, 6).map((warn, index) => (
                    <li key={index}>{warn}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {pkg ? (
              <div className="space-y-4">
                {projectCodeMismatch ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#edd29f] bg-[#fff7e4] p-3 text-xs text-[#8a5d17]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Paket proje kodu (<strong>{pkg.projectCode}</strong>),
                      aktif proje kodu (<strong>{activeProjectCode}</strong>)
                      ile farklı. Devam etmeden önce doğru şantiye modelini
                      seçtiğinizden emin olun.
                    </span>
                  </div>
                ) : null}

                {/* Package Meta Card */}
                <div className="rounded-2xl border border-[#cfe0d8] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#3c8064]">
                        Doğrulama Başarılı · Paket Özeti
                      </p>
                      <h3 className="mt-0.5 text-sm font-bold text-[#18352e]">
                        {pkg.projectCode} · {pkg.source.documentTitle}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5d736c]">
                        Revit {pkg.source.revitVersion} ({pkg.source.revitBuild}
                        ) · {pkg.source.exporter} v{pkg.source.exporterVersion}{' '}
                        · {formatAuditDate(pkg.exportedAt)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-[#c9ddd4] bg-[#f4f8f6] font-mono text-[10px] font-bold text-[#2b5b4b]"
                    >
                      SHA-256: {pkg.snapshotSha256.slice(0, 12) || '—'}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      ['Mahal', String(pkg.summary.roomCount)],
                      ['Toplam Alan', formatArea(pkg.summary.totalRoomAreaSqm)],
                      ['Pafta', String(pkg.summary.drawingCount)],
                      ['Hotspot', String(pkg.summary.hotspotCount)],
                      ['Kat Planı SVG', String(pkg.summary.floorPlanSvgCount)],
                      ['Belge', String(pkg.summary.documentCount)],
                      ['Çizelge', String(pkg.summary.scheduleCount)],
                      ['Revit Link', String(pkg.summary.linkCount)],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-xl border border-[#e3ece8] bg-[#f8fbf9] px-3 py-2"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#6a7f78]">
                          {label}
                        </p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#18352e] tabular-nums">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Model Health Badge Block */}
                {pkg.modelContext?.modelHealth ? (
                  <div className="rounded-2xl border border-[#dce7e2] bg-white p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#18352e]">
                      <ShieldCheck className="h-4 w-4 text-[#236b58]" />
                      Revit Model Sağlık Göstergeleri
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {[
                        [
                          'Uyarı',
                          pkg.modelContext.modelHealth.warningCount,
                          pkg.modelContext.modelHealth.warningCount > 50,
                        ],
                        [
                          'In-Place Family',
                          pkg.modelContext.modelHealth.inPlaceFamilyCount,
                          pkg.modelContext.modelHealth.inPlaceFamilyCount > 5,
                        ],
                        [
                          'CAD Import',
                          pkg.modelContext.modelHealth.importCadCount,
                          pkg.modelContext.modelHealth.importCadCount > 0,
                        ],
                        [
                          'Yerleşmemiş Mahal',
                          pkg.modelContext.modelHealth.unplacedRoomCount,
                          pkg.modelContext.modelHealth.unplacedRoomCount > 0,
                        ],
                        [
                          'Şablonsuz Görünüm',
                          pkg.modelContext.modelHealth.untemplatedViewCount,
                          pkg.modelContext.modelHealth.untemplatedViewCount > 0,
                        ],
                      ].map(([label, count, warn]) => (
                        <span
                          key={String(label)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
                            warn
                              ? 'border-[#efd19d] bg-[#fff7e4] text-[#8d5c16]'
                              : 'border-[#c9ddd4] bg-[#eef8f3] text-[#1f5c4a]',
                          )}
                        >
                          <span>{label}:</span>
                          <span className="tabular-nums">{count}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Revit Diff Summary Card */}
                {pkg.diff ? (
                  <div className="rounded-2xl border border-[#dce7e2] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#18352e]">
                        Revit Önceki Paket Fark Özeti (Diff)
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] font-bold',
                          pkg.diff.hasChanges
                            ? 'border-[#b9dbc9] bg-[#ecf8f2] text-[#1f5c4a]'
                            : 'border-[#d6e1dc] bg-[#f4f7f6] text-[#5d736c]',
                        )}
                      >
                        {pkg.diff.hasChanges
                          ? 'Değişiklik tespit edildi'
                          : 'Değişiklik yok'}
                      </Badge>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-semibold text-[#355249]">
                      <span>
                        Mahal: +{pkg.diff.addedRooms} / ~
                        {pkg.diff.modifiedRooms} / -{pkg.diff.removedRooms}
                      </span>
                      <span>·</span>
                      <span>
                        Pafta: +{pkg.diff.addedSheets} / ~
                        {pkg.diff.modifiedSheets} / -{pkg.diff.removedSheets}
                      </span>
                      <span>·</span>
                      <span>Kot Δ: {pkg.diff.levelDelta}</span>
                      <span>·</span>
                      <span>Link Δ: {pkg.diff.linkDelta}</span>
                      <span>·</span>
                      <span>Çizelge Δ: {pkg.diff.scheduleDelta}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 2: Diff Preview & Selection */}
        {step === 2 && pkg && mergePlan ? (
          <div className="space-y-4">
            {/* Module Selection Cards */}
            <div className="rounded-2xl border border-[#dce7e2] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#18352e]">
                  Aktarılacak Veri Blokları
                </h3>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#c9ddd4] bg-[#f1f8f5] px-3 py-1.5 text-xs font-bold text-[#1f5c4a]">
                  <input
                    type="checkbox"
                    checked={!options.overwriteNonEmptySpecs}
                    onChange={(event) =>
                      setOptions((prev) => ({
                        ...prev,
                        overwriteNonEmptySpecs: !event.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Dolu teknik özellikleri ezme (Önerilen)
                </label>
              </div>
              <p className="mt-1.5 text-[11px] text-[#5d736c]">
                Bu ayar kapalı olsa bile mevcut mahallerdeki kontrol listeleri,
                disiplin onayları, eksikler (punch list) ve sürüm numaraları
                hiçbir koşulda değiştirilmez.
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    key: 'importProfile' as const,
                    label: 'Proje Künyesi',
                    detail: `${mergePlan.profile.changes.length} alan değişecek`,
                    allowed: permissions.canWriteProfile,
                    lockLabel: 'Künye yetkisi yok',
                  },
                  {
                    key: 'importRooms' as const,
                    label: 'Mahaller (QA/QC)',
                    detail: `+${mergePlan.rooms.toInsert.length} yeni · ${mergePlan.rooms.toUpdate.length} güncel · ${mergePlan.rooms.missingInRevit.length} korundu`,
                    allowed: permissions.canWriteRooms,
                    lockLabel: 'Mahal yetkisi yok',
                  },
                  {
                    key: 'importDrawings' as const,
                    label: 'Paftalar & Hotspot’lar',
                    detail: `+${mergePlan.drawings.toInsert.length} yeni · ${mergePlan.drawings.toUpdate.length} güncel · ${mergePlan.drawings.pdfPendingCount} PDF bekliyor`,
                    allowed: permissions.canWriteDrawings,
                    lockLabel: 'Pafta yetkisi yok',
                  },
                  {
                    key: 'importFloorPlanSvgs' as const,
                    label: 'Vektör Kat Planı SVG’leri',
                    detail: `+${mergePlan.floorPlans.addedKeys.length} yeni · ${mergePlan.floorPlans.updatedKeys.length} güncel (kat bazlı tekil)`,
                    allowed: permissions.canWriteDrawings,
                    lockLabel: 'Pafta yetkisi yok',
                  },
                  {
                    key: 'importDocuments' as const,
                    label: 'Belge Kütüğü',
                    detail: `+${mergePlan.documents.toInsert.length} yeni · ${mergePlan.documents.toUpdate.length} güncel`,
                    allowed: permissions.canWriteDocuments,
                    lockLabel: 'Belge yetkisi yok',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    htmlFor={`bim-opt-${item.key}`}
                    aria-label={item.label}
                    className={cn(
                      'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors',
                      !item.allowed
                        ? 'cursor-not-allowed border-[#e6ebe8] bg-[#f4f7f6] opacity-75'
                        : options[item.key]
                          ? 'border-[#236b58] bg-[#eff8f3]'
                          : 'border-[#dce7e2] bg-white hover:bg-[#f8fbf9]',
                    )}
                  >
                    <input
                      id={`bim-opt-${item.key}`}
                      type="checkbox"
                      disabled={!item.allowed}
                      checked={item.allowed && options[item.key]}
                      onChange={(event) =>
                        setOptions((prev) => ({
                          ...prev,
                          [item.key]: event.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 accent-[#236b58]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#18352e]">
                          {item.label}
                        </span>
                        {!item.allowed ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#fff4df] px-1.5 py-0.5 text-[9px] font-bold text-[#8a5d17]">
                            <Lock className="h-2.5 w-2.5" />
                            {item.lockLabel}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5d736c]">
                        {item.detail}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Detail Preview Tabs */}
            <div className="rounded-2xl border border-[#dce7e2] bg-white p-4">
              <div className="flex flex-wrap gap-1.5 border-b border-[#ebf1ee] pb-3">
                {[
                  { id: 'overview' as const, label: 'Künye & Belgeler', icon: FileText },
                  {
                    id: 'rooms' as const,
                    label: `Mahaller (${mergePlan.rooms.toInsert.length + mergePlan.rooms.toUpdate.length + mergePlan.rooms.missingInRevit.length})`,
                    icon: Building2,
                  },
                  {
                    id: 'drawings' as const,
                    label: `Paftalar (${mergePlan.drawings.toInsert.length + mergePlan.drawings.toUpdate.length + mergePlan.drawings.missingInRevit.length})`,
                    icon: Layers,
                  },
                  {
                    id: 'floorplans' as const,
                    label: `SVG Önizleme (${floorPlanThumbnails.length})`,
                    icon: FileJson,
                  },
                  {
                    id: 'quantities' as const,
                    label: `Metraj & Çizelge (${mergePlan.meta.schedules.length})`,
                    icon: Table2,
                  },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewTab(id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors',
                      previewTab === id
                        ? 'border-[#236b58] bg-[#236b58] text-white'
                        : 'border-[#dce7e2] bg-[#f8fbf9] text-[#355249] hover:bg-[#eef6f2]',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-3 max-h-80 overflow-y-auto pr-1">
                {previewTab === 'overview' ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-[#18352e]">
                        Proje Künyesi Değişiklikleri
                      </p>
                      {mergePlan.profile.changes.length === 0 ? (
                        <p className="mt-1 text-xs text-[#6a7f78]">
                          Künyede güncellenecek alan yok (mevcut taşeronlar,
                          kapak görseli ve başlık metinleri korunuyor).
                        </p>
                      ) : (
                        <div className="mt-2 space-y-1.5">
                          {mergePlan.profile.changes.map((chg) => (
                            <div
                              key={chg.field}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3ece8] bg-[#f9fcfa] px-3 py-2 text-xs"
                            >
                              <span className="font-bold text-[#18352e]">
                                {chg.label}
                              </span>
                              <span className="text-[#5d736c]">
                                <span className="line-through opacity-70">
                                  {chg.previousValue || 'boş'}
                                </span>{' '}
                                →{' '}
                                <strong className="text-[#1f5c4a]">
                                  {chg.nextValue}
                                </strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#18352e]">
                        Belge Kütüğü Özeti
                      </p>
                      <p className="mt-1 text-xs text-[#5d736c]">
                        Yeni: <strong>{mergePlan.documents.toInsert.length}</strong>{' '}
                        · Güncellenecek:{' '}
                        <strong>{mergePlan.documents.toUpdate.length}</strong> ·
                        Değişmeyen:{' '}
                        <strong>{mergePlan.documents.unchanged.length}</strong> ·
                        Revit’te eksik (korundu):{' '}
                        <strong>
                          {mergePlan.documents.missingInRevit.length}
                        </strong>
                      </p>
                      {mergePlan.documents.toUpsert.length > 0 ? (
                        <div className="mt-2 space-y-1">
                          {mergePlan.documents.toUpsert.slice(0, 12).map((doc) => (
                            <div
                              key={doc.code}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#e3ece8] px-3 py-1.5 text-xs"
                            >
                              <span className="min-w-0 truncate">
                                <strong className="font-mono text-[#18352e]">
                                  {doc.code}
                                </strong>{' '}
                                · {doc.name}
                              </span>
                              <Badge
                                variant="outline"
                                className="shrink-0 text-[10px]"
                              >
                                {doc.revision}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {previewTab === 'rooms' ? (
                  <div className="space-y-3 text-xs">
                    {[
                      {
                        title: 'Eklenecek Yeni Mahaller',
                        items: mergePlan.rooms.diffs.insert,
                        badgeClass: 'border-[#a9d6c9] bg-[#e7f5ef] text-[#174d3d]',
                        badge: 'Yeni',
                      },
                      {
                        title: 'Güncellenecek Mahaller (Saha verisi korunur)',
                        items: mergePlan.rooms.diffs.update,
                        badgeClass: 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]',
                        badge: 'Güncelle',
                      },
                      {
                        title: 'Revit’te Eksik — Silinmeden Korundu',
                        items: mergePlan.rooms.diffs.missing,
                        badgeClass: 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
                        badge: 'Korundu',
                      },
                    ].map((group) => (
                      <div key={group.title}>
                        <p className="font-bold text-[#18352e]">
                          {group.title} ({group.items.length})
                        </p>
                        {group.items.length === 0 ? (
                          <p className="mt-0.5 text-[11px] text-[#7a8f88]">
                            Kayıt yok.
                          </p>
                        ) : (
                          <div className="mt-1.5 space-y-1">
                            {group.items.slice(0, 30).map((item) => (
                              <div
                                key={item.code}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3ece8] bg-[#f9fcfa] px-3 py-1.5"
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-[#18352e]">
                                    {item.code}
                                  </span>{' '}
                                  <span className="text-[#355249]">
                                    {item.name}
                                  </span>
                                  <p className="text-[10px] text-[#6a7f78]">
                                    {item.floor} · {formatArea(item.areaSqm)} ·{' '}
                                    {item.changedFields.join(', ')}
                                  </p>
                                </div>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'shrink-0 text-[10px] font-bold',
                                    group.badgeClass,
                                  )}
                                >
                                  {group.badge}
                                </Badge>
                              </div>
                            ))}
                            {group.items.length > 30 ? (
                              <p className="text-[10px] font-semibold text-[#6a7f78]">
                                +{group.items.length - 30} mahal daha
                              </p>
                            ) : null}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {previewTab === 'drawings' ? (
                  <div className="space-y-3 text-xs">
                    {[
                      {
                        title: 'Eklenecek Paftalar',
                        items: mergePlan.drawings.diffs.insert,
                        badgeClass: 'border-[#a9d6c9] bg-[#e7f5ef] text-[#174d3d]',
                      },
                      {
                        title: 'Güncellenecek Paftalar (Yüklü PDF & iğneler korunur)',
                        items: mergePlan.drawings.diffs.update,
                        badgeClass: 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]',
                      },
                      {
                        title: 'Revit’te Eksik — Korundu',
                        items: mergePlan.drawings.diffs.missing,
                        badgeClass: 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
                      },
                    ].map((group) => (
                      <div key={group.title}>
                        <p className="font-bold text-[#18352e]">
                          {group.title} ({group.items.length})
                        </p>
                        {group.items.length === 0 ? (
                          <p className="mt-0.5 text-[11px] text-[#7a8f88]">
                            Kayıt yok.
                          </p>
                        ) : (
                          <div className="mt-1.5 space-y-1">
                            {group.items.slice(0, 30).map((sheet) => (
                              <div
                                key={sheet.code}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3ece8] bg-[#f9fcfa] px-3 py-1.5"
                              >
                                <div className="min-w-0">
                                  <span className="font-mono font-bold text-[#18352e]">
                                    {sheet.code}
                                  </span>{' '}
                                  <span className="text-[#355249]">
                                    {sheet.title}
                                  </span>
                                  <p className="text-[10px] text-[#6a7f78]">
                                    {sheet.floor} · {sheet.revision} ·{' '}
                                    {sheet.hotspotCount} hotspot ·{' '}
                                    {sheet.changedFields.join(', ')}
                                  </p>
                                </div>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'shrink-0 text-[10px] font-bold',
                                    sheet.pdfPending
                                      ? 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]'
                                      : group.badgeClass,
                                  )}
                                >
                                  {sheet.pdfPending
                                    ? 'PDF Bekliyor'
                                    : 'PDF Korundu'}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {previewTab === 'floorplans' ? (
                  floorPlanThumbnails.length === 0 ? (
                    <p className="text-xs text-[#6a7f78]">
                      Bu pakette güvenli vektör kat planı SVG’si bulunmuyor.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {floorPlanThumbnails.map((fp) => (
                        <div
                          key={fp.id || fp.floorKey}
                          className="overflow-hidden rounded-xl border border-[#dce7e2] bg-[#f9fcfa]"
                        >
                          <div className="flex aspect-[16/9] items-center justify-center bg-white p-2">
                            {fp.dataUrl ? (
                              <>
                                {/* oxlint-disable-next-line next/no-img-element */}
                                <img
                                  src={fp.dataUrl}
                                  alt={`${fp.floorLabel} vektör kat planı önizlemesi`}
                                  className="h-full w-full object-contain"
                                />
                              </>
                            ) : (
                              <span className="text-[11px] text-[#889b94]">
                                SVG önizlemesi üretilemedi
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 border-t border-[#e5ede9] px-3 py-2 text-[11px]">
                            <span className="font-bold text-[#18352e]">
                              {fp.floorLabel}
                            </span>
                            <span className="text-[#5d736c]">
                              {fp.roomOverlays.length} poligon ·{' '}
                              {fp.roomHotspots.length} hotspot
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : null}

                {previewTab === 'quantities' ? (
                  <div className="space-y-4 text-xs">
                    <div>
                      <p className="font-bold text-[#18352e]">
                        Kat Bazlı Metraj Özeti (Salt Okunur)
                      </p>
                      <div className="mt-1.5 space-y-1">
                        {(mergePlan.meta.quantities?.byFloor ?? []).map(
                          (row) => (
                            <div
                              key={row.floorKey}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3ece8] bg-[#f9fcfa] px-3 py-1.5"
                            >
                              <span className="font-bold text-[#18352e]">
                                {row.floorKey}
                              </span>
                              <span className="text-[#5d736c] tabular-nums">
                                {row.roomCount} mahal ·{' '}
                                {formatArea(row.totalAreaSqm)} ·{' '}
                                {row.totalVolumeCum.toLocaleString('tr-TR', {
                                  maximumFractionDigits: 2,
                                })}{' '}
                                m³
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="font-bold text-[#18352e]">
                        Revit Çizelgeleri ({mergePlan.meta.schedules.length})
                      </p>
                      {mergePlan.meta.schedules.length === 0 ? (
                        <p className="mt-1 text-[11px] text-[#7a8f88]">
                          Çizelge yok.
                        </p>
                      ) : (
                        <div className="mt-1.5 space-y-2">
                          {mergePlan.meta.schedules.slice(0, 6).map((sch) => (
                            <div
                              key={sch.uniqueId || sch.elementIdStr}
                              className="rounded-lg border border-[#e3ece8] bg-[#f9fcfa] p-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#18352e]">
                                  {sch.name}
                                </span>
                                <Badge variant="outline" className="text-[10px]">
                                  {sch.categoryName} · {sch.rows.length} satır
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {applyError ? (
              <div
                role="alert"
                className="rounded-xl border border-[#f0cfc6] bg-[#fff1ec] p-3 text-xs font-semibold text-[#9e3322]"
              >
                {applyError}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 3: Apply Report */}
        {step === 3 && applyReport ? (
          <div className="space-y-4">
            <div
              className={cn(
                'rounded-2xl border p-4',
                applyReport.hasErrors
                  ? 'border-[#edd29f] bg-[#fff8e9]'
                  : 'border-[#a9d6c9] bg-[#eef8f3]',
              )}
            >
              <div className="flex items-start gap-2.5">
                {applyReport.hasErrors ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9a681e]" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1f5c4a]" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-[#18352e]">
                    {applyReport.hasErrors
                      ? 'Aktarım kısmen tamamlandı'
                      : 'BIM paketi kayıpsız olarak uygulandı'}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#48655c]">
                    {isLive
                      ? 'Yetkili modüller Supabase bulut veritabanına kaydedildi.'
                      : 'Değişiklikler yerel çalışma alanına uygulandı.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { label: 'Proje Künyesi', result: applyReport.profile },
                { label: 'Mahaller (QA/QC)', result: applyReport.rooms },
                {
                  label: 'Paftalar & Vektör Kat Planları',
                  result: applyReport.drawings,
                },
                { label: 'Belge Kütüğü', result: applyReport.documents },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-xl border border-[#dce7e2] bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#18352e]">
                      {row.label}
                    </span>
                    <ResultBadge result={row.result} />
                  </div>
                  <p className="mt-1.5 text-xs text-[#5d736c]">
                    {row.result.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2ece7] bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {step === 2 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={applying}
              onClick={() => setStep(1)}
              className="h-9 gap-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Geri
            </Button>
          ) : null}
          {step === 3 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetWizard}
              className="h-9 gap-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Yeni Paket Yükle
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {step === 1 ? (
            <Button
              type="button"
              size="sm"
              disabled={!pkg || !mergePlan}
              onClick={() => setStep(2)}
              className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
            >
              Diff Önizlemeye Geç
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : null}

          {step === 2 ? (
            <Button
              type="button"
              size="sm"
              disabled={!canApplyAny || applying}
              onClick={() => void handleExecuteApply()}
              className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
            >
              {applying ? (
                <>
                  <CircleDashed className="h-3.5 w-3.5 animate-spin" />
                  Uygulanıyor…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Seçili Blokları Güvenle Uygula
                </>
              )}
            </Button>
          ) : null}

          {step === 3 ? (
            <>
              {onNavigate ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onNavigate('rooms');
                      onClose();
                    }}
                    className="h-9 gap-1.5 text-xs"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Mahallere Git
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onNavigate('drawings');
                      onClose();
                    }}
                    className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Paftalara Git
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={onClose}
                  className="h-9 bg-[#236b58] text-xs font-bold text-white"
                >
                  Tamam
                </Button>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
