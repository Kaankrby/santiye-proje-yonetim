'use client';

import { useState, type SyntheticEvent } from 'react';
import { CloudSun, Plus, ShieldCheck, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SectionTitle } from '@/components/workspace-primitives';
import { formatDate } from '@/lib/format';
import {
  loadManpowerLog,
  saveManpowerLog,
  totalHeadcount,
  type DailyManpowerEntry,
} from '@/lib/site-ops';
import { cn } from '@/lib/utils';

const TRADE_LABELS: Array<{
  key: keyof DailyManpowerEntry['trades'];
  label: string;
}> = [
  { key: 'kabaInce', label: 'Kaba & İnce' },
  { key: 'seramikSap', label: 'Seramik & Şap' },
  { key: 'mekanikHvac', label: 'Mekanik & HVAC' },
  { key: 'elektrik', label: 'Elektrik' },
  { key: 'sogukOda', label: 'Soğuk Oda' },
  { key: 'isgYonetim', label: 'İSG & Yönetim' },
];

export function SiteManpowerPanel({
  readOnly,
  entries: externalEntries,
  onSavedEntry,
}: {
  readOnly: boolean;
  entries?: DailyManpowerEntry[];
  onSavedEntry?: (
    entry: DailyManpowerEntry,
    allEntries: DailyManpowerEntry[],
  ) => Promise<void> | void;
}) {
  const [localEntries, setLocalEntries] = useState<DailyManpowerEntry[]>(() =>
    loadManpowerLog(),
  );
  const entries = externalEntries ?? localEntries;
  const [formOpen, setFormOpen] = useState(false);
  const [archiveNotice, setArchiveNotice] = useState('');

  const latest = entries[0];
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [weather, setWeather] = useState('12°C · Parçalı Bulutlu');
  const [hseScore, setHseScore] = useState('85');
  const [kabaInce, setKabaInce] = useState('8');
  const [seramikSap, setSeramikSap] = useState('10');
  const [mekanikHvac, setMekanikHvac] = useState('6');
  const [elektrik, setElektrik] = useState('4');
  const [sogukOda, setSogukOda] = useState('5');
  const [isgYonetim, setIsgYonetim] = useState('3');
  const [note, setNote] = useState('');

  const chartItems = [...entries].slice(0, 7).reverse();
  const maxHeadcount = Math.max(
    1,
    ...chartItems.map((item) => totalHeadcount(item)),
  );
  const weeklyManDays = entries
    .slice(0, 7)
    .reduce((sum, item) => sum + totalHeadcount(item), 0);

  function handleSaveEntry(event: SyntheticEvent) {
    event.preventDefault();
    if (readOnly) return;
    const created: DailyManpowerEntry = {
      date,
      weather: weather.trim() || 'Belirtilmedi',
      hseScore: Math.min(100, Math.max(0, Number.parseInt(hseScore, 10) || 80)),
      trades: {
        kabaInce: Math.max(0, Number.parseInt(kabaInce, 10) || 0),
        seramikSap: Math.max(0, Number.parseInt(seramikSap, 10) || 0),
        mekanikHvac: Math.max(0, Number.parseInt(mekanikHvac, 10) || 0),
        elektrik: Math.max(0, Number.parseInt(elektrik, 10) || 0),
        sogukOda: Math.max(0, Number.parseInt(sogukOda, 10) || 0),
        isgYonetim: Math.max(0, Number.parseInt(isgYonetim, 10) || 0),
      },
      note: note.trim() || 'Günlük saha puantaj kaydı.',
    };
    const next = [
      created,
      ...entries.filter((e) => e.date !== created.date),
    ].sort((a, b) => b.date.localeCompare(a.date));
    if (!externalEntries) {
      setLocalEntries(next);
    }
    saveManpowerLog(next);
    setNote('');
    setFormOpen(false);
    if (onSavedEntry) {
      setArchiveNotice(
        'Puantaj Supabase bulutuna kaydediliyor ve Google Drive arşivine gönderiliyor…',
      );
      Promise.resolve(onSavedEntry(created, next))
        .then(() => {
          setArchiveNotice(
            `${created.date} tarihli puantaj Supabase’e ve Google Drive (03_Saha_Raporlari) klasörüne arşivlendi.`,
          );
        })
        .catch((err) => {
          setArchiveNotice(
            err instanceof Error
              ? `Puantaj yerel/Supabase tarafına kaydedildi (Drive hatası: ${err.message})`
              : 'Puantaj kaydedildi ancak Drive’a gönderilemedi.',
          );
        });
    }
  }

  return (
    <Card className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
      <CardHeader className="flex-col gap-3 border-b border-[#edf1ef] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <SectionTitle
          eyebrow="Saha puantajı & İSG özeti"
          title={`Günlük Ekip Dağılımı (${latest ? totalHeadcount(latest) : 0} kişi · ${weeklyManDays} adam-gün)`}
          detail="Taşeron bazlı günlük personel sayısı, hava durumu ve İSG saha skoru."
        />
        {!readOnly ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setFormOpen((cur) => !cur)}
            className="h-9 border-[#cfe0d7] bg-[#f4faf6] text-xs font-bold text-[#1f5c4a]"
          >
            <Plus className="h-3.5 w-3.5" />{' '}
            {formOpen ? 'Formu kapat' : 'Günlük Puantaj Gir'}
          </Button>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4 p-5">
        {archiveNotice ? (
          <output className="block rounded-xl border border-[#c8dfd3] bg-[#eef8f3] px-3 py-2 text-[11px] font-semibold text-[#1f5c4a]">
            {archiveNotice}
          </output>
        ) : null}
        {formOpen && !readOnly ? (
          <form
            onSubmit={handleSaveEntry}
            className="space-y-3 rounded-xl border border-[#d6e4dd] bg-[#f7fbf9] p-4"
          >
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Tarih
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-2">
                Hava Durumu
                <input
                  type="text"
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                İSG Skoru (/100)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hseScore}
                  onChange={(e) => setHseScore(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-2">
                Günlük Not
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Örn. Moloz atımı tamamlandı…"
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Kaba & İnce
                <input
                  type="number"
                  min={0}
                  value={kabaInce}
                  onChange={(e) => setKabaInce(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Seramik & Şap
                <input
                  type="number"
                  min={0}
                  value={seramikSap}
                  onChange={(e) => setSeramikSap(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Mekanik/HVAC
                <input
                  type="number"
                  min={0}
                  value={mekanikHvac}
                  onChange={(e) => setMekanikHvac(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Elektrik
                <input
                  type="number"
                  min={0}
                  value={elektrik}
                  onChange={(e) => setElektrik(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                Soğuk Oda
                <input
                  type="number"
                  min={0}
                  value={sogukOda}
                  onChange={(e) => setSogukOda(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
              <label className="block text-[11px] font-semibold text-[#49665c]">
                İSG/Yönetim
                <input
                  type="number"
                  min={0}
                  value={isgYonetim}
                  onChange={(e) => setIsgYonetim(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                />
              </label>
            </div>
            <Button
              type="submit"
              size="sm"
              className="bg-[#236b58] text-white hover:bg-[#1d594a]"
            >
              Puantajı Kaydet
            </Button>
          </form>
        ) : null}

        {latest ? (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Latest Day Breakdown */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#d6e4dd] bg-[#f4faf6] px-2.5 py-1 font-bold text-[#1f5c4a]">
                  <Users className="h-3.5 w-3.5" /> {formatDate(latest.date)}:{' '}
                  {totalHeadcount(latest)} personel
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#dce6e1] bg-[#fafcfb] px-2.5 py-1 font-semibold text-[#4c645c]">
                  <CloudSun className="h-3.5 w-3.5" /> {latest.weather}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-bold',
                    latest.hseScore >= 80
                      ? 'border-[#b9d6c4] bg-[#edf8ef] text-[#24633c]'
                      : 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> İSG: {latest.hseScore}
                  /100
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TRADE_LABELS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-[#e8efec] bg-[#fbfcfb] px-3 py-2"
                  >
                    <span className="text-[11px] font-medium text-[#4f655e]">
                      {label}
                    </span>
                    <span className="text-sm font-extrabold text-[#203230]">
                      {latest.trades[key]}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#4f655e]">{latest.note}</p>
            </div>

            {/* 5-Day Adam-Gün Mini Bar Chart */}
            <div className="flex flex-col justify-between rounded-xl border border-[#e3ece7] bg-[#f8fbf9] p-4 lg:col-span-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#556d65]">
                Son {chartItems.length} Gün Adam-Gün Grafiği
              </p>
              <div className="mt-4 flex h-28 items-end justify-between gap-2">
                {chartItems.map((item) => {
                  const total = totalHeadcount(item);
                  const heightPct = Math.max(
                    12,
                    Math.round((total / maxHeadcount) * 100),
                  );
                  return (
                    <div
                      key={item.date}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <span className="text-[10px] font-bold text-[#203230]">
                        {total}
                      </span>
                      <div className="flex h-20 w-full items-end justify-center">
                        <div
                          className="w-full max-w-[30px] rounded-t-md bg-[#236b58] transition-all"
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-semibold text-[#5c726b]">
                        {item.date.slice(8, 10)}.{item.date.slice(5, 7)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
