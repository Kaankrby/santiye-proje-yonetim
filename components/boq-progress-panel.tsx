'use client';

import { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Layers,
  Ruler,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ProgressBar, SectionTitle } from '@/components/workspace-primitives';
import {
  computeBoqProgress,
  exportBoqWorkbookXlsx,
  formatBoqWhatsAppSummary,
} from '@/lib/boq-progress';
import type { RoomHandover } from '@/lib/room-handover';
import { cn } from '@/lib/utils';

function formatSqm(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function tradeBarTone(percent: number, defectiveSqm: number): string {
  if (percent >= 90 && defectiveSqm === 0) return 'green';
  if (defectiveSqm > 0) return 'gold';
  if (percent > 0) return 'teal';
  return 'slate';
}

export function BoqProgressPanel({
  rooms,
  projectName,
  compact = false,
}: {
  rooms: RoomHandover[];
  projectName: string;
  compact?: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );

  const summary = useMemo(() => computeBoqProgress(rooms), [rooms]);

  const screedTrade = summary.trades.find((t) => t.id === 'screed_concrete');
  const hardenedTrade = summary.trades.find(
    (t) => t.id === 'hardened_concrete',
  );
  const wallTrade = summary.trades.find((t) => t.id === 'wall_plaster');

  const infraDoneSqm =
    Math.round(
      ((screedTrade?.completedSqm ?? 0) + (hardenedTrade?.completedSqm ?? 0)) *
        10,
    ) / 10;
  const infraTotalSqm =
    Math.round(
      ((screedTrade?.scopeAreaSqm ?? 0) + (hardenedTrade?.scopeAreaSqm ?? 0)) *
        10,
    ) / 10;
  const infraPercent =
    infraTotalSqm > 0 ? Math.round((infraDoneSqm / infraTotalSqm) * 100) : 0;

  const ceramicPercent =
    summary.ceramicTotalSqm > 0
      ? Math.round(
          (summary.ceramicCompletedSqm / summary.ceramicTotalSqm) * 100,
        )
      : 0;

  async function handleCopyWhatsApp() {
    const text = formatBoqWhatsAppSummary(summary, projectName);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus('copied');
        setTimeout(() => setCopyStatus('idle'), 2800);
        return;
      }
      setCopyStatus('error');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <Card className="overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
      <CardHeader
        className={cn(
          'flex flex-col gap-3 border-b border-[#edf1ef] bg-[#f7fbf9] sm:flex-row sm:items-center sm:justify-between',
          compact ? 'px-4 py-3.5' : 'px-4 py-4 sm:px-5',
        )}
      >
        <SectionTitle
          eyebrow="Taşeron Metraj & Hakediş İlerlemesi (m²)"
          title="9 İş Paketi BOQ Metrajı & 5 Kat Dağılımı"
          detail={`${summary.totalRooms} aktif mahal · ${formatSqm(summary.totalAreaSqm)} m² net alan · alan ağırlıklı ilerleme %${summary.weightedPercent}`}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => exportBoqWorkbookXlsx(summary, projectName)}
            className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Hakediş Excel (.xlsx)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleCopyWhatsApp()}
            className="h-9 border-[#c5dcd0] bg-white text-xs font-bold text-[#215947] hover:bg-[#edf6f1]"
          >
            {copyStatus === 'copied' ? (
              <Check className="h-3.5 w-3.5 text-[#236b58]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            WhatsApp Metraj Özeti Kopyala
          </Button>
          <output
            aria-live="polite"
            className={cn(
              'text-[11px] font-semibold',
              copyStatus === 'copied'
                ? 'text-[#236b58]'
                : copyStatus === 'error'
                  ? 'text-[#a4543d]'
                  : 'sr-only',
            )}
          >
            {copyStatus === 'copied'
              ? 'Metraj özeti panoya kopyalandı.'
              : copyStatus === 'error'
                ? 'Pano erişimi engellendi; Excel dışa aktarımını kullanabilirsiniz.'
                : ''}
          </output>
        </div>
      </CardHeader>

      <CardContent className={cn('space-y-5', compact ? 'p-4' : 'p-4 sm:p-5')}>
        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-[#dce6e1] bg-[#fafcfb] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#556d65]">
                Toplam Net Alan
              </span>
              <Ruler className="h-4 w-4 text-[#236b58]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-[#1d302e] tabular-nums">
              {formatSqm(summary.totalAreaSqm)} m²
            </p>
            <p className="mt-1 text-[11px] text-[#6d7f7a]">
              {summary.totalRooms} mahal · Genel ağırlıklı %
              {summary.weightedPercent}
            </p>
          </div>

          <div className="rounded-xl border border-[#cfe3d8] bg-[#f4faf7] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#1f5c4a]">
                Seramik Tamamlanan
              </span>
              <Layers className="h-4 w-4 text-[#277860]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-[#1d302e] tabular-nums">
              {formatSqm(summary.ceramicCompletedSqm)} m²
            </p>
            <p className="mt-1 text-[11px] text-[#4c6b61]">
              Kapsam: {formatSqm(summary.ceramicTotalSqm)} m² (%{ceramicPercent}
              )
            </p>
          </div>

          <div className="rounded-xl border border-[#eedcb6] bg-[#fffcf5] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#8b5b14]">
                Altyapı / Şap / Sertleştirici
              </span>
              <Building2
                className="h-4 w-4 text-[#9a6b2b]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-[#1d302e] tabular-nums">
              {formatSqm(infraDoneSqm)} m²
            </p>
            <p className="mt-1 text-[11px] text-[#7c6135]">
              Zemin hazırlık {formatSqm(infraTotalSqm)} m² (%{infraPercent}) ·
              Duvar/sıva %{wallTrade?.percent ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-[#cde2d4] bg-[#f2f9f5] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#24633c]">
                Kesin Teslim
              </span>
              <CheckCircle2
                className="h-4 w-4 text-[#2e7d4f]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-[22px] font-bold tracking-[-0.02em] text-[#1d302e] tabular-nums">
              {formatSqm(summary.deliveredAreaSqm)} m²
            </p>
            <p className="mt-1 text-[11px] text-[#3a684a]">
              {summary.deliveredRooms} / {summary.totalRooms} mahal teslim
              edildi
            </p>
          </div>
        </div>

        {/* 9-Row Taşeron Hakediş Table */}
        <div className="overflow-hidden rounded-xl border border-[#e1eae5]">
          <div className="flex items-center justify-between border-b border-[#e8efeb] bg-[#f8fbf9] px-3.5 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-[#203230]">
              Taşeron Hakediş Kalemleri (9 İş Paketi)
            </h3>
            <Badge
              variant="outline"
              className="border-[#cfe0d7] bg-white text-[10px] font-semibold text-[#236b58]"
            >
              m² Bazlı Gerçek Mahal Kontrolü
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf2ef] bg-[#fbfdfc] text-[10px] font-bold uppercase tracking-[0.06em] text-[#60736d]">
                  <th scope="col" className="px-3.5 py-2.5">
                    İş Paketi
                  </th>
                  <th scope="col" className="px-2.5 py-2.5 text-right">
                    Mahal
                  </th>
                  <th scope="col" className="px-2.5 py-2.5 text-right">
                    Kapsam
                  </th>
                  <th scope="col" className="px-2.5 py-2.5 text-right">
                    Tamamlanan
                  </th>
                  <th scope="col" className="px-2.5 py-2.5 text-right">
                    Eksikli
                  </th>
                  <th scope="col" className="px-2.5 py-2.5 text-right">
                    Kalan
                  </th>
                  <th scope="col" className="w-36 px-3.5 py-2.5">
                    İlerleme
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2ef]">
                {summary.trades.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={cn(
                      'transition-colors hover:bg-[#f8fbf9]',
                      row.id === 'final_handover' ? 'bg-[#f7fbf9]' : 'bg-white',
                    )}
                  >
                    <td
                      className="px-3.5 py-2.5 align-top"
                      aria-label={row.title}
                    >
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#eef5f1] text-[10px] font-bold text-[#1f5c4a]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#203230]">
                            {row.title}
                          </p>
                          {!compact ? (
                            <p className="mt-0.5 text-[10px] text-[#6d7f7a]">
                              {row.subtitle}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-medium text-[#4b625c] tabular-nums">
                      {row.roomCount}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-[#203230] tabular-nums">
                      {formatSqm(row.scopeAreaSqm)} {row.unitLabel}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-bold text-[#1f5c4a] tabular-nums">
                      {formatSqm(row.completedSqm)} m²
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums">
                      {row.defectiveSqm > 0 ? (
                        <span className="inline-flex rounded-full bg-[#fff0eb] px-2 py-0.5 text-[11px] font-bold text-[#a4543d]">
                          {formatSqm(row.defectiveSqm)} m²
                        </span>
                      ) : (
                        <span className="text-[#94a39e]">0,0 m²</span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-right text-[#556d65] tabular-nums">
                      {formatSqm(row.remainingSqm)} m²
                    </td>
                    <td
                      className="px-3.5 py-2.5 align-middle"
                      aria-label={`${row.title} ilerleme yüzde ${row.percent}`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <ProgressBar
                            value={row.percent}
                            tone={tradeBarTone(row.percent, row.defectiveSqm)}
                          />
                        </div>
                        <span className="w-9 text-right text-[11px] font-bold text-[#203230] tabular-nums">
                          %{row.percent}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5-Floor Breakdown (-01 FFL .. 03 FFL) */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-[#203230]">
              Kat Bazlı Metraj Dağılımı (-01 FFL – 03 FFL)
            </h3>
            <span className="text-[11px] text-[#6d7f7a]">
              Net Alan · Seramik · Sertleştirici / Yükseltilmiş Döşeme
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {summary.floors.map((floor) => (
              <div
                key={floor.floorKey}
                className="rounded-xl border border-[#e1eae5] bg-[#fafcfb] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#1f5c4a]">
                    {floor.floorKey}
                  </span>
                  <span className="text-[11px] font-bold text-[#203230] tabular-nums">
                    %{floor.weightedPercent}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-[#556d65]">
                  {floor.label}
                </p>
                <div className="mt-2">
                  <ProgressBar
                    value={floor.weightedPercent}
                    tone={floor.weightedPercent >= 80 ? 'green' : 'teal'}
                  />
                </div>
                <dl className="mt-2.5 space-y-1 text-[10px] text-[#556d65]">
                  <div className="flex items-center justify-between gap-1">
                    <dt>Alan ({floor.roomCount} mahal)</dt>
                    <dd className="font-bold text-[#203230] tabular-nums">
                      {formatSqm(floor.totalAreaSqm)} m²
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <dt>Seramik</dt>
                    <dd className="font-semibold text-[#1f5c4a] tabular-nums">
                      {formatSqm(floor.ceramicDoneSqm)} /{' '}
                      {formatSqm(floor.ceramicTotalSqm)}
                    </dd>
                  </div>
                  {floor.altFloorTotalSqm > 0 ? (
                    <div className="flex items-center justify-between gap-1">
                      <dt>Sertl. / Yüks.</dt>
                      <dd className="font-semibold text-[#8b5b14] tabular-nums">
                        {formatSqm(floor.altFloorDoneSqm)} /{' '}
                        {formatSqm(floor.altFloorTotalSqm)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-1">
                    <dt>Kesin Teslim</dt>
                    <dd className="font-semibold text-[#24633c] tabular-nums">
                      {formatSqm(floor.deliveredSqm)} m²
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
