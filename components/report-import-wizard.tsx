'use client';

import { useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  REPORT_FIELDS,
  parseReportFile,
  type ReportImport,
  type ReportImportResult,
} from '@/lib/plan-import';

export function ReportImportWizard({
  existing,
  projectName,
  canSave,
  onSave,
  onClose,
}: {
  existing: ReportImport[];
  projectName: string;
  canSave: boolean;
  onSave: (reports: ReportImport[]) => Promise<void>;
  onClose: () => void;
}) {
  const [result, setResult] = useState<ReportImportResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const existingCodes = new Set(existing.map((report) => report.code));
  const duplicates =
    result?.reports.filter((report) => existingCodes.has(report.code)) ?? [];
  const hasErrors = Boolean(
    result?.issues.some((issue) => issue.severity === 'error'),
  );
  const ready =
    canSave &&
    !busy &&
    !hasErrors &&
    duplicates.length === 0 &&
    Boolean(result?.reports.length);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    setFileName(file.name);
    try {
      setResult(await parseReportFile(file));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!ready || !result) return;
    setBusy(true);
    setError('');
    try {
      await onSave(result.reports);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Raporlar kaydedilemedi.',
      );
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + REPORT_FIELDS.join(';') + '\r\n'], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Saha_Raporu_Sablonu.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section
      aria-label="Saha raporu içe aktarım sihirbazı"
      className="space-y-4 rounded-xl border border-[#cadfd4] bg-white p-5"
    >
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="font-bold text-[#263d38]">
          Saha raporu içe aktarımı · {projectName}
        </h2>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Kapat
        </Button>
      </div>
      <p className="text-sm text-[#49665c]">
        1. Dosyayı seç → 2. Önizlemeyi kontrol et → 3. Raporları kaydet
      </p>
      <p className="text-xs leading-5 text-[#71827b]">
        Yalnızca yeni rapor eklenir. İş planı, ilerleme yüzdeleri ve eski
        raporlar değiştirilmez. XLSX dosyasında RAPORLAR sayfası veya CSV
        şablonu kullanın. Zorunlu alanlar: RaporKodu, DonemBaslangic,
        DonemBitis. Tarih biçimi: GG.AA.YYYY veya YYYY-AA-GG. En fazla 5 MB /
        500 rapor. Parasal alan bulunmaz.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={downloadTemplate}>
          Excel’de doldurulabilir CSV şablonunu indir
        </Button>
        <label className="text-sm">
          Rapor dosyası
          <input
            className="ml-2 max-w-full"
            type="file"
            accept=".xlsx,.csv"
            disabled={busy}
            onChange={readFile}
          />
        </label>
      </div>
      {!canSave && (
        <output className="block text-sm text-[#a4543d]">
          Kaydetmek için canlı proje bağlantısı ve düzenleyici girişi gerekir.
          Dosyayı önizleyebilirsiniz.
        </output>
      )}
      {busy && <output className="block">İşleniyor…</output>}
      {result && (
        <>
          <p className="text-sm font-semibold">
            {fileName} · {result.reports.length} rapor
          </p>
          {result.issues.length > 0 && (
            <ul
              className="max-h-48 list-disc overflow-auto pl-5 text-xs"
              aria-label="Dosya kontrolleri"
            >
              {result.issues.map((issue, index) => (
                <li key={index}>
                  {issue.severity === 'error' ? 'Hata' : 'Uyarı'} ·{' '}
                  {issue.row ? `Satır ${issue.row} · ` : ''}
                  {issue.field ? `${issue.field}: ` : ''}
                  {issue.message}
                </li>
              ))}
            </ul>
          )}
          {duplicates.length > 0 && (
            <p role="alert" className="text-sm text-red-700">
              Zaten kayıtlı kodlar:{' '}
              {duplicates.map((report) => report.code).join(', ')}. Üzerine
              yazılmaz; dosyadan çıkarın veya yeni rapora farklı kod verin.
            </p>
          )}
          <div className="max-h-96 space-y-3 overflow-auto">
            {result.reports.map((report, index) => (
              <article key={index} className="rounded-lg border p-3 text-xs">
                <h3 className="font-bold">
                  {report.code} · {report.periodStart} – {report.periodEnd}
                </h3>
                <p>
                  {report.recordType} · Rapor tarihi:{' '}
                  {report.reportDate || 'Belirtilmedi'}
                </p>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    ['Genel', report.generalNote],
                    ['İlerleme', report.progressNote],
                    ['Ekip', report.teamNote],
                    ['İSG / kalite', report.safetyQualityNote],
                    ['Kaynak', report.sourceDocument],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="font-semibold">{label}</dt>
                      <dd className="whitespace-pre-wrap break-words">
                        {value || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <Button disabled={!ready} onClick={() => void save()}>
        {result?.reports.length ?? 0} yeni raporu kaydet
      </Button>
    </section>
  );
}
