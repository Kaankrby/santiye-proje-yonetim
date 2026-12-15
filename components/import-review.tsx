'use client';

import { AlertTriangle, CheckCircle2, CircleDashed } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusPill } from '@/components/workspace-primitives';
import type { PlanImportResult } from '@/lib/plan-import';
import { cn } from '@/lib/utils';

export function ImportReview({
  result,
  isReading,
  onApplyImport,
}: {
  result: PlanImportResult | null;
  isReading: boolean;
  onApplyImport: () => void;
}) {
  if (isReading) {
    return (
      <Card className="border-0 bg-[#fff8e9] shadow-none" aria-live="polite">
        <CardContent className="flex items-center gap-3 p-4">
          <CircleDashed className="h-4 w-4 animate-spin text-[#b17b2d]" />
          <div>
            <p className="text-xs font-bold text-[#7f5f29]">Excel okunuyor</p>
            <p className="mt-0.5 text-[11px] text-[#997b4b]">
              Sekmeler, kolonlar ve kontrollü alanlar taranıyor.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }
  if (!result) return null;
  const errors = result.issues.filter((item) => item.severity === 'error');
  const warnings = result.issues.filter((item) => item.severity === 'warning');
  const valid = Boolean(result.data);
  return (
    <Card
      className={cn(
        'border-0 shadow-[0_8px_30px_rgba(36,61,54,.05)]',
        valid ? 'bg-[#f0f8f3]' : 'bg-[#fff1ec]',
      )}
      aria-live="polite"
    >
      <CardHeader className="px-5 pb-3 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p
              className={cn(
                'text-[10px] font-bold uppercase tracking-[0.13em]',
                valid ? 'text-[#3c8064]' : 'text-[#a4543d]',
              )}
            >
              {valid ? 'Doğrulama başarılı' : 'Doğrulama başarısız'}
            </p>
            <CardTitle className="mt-1 text-[16px] text-[#263d38]">
              {result.data?.project.name ?? 'Dosyada düzeltme gerekiyor'}
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              {result.data
                ? `${result.data.sourceFileName} · ${result.data.tasks.length} görev · ${result.sheetNames.length} bölüm`
                : `${result.issues.length} kontrol sonucu · Proje çalışma alanı oluşturulmadı`}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] font-bold">
            <span className="rounded-full border border-[#d8e4de] bg-white px-2.5 py-1 text-[#56776a]">
              {result.preview.length} satır önizleme
            </span>
            {errors.length ? (
              <span className="rounded-full border border-[#efc7bd] bg-white px-2.5 py-1 text-[#a4543d]">
                {errors.length} hata
              </span>
            ) : null}
            {warnings.length ? (
              <span className="rounded-full border border-[#efd5a7] bg-white px-2.5 py-1 text-[#9a681e]">
                {warnings.length} uyarı
              </span>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-5 pb-5">
        {errors.length ? (
          <div className="space-y-2 rounded-xl border border-[#f0cfc6] bg-white/70 p-3">
            {errors.slice(0, 8).map((item, index) => (
              <div
                key={`${item.sheet}-${item.row}-${item.field}-${index}`}
                className="flex gap-2 text-[11px] text-[#7e5147]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c06a52]" />
                <span>
                  <strong>
                    {item.sheet}
                    {item.row ? ` · satır ${item.row}` : ''}
                    {item.field ? ` · ${item.field}` : ''}:
                  </strong>{' '}
                  {item.message}
                </span>
              </div>
            ))}
            {errors.length > 8 ? (
              <p className="text-[10px] font-semibold text-[#a4543d]">
                +{errors.length - 8} hata daha var.
              </p>
            ) : null}
          </div>
        ) : null}
        {valid && result.data ? (
          <>
            <div className="grid gap-2 sm:grid-cols-4">
              {[
                ['Görev', result.data.tasks.length],
                ['Belge', result.data.documents.length],
                ['Teyit', result.data.confirmations.length],
                ['Rapor', result.data.reports.length],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-[#dbe9e0] bg-white px-3 py-2"
                >
                  <p className="text-[10px] uppercase tracking-[0.08em] text-[#84968d]">
                    {label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#356b57]">
                    {value}
                  </p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#dbe9e0] bg-white">
              <table className="w-full min-w-[620px] text-left">
                <thead>
                  <tr className="border-b border-[#edf1ef] text-[10px] uppercase tracking-[0.08em] text-[#91a09b]">
                    <th className="px-3 py-2.5 font-bold">Kod</th>
                    <th className="px-3 py-2.5 font-bold">İş kalemi</th>
                    <th className="px-3 py-2.5 font-bold">Faz</th>
                    <th className="px-3 py-2.5 text-right font-bold">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f1]">
                  {result.preview.slice(0, 6).map((task) => (
                    <tr key={task.code}>
                      <td className="px-3 py-2.5 text-[10px] font-bold text-[#56806f]">
                        {task.code}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold text-[#344b45]">
                        {task.name}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-[#71827c]">
                        {task.phase}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <StatusPill label={task.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {warnings.length ? (
              <p className="text-[11px] leading-5 text-[#8c6b35]">
                Uyarılar engel değil; eksik tarihler Gantt’ta teyit bekliyor
                olarak kalır.
              </p>
            ) : null}
            <Button
              className="w-full bg-[#236b58] text-white hover:bg-[#1d594a] sm:w-auto"
              onClick={onApplyImport}
            >
              <CheckCircle2 className="h-4 w-4" /> Çalışma alanını oluştur
            </Button>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
