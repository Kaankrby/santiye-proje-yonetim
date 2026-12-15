'use client';

import { useState, type SyntheticEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Package,
  Plus,
  Truck,
} from 'lucide-react';

import { BoqProgressPanel } from '@/components/boq-progress-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ProgressBar, SectionTitle } from '@/components/workspace-primitives';
import { APP_NAME } from '@/lib/app-config';
import { formatDate } from '@/lib/format';
import {
  PROCUREMENT_STAGES,
  procurementProgressPercent,
  type ProcurementPackage,
  type ProcurementRisk,
  type ProcurementStageId,
} from '@/lib/procurement';
import type { RoomHandover } from '@/lib/room-handover';
import { cn } from '@/lib/utils';

function riskClass(risk: ProcurementRisk): string {
  if (risk === 'Kritik') {
    return 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]';
  }
  if (risk === 'Yüksek') {
    return 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]';
  }
  return 'border-[#cfe2d8] bg-[#f2f9f5] text-[#266350]';
}

export function ProcurementView({
  packages,
  readOnly,
  onUpdatePackages,
  rooms,
  projectName,
}: {
  packages: ProcurementPackage[];
  readOnly: boolean;
  onUpdatePackages: (next: ProcurementPackage[]) => void;
  rooms?: RoomHandover[];
  projectName?: string;
}) {
  const [stageFilter, setStageFilter] = useState<ProcurementStageId | 'all'>(
    'all',
  );
  const [riskFilter, setRiskFilter] = useState<ProcurementRisk | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDiscipline, setNewDiscipline] = useState('Mekanik / İnce');
  const [newSupplier, setNewSupplier] = useState('');
  const [newRisk, setNewRisk] = useState<ProcurementRisk>('Yüksek');
  const [newLeadWeeks, setNewLeadWeeks] = useState('6');
  const [newDelivery, setNewDelivery] = useState('2027-02-28');
  const [newNote, setNewNote] = useState('');

  const criticalOpen = packages.filter(
    (p) => p.risk === 'Kritik' && p.stage !== 'installed',
  ).length;
  const tenderPending = packages.filter((p) => p.stage === 'tender').length;
  const deliveredOrDone = packages.filter(
    (p) => p.stage === 'delivered' || p.stage === 'installed',
  ).length;

  const filtered = packages.filter((pkg) => {
    if (stageFilter !== 'all' && pkg.stage !== stageFilter) return false;
    if (riskFilter !== 'all' && pkg.risk !== riskFilter) return false;
    return true;
  });

  function updatePackage(code: string, patch: Partial<ProcurementPackage>) {
    if (readOnly) return;
    onUpdatePackages(
      packages.map((item) =>
        item.code === code ? { ...item, ...patch } : item,
      ),
    );
  }

  function handleAddPackage(event: SyntheticEvent) {
    event.preventDefault();
    if (readOnly || !newTitle.trim()) return;
    const nextNum = packages.length + 1;
    const code = `TED-${String(nextNum).padStart(3, '0')}`;
    const created: ProcurementPackage = {
      code,
      title: newTitle.trim(),
      discipline: newDiscipline.trim() || 'Genel',
      supplier: newSupplier.trim() || 'Tedarikçi seçilecek',
      stage: 'tender',
      risk: newRisk,
      leadTimeWeeks: Math.max(1, Number.parseInt(newLeadWeeks, 10) || 4),
      orderDate: null,
      targetDelivery: newDelivery || '2027-03-01',
      targetInstallEnd: '2027-04-20',
      budgetNote: '',
      fieldNote: newNote.trim(),
      linkedTaskCodes: [],
    };
    onUpdatePackages([created, ...packages]);
    setNewTitle('');
    setNewSupplier('');
    setNewNote('');
    setFormOpen(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Tedarik & ihale zinciri"
          title={`Uzun Terminli Paketler (${packages.length})`}
          detail="Mayıs 2027 teslimini doğrudan etkileyen asansör, mutfak, kapı, cam bölme ve soğuk oda paketlerini ihaleden montaja kadar izleyin."
        />
        {!readOnly ? (
          <Button
            type="button"
            onClick={() => setFormOpen((cur) => !cur)}
            className="h-10 w-fit bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
          >
            <Plus className="h-4 w-4" />{' '}
            {formOpen ? 'Formu kapat' : 'Yeni tedarik paketi'}
          </Button>
        ) : null}
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border border-[#e3ece7] bg-white shadow-none">
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#556d65]">
              Toplam Paket
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#203230]">
              {packages.length}
            </p>
          </CardContent>
        </Card>
        <Card className="border border-[#efc4b8] bg-[#fff5f2] shadow-none">
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#9e3322]">
              Kritik Riskli Açık
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#9e3322]">
              {criticalOpen}
            </p>
          </CardContent>
        </Card>
        <Card className="border border-[#edd29f] bg-[#fffaf0] shadow-none">
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#8d5c16]">
              İhale / Sipariş Bekleyen
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#8d5c16]">
              {tenderPending}
            </p>
          </CardContent>
        </Card>
        <Card className="border border-[#cde2d4] bg-[#f3faf6] shadow-none">
          <CardContent className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#24633c]">
              Sahada / Montaj Tamam
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#24633c]">
              {deliveredOrDone}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Add Form */}
      {formOpen && !readOnly ? (
        <Card className="border border-[#c7dfd2] bg-[#f6fbf8] shadow-none">
          <CardContent className="p-4">
            <form onSubmit={handleAddPackage} className="space-y-3">
              <p className="text-xs font-bold text-[#1f5c4a]">
                Yeni uzun terminli tedarik / ihale paketi
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-[11px] font-semibold text-[#49665c] sm:col-span-2">
                  Paket Adı *
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Örn. Yangın Pompası & Hidrofor Grubu"
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Disiplin
                  <input
                    type="text"
                    value={newDiscipline}
                    onChange={(e) => setNewDiscipline(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Risk
                  <select
                    value={newRisk}
                    onChange={(e) =>
                      setNewRisk(e.target.value as ProcurementRisk)
                    }
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                  >
                    <option value="Kritik">Kritik</option>
                    <option value="Yüksek">Yüksek</option>
                    <option value="Normal">Normal</option>
                  </select>
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Tedarikçi
                  <input
                    type="text"
                    value={newSupplier}
                    onChange={(e) => setNewSupplier(e.target.value)}
                    placeholder="Firma adı"
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Termin (Hafta)
                  <input
                    type="number"
                    min={1}
                    max={52}
                    value={newLeadWeeks}
                    onChange={(e) => setNewLeadWeeks(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Hedef Teslim
                  <input
                    type="date"
                    value={newDelivery}
                    onChange={(e) => setNewDelivery(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-[#49665c]">
                  Saha Notu
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Kısa not…"
                    className="mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                  />
                </label>
              </div>
              <Button
                type="submit"
                size="sm"
                className="bg-[#236b58] text-white hover:bg-[#1d594a]"
              >
                Paketi Kaydet
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Filter Pills */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#dfe9e4] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            aria-pressed={stageFilter === 'all'}
            className={cn(
              'min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
              stageFilter === 'all'
                ? 'bg-[#1d3b34] text-white'
                : 'bg-[#f2f6f4] text-[#4c655d] hover:bg-[#e5efe9]',
            )}
          >
            Tüm Aşamalar ({packages.length})
          </button>
          {PROCUREMENT_STAGES.map((stage) => {
            const count = packages.filter((p) => p.stage === stage.id).length;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setStageFilter(stage.id)}
                aria-pressed={stageFilter === stage.id}
                className={cn(
                  'min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
                  stageFilter === stage.id
                    ? 'bg-[#236b58] text-white'
                    : 'bg-[#f2f6f4] text-[#4c655d] hover:bg-[#e5efe9]',
                )}
              >
                {stage.shortLabel} ({count})
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1">
          {(['all', 'Kritik', 'Yüksek', 'Normal'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRiskFilter(r)}
              aria-pressed={riskFilter === r}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[10px] font-bold transition',
                riskFilter === r
                  ? 'border-[#236b58] bg-[#236b58] text-white'
                  : 'border-[#dce6e1] bg-white text-[#4c655d]',
              )}
            >
              {r === 'all' ? 'Tüm Riskler' : r}
            </button>
          ))}
        </div>
      </div>

      {/* Procurement Package Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((pkg) => {
          const pct = procurementProgressPercent(pkg.stage);
          const stageIdx = PROCUREMENT_STAGES.findIndex(
            (s) => s.id === pkg.stage,
          );
          const nextStage = PROCUREMENT_STAGES[stageIdx + 1];
          return (
            <Card
              key={pkg.code}
              className={cn(
                'border bg-white shadow-[0_6px_24px_rgba(36,61,54,.04)]',
                pkg.risk === 'Kritik' && pkg.stage === 'tender'
                  ? 'border-[#efc4b8]'
                  : 'border-[#e3ece7]',
              )}
            >
              <CardHeader className="border-b border-[#edf2ef] px-4 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#fff3dd] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#8d5c16]">
                        {pkg.code}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-5 rounded-full px-2 text-[10px] font-bold',
                          riskClass(pkg.risk),
                        )}
                      >
                        {pkg.risk === 'Kritik' ? (
                          <AlertTriangle className="mr-1 h-2.5 w-2.5" />
                        ) : null}
                        {pkg.risk}
                      </Badge>
                      <span className="text-[10px] font-semibold text-[#556d65]">
                        {pkg.discipline}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#203230]">
                      {pkg.title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#d6e4dd] bg-[#f4faf6] px-2.5 py-0.5 text-[10px] font-bold text-[#236b58]">
                    {pkg.leadTimeWeeks} hafta termin
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                {/* 5-Stage Pipeline */}
                <div className="space-y-2">
                  <ProgressBar
                    value={pct}
                    tone={pkg.stage === 'installed' ? 'green' : 'gold'}
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {PROCUREMENT_STAGES.map((stage, idx) => {
                      const active = idx === stageIdx;
                      const passed = idx < stageIdx;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          disabled={readOnly}
                          onClick={() =>
                            updatePackage(pkg.code, {
                              stage: stage.id,
                              orderDate:
                                stage.id === 'ordered' && !pkg.orderDate
                                  ? new Date().toISOString().slice(0, 10)
                                  : pkg.orderDate,
                            })
                          }
                          className={cn(
                            'min-h-[30px] rounded-md border px-1 py-1 text-center text-[9px] font-bold transition disabled:cursor-default',
                            active
                              ? 'border-[#236b58] bg-[#236b58] text-white'
                              : passed
                                ? 'border-[#cde2d4] bg-[#edf8ef] text-[#24633c]'
                                : 'border-[#e3ece7] bg-[#f9fbfa] text-[#5c726b] hover:border-[#b3cfc2]',
                          )}
                        >
                          {stage.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#4c645c]">
                  <div className="rounded-lg border border-[#e8efec] bg-[#fafcfb] px-2.5 py-2">
                    <span className="flex items-center gap-1 text-[9px] font-bold uppercase text-[#5c726b]">
                      <Package className="h-3 w-3" /> Tedarikçi
                    </span>
                    <input
                      type="text"
                      disabled={readOnly}
                      value={pkg.supplier}
                      onChange={(e) =>
                        updatePackage(pkg.code, { supplier: e.target.value })
                      }
                      aria-label={`${pkg.code} tedarikçi`}
                      className="mt-0.5 w-full bg-transparent text-xs font-semibold text-[#203230] outline-none"
                    />
                  </div>
                  <div className="rounded-lg border border-[#e8efec] bg-[#fafcfb] px-2.5 py-2">
                    <span className="flex items-center gap-1 text-[9px] font-bold uppercase text-[#5c726b]">
                      <Truck className="h-3 w-3" /> Hedef Teslim
                    </span>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#203230]">
                      <Calendar className="h-3 w-3 text-[#55796c]" />
                      {formatDate(pkg.targetDelivery)}
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  disabled={readOnly}
                  value={pkg.fieldNote}
                  onChange={(e) =>
                    updatePackage(pkg.code, { fieldNote: e.target.value })
                  }
                  placeholder="Tedarik / ihale notu…"
                  aria-label={`${pkg.code} tedarik notu`}
                  className="h-8 w-full rounded-lg border border-[#e3ece7] bg-[#fafcfb] px-2.5 text-xs text-[#304742] outline-none focus:border-[#4b8571] focus:bg-white"
                />

                {!readOnly && nextStage ? (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updatePackage(pkg.code, { stage: nextStage.id })
                      }
                      className="h-8 border-[#cfe0d7] bg-[#f4faf6] text-[11px] font-bold text-[#1f5c4a]"
                    >
                      Sonraki Aşama: {nextStage.shortLabel}{' '}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : pkg.stage === 'installed' ? (
                  <p className="flex items-center justify-end gap-1 text-[11px] font-bold text-[#24633c]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Montaj tamamlandı
                  </p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {rooms && rooms.length > 0 ? (
        <BoqProgressPanel
          rooms={rooms}
          projectName={projectName ?? APP_NAME}
        />
      ) : null}
    </div>
  );
}
