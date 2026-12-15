'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Pencil, Search } from 'lucide-react';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SectionTitle } from '@/components/workspace-primitives';
import { formatDateRange, type TaskPatch } from '@/lib/format';
import {
  PLAN_STATUSES,
  type PlanStatus,
  type TaskImport,
} from '@/lib/plan-import';
import type {
  ScheduleResult,
  ScheduledPhase,
  ScheduledTask,
} from '@/lib/schedule';
import { cn } from '@/lib/utils';

export function TaskMatrix({
  tasks,
  schedule,
  isLive,
  canEdit,
  onTaskUpdate,
}: {
  tasks: TaskImport[];
  schedule: ScheduleResult;
  isLive: boolean;
  canEdit: boolean;
  onTaskUpdate: (code: string, patch: TaskPatch) => void;
}) {
  const [phaseOverrides, setPhaseOverrides] = useState<Record<string, boolean>>(
    {},
  );
  const [search, setSearch] = useState('');
  const readOnly = isLive && !canEdit;
  const query = search.trim().toLocaleLowerCase('tr-TR');

  const filteredPhases = schedule.phases
    .map((phase) => {
      if (!query) return phase;
      const phaseMatches = phase.name
        .toLocaleLowerCase('tr-TR')
        .includes(query);
      if (phaseMatches) return phase;
      const matchedTasks = phase.tasks.filter(({ task }) =>
        [task.code, task.name, task.contractor, task.owner, task.note].some(
          (field) => field.toLocaleLowerCase('tr-TR').includes(query),
        ),
      );
      return { ...phase, tasks: matchedTasks };
    })
    .filter((phase) => phase.tasks.length > 0);

  const visibleTaskCount = filteredPhases.reduce(
    (sum, phase) => sum + phase.tasks.length,
    0,
  );
  const defaultCollapsed =
    visibleTaskCount > 40 && (!query || visibleTaskCount > 60);
  const allExpanded =
    filteredPhases.length > 0 &&
    filteredPhases.every(
      (phase) => !(phaseOverrides[phase.name] ?? defaultCollapsed),
    );

  function togglePhase(name: string) {
    setPhaseOverrides((current) => ({
      ...current,
      [name]: !(current[name] ?? defaultCollapsed),
    }));
  }

  function toggleAllPhases() {
    const collapseAll = allExpanded;
    setPhaseOverrides((current) => {
      const next = { ...current };
      for (const phase of filteredPhases) {
        next[phase.name] = collapseAll;
      }
      return next;
    });
  }

  function changeProgress(task: TaskImport, value: number) {
    const status: PlanStatus =
      value >= 100
        ? 'Tamamlandı'
        : value > 0
          ? 'Devam Ediyor'
          : task.status === 'Tamamlandı'
            ? 'Planlandı'
            : task.status;
    onTaskUpdate(task.code, { progress: value, status });
  }

  const editStatusText = !isLive
    ? 'Yerel önizleme düzenlenebilir'
    : canEdit
      ? 'Canlı düzenleme açık'
      : 'Canlı plan · salt okunur';

  return (
    <Card className="overflow-hidden border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
      <CardHeader className="gap-3 border-b border-[#edf1ef] px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SectionTitle
            eyebrow="İş takip matrisi"
            title="İmalat takip matrisi"
            detail="İlerleme, durum, gecikme ve notlar aynı revizyonun parçası olarak izlenir."
          />
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={cn(
                'flex items-center gap-2 text-[10px] font-bold',
                readOnly ? 'text-[#9a681e]' : 'text-[#71827b]',
              )}
            >
              {readOnly ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Pencil className="h-3.5 w-3.5" />
              )}
              {editStatusText}
            </div>
            {filteredPhases.length > 1 ? (
              <button
                type="button"
                onClick={toggleAllPhases}
                className="min-h-[30px] rounded-full border border-[#d6dfdc] bg-white px-2.5 py-1 text-[10px] font-bold text-[#365a50] transition hover:bg-[#f5faf7] sm:min-h-0"
              >
                {allExpanded ? 'Tümünü daralt' : 'Tümünü aç'}
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8fa19a]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Kod, iş kalemi, taşeron veya faz ara…"
              aria-label="İmalat takip matrisinde ara"
              className="h-10 w-full rounded-lg border border-[#dfe9e4] bg-[#f8fbf9] pl-8 pr-3 text-xs text-[#263d38] outline-none placeholder:text-[#96a6a0] focus:border-[#6c9b88] focus:bg-white sm:h-8"
            />
          </div>
          <span className="text-[10px] font-semibold text-[#71827b]">
            {query
              ? `${visibleTaskCount} / ${tasks.length} görev eşleşti`
              : `${filteredPhases.length} faz · ${tasks.length} görev`}
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Desktop 6-Column Matrix Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1120px] text-left">
            <thead>
              <tr className="border-b border-[#e8efec] bg-[#fbfcfb] text-[10px] uppercase tracking-[0.08em] text-[#91a09b]">
                <th className="w-[32%] px-5 py-3 font-bold">Faz / imalat</th>
                <th className="w-[13%] px-3 py-3 font-bold">Taşeron</th>
                <th className="w-[10%] px-3 py-3 font-bold">Süre</th>
                <th className="w-[17%] px-3 py-3 font-bold">İlerleme</th>
                <th className="w-[10%] px-3 py-3 font-bold">Gecikme</th>
                <th className="w-[18%] px-3 py-3 font-bold">Takvim / not</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f1]">
              {filteredPhases.map((phase) => {
                const isCollapsed =
                  phaseOverrides[phase.name] ?? defaultCollapsed;
                return (
                  <PhaseMatrixRows
                    key={phase.name}
                    phase={phase}
                    collapsed={isCollapsed}
                    readOnly={readOnly}
                    onToggle={() => togglePhase(phase.name)}
                    onTaskUpdate={onTaskUpdate}
                    onProgress={changeProgress}
                  />
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Touch-Friendly Card List */}
        <div className="divide-y divide-[#edf1ef] md:hidden">
          {filteredPhases.map((phase) => {
            const isCollapsed = phaseOverrides[phase.name] ?? defaultCollapsed;
            return (
              <div key={phase.name}>
                <button
                  type="button"
                  onClick={() => togglePhase(phase.name)}
                  aria-expanded={!isCollapsed}
                  className="flex min-h-[48px] w-full items-center gap-2 bg-[#f7faf8] px-4 py-3 text-left"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#678b7b]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#678b7b]" />
                  )}
                  <span className="min-w-0 flex-1 text-xs font-bold text-[#315b4c]">
                    {phase.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-[#7c9087]">
                    {phase.tasks.length} kalem ·{' '}
                    <strong className="text-[#356b57]">
                      {phase.progress === null ? '—' : `${phase.progress}%`}
                    </strong>
                  </span>
                </button>
                {!isCollapsed ? (
                  <div className="divide-y divide-[#eff3f1]">
                    {phase.tasks.map((scheduled) => (
                      <MobileTaskCard
                        key={scheduled.task.code}
                        scheduled={scheduled}
                        readOnly={readOnly}
                        onTaskUpdate={onTaskUpdate}
                        onProgress={changeProgress}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {!visibleTaskCount ? (
          <div className="p-8 text-center text-sm text-[#7f8e8a]">
            {query
              ? 'Arama kriterine uyan iş kalemi bulunamadı.'
              : 'Bu filtrede gösterilecek görev yok.'}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function MobileTaskCard({
  scheduled,
  readOnly,
  onTaskUpdate,
  onProgress,
}: {
  scheduled: ScheduledTask;
  readOnly: boolean;
  onTaskUpdate: (code: string, patch: TaskPatch) => void;
  onProgress: (task: TaskImport, value: number) => void;
}) {
  const task = scheduled.task;
  return (
    <div className="space-y-3 p-4">
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className={cn(
            'mt-1.5 h-2 w-2 shrink-0 rounded-full',
            scheduled.isLate
              ? 'bg-[#c86b52]'
              : task.status === 'Tamamlandı'
                ? 'bg-[#4d956f]'
                : 'bg-[#89a49a]',
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold leading-5 text-[#273e38]">
            {task.name}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7c8e87]">
            {task.code} · {task.contractor || task.owner || 'Ekip'} ·{' '}
            {formatDateRange(scheduled.plannedStart, scheduled.forecastEnd)}
          </p>
        </div>
        {scheduled.varianceDays && scheduled.varianceDays > 0 ? (
          <span className="shrink-0 rounded-full bg-[#fff0eb] px-2 py-0.5 text-[10px] font-bold text-[#ae5a43]">
            +{scheduled.varianceDays}g
          </span>
        ) : null}
      </div>

      <div className="space-y-2 rounded-xl border border-[#e7eeea] bg-[#fbfcfb] p-3">
        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="100"
            disabled={readOnly}
            value={task.progress ?? 0}
            onChange={(event) => onProgress(task, Number(event.target.value))}
            className="progress-range disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`${task.name} ilerlemesi`}
          />
          <span className="w-10 text-right text-xs font-bold tabular-nums text-[#356b57]">
            {task.progress === null ? '—' : `%${task.progress}`}
          </span>
        </div>

        {!readOnly ? (
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 50, 100].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onProgress(task, preset)}
                className={cn(
                  'h-8 rounded-md border text-[11px] font-bold transition',
                  task.progress === preset
                    ? 'border-[#236b58] bg-[#236b58] text-white'
                    : 'border-[#dce5e1] bg-white text-[#4f675f]',
                )}
              >
                %{preset}
              </button>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <select
            value={task.status}
            disabled={readOnly}
            onChange={(event) =>
              onTaskUpdate(task.code, {
                status: event.target.value as PlanStatus,
              })
            }
            className="h-10 w-full rounded-lg border border-[#dfe9e4] bg-white px-2 text-xs font-semibold text-[#3d564f] outline-none focus:border-[#6c9b88] disabled:bg-[#f3f6f4]"
            aria-label={`${task.name} durumu`}
          >
            {PLAN_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <label className="flex h-10 items-center justify-between rounded-lg border border-[#dfe9e4] bg-white px-2.5 text-[11px] text-[#5c726b]">
            <span>Kayma (g)</span>
            <input
              type="number"
              min={0}
              max={365}
              step={1}
              disabled={readOnly}
              value={task.delayDays}
              onChange={(event) => {
                const parsed = Number.parseInt(event.target.value, 10);
                const clamped = Number.isFinite(parsed)
                  ? Math.max(0, Math.min(365, parsed))
                  : 0;
                onTaskUpdate(task.code, { delayDays: clamped });
              }}
              className="w-12 text-right text-xs font-bold tabular-nums text-[#263d38] outline-none disabled:bg-transparent"
              aria-label={`${task.name} gecikme günü`}
            />
          </label>
        </div>

        <input
          value={task.note}
          disabled={readOnly}
          onChange={(event) =>
            onTaskUpdate(task.code, { note: event.target.value })
          }
          placeholder="Saha notu ekle"
          className="h-10 w-full rounded-lg border border-[#e3ebe7] bg-white px-2.5 text-xs text-[#4a625a] outline-none placeholder:text-[#9ba8a3] focus:border-[#6c9b88] disabled:bg-[#f3f6f4]"
          aria-label={`${task.name} notu`}
        />
      </div>
    </div>
  );
}

function PhaseMatrixRows({
  phase,
  collapsed,
  readOnly,
  onToggle,
  onTaskUpdate,
  onProgress,
}: {
  phase: ScheduledPhase;
  collapsed: boolean;
  readOnly: boolean;
  onToggle: () => void;
  onTaskUpdate: (code: string, patch: TaskPatch) => void;
  onProgress: (task: TaskImport, value: number) => void;
}) {
  return (
    <>
      <tr className="bg-[#f7faf8]">
        <td colSpan={6} className="px-5 py-3">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            className="flex w-full items-center gap-2 text-left"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4 text-[#678b7b]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#678b7b]" />
            )}
            <span className="text-xs font-bold text-[#315b4c]">
              {phase.name}
            </span>
            <span className="text-[10px] text-[#8a9c94]">
              {phase.tasks.length} iş kalemi
            </span>
            <span className="ml-auto text-[10px] font-bold text-[#55786b]">
              {phase.progress === null ? '—' : `${phase.progress}%`}
            </span>
          </button>
        </td>
      </tr>
      {!collapsed
        ? phase.tasks.map((scheduled) => (
            <TaskMatrixRow
              key={scheduled.task.code}
              scheduled={scheduled}
              readOnly={readOnly}
              onTaskUpdate={onTaskUpdate}
              onProgress={onProgress}
            />
          ))
        : null}
    </>
  );
}

function TaskMatrixRow({
  scheduled,
  readOnly,
  onTaskUpdate,
  onProgress,
}: {
  scheduled: ScheduledTask;
  readOnly: boolean;
  onTaskUpdate: (code: string, patch: TaskPatch) => void;
  onProgress: (task: TaskImport, value: number) => void;
}) {
  const task = scheduled.task;
  return (
    <tr className="align-top hover:bg-[#fcfefd]">
      <td className="px-5 py-3.5" aria-label={task.name}>
        <div className="flex gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
              scheduled.isLate
                ? 'bg-[#c86b52]'
                : task.status === 'Tamamlandı'
                  ? 'bg-[#4d956f]'
                  : 'bg-[#89a49a]',
            )}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-5 text-[#344b45]">
              {task.name}
            </p>
            <p className="mt-1 text-[10px] text-[#9aa6a2]">
              {task.code} · {task.owner || 'Sorumlu teyit bekliyor'}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3.5 text-[11px] leading-4 text-[#6e807a]">
        {task.contractor || 'Taşeron teyit bekliyor'}
      </td>
      <td className="px-3 py-3.5 text-[11px] text-[#6e807a]">
        {scheduled.durationBusinessDays
          ? `${scheduled.durationBusinessDays} iş günü`
          : '—'}
      </td>
      <td className="px-3 py-3.5">
        <div className="flex min-w-[170px] items-center gap-2">
          <input
            type="range"
            min="0"
            max="100"
            disabled={readOnly}
            value={task.progress ?? 0}
            onChange={(event) => onProgress(task, Number(event.target.value))}
            className="progress-range disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`${task.name} ilerlemesi`}
          />
          <span className="w-9 text-right text-[10px] font-bold tabular-nums text-[#58736a]">
            {task.progress === null ? '—' : `${task.progress}%`}
          </span>
        </div>
        <select
          value={task.status}
          disabled={readOnly}
          onChange={(event) =>
            onTaskUpdate(task.code, {
              status: event.target.value as PlanStatus,
            })
          }
          className="mt-2 h-7 w-full rounded-md border border-[#dfe9e4] bg-white px-2 text-[10px] font-semibold text-[#5d766d] outline-none focus:border-[#6c9b88] disabled:cursor-not-allowed disabled:bg-[#f3f6f4] disabled:text-[#8d9c96]"
          aria-label={`${task.name} durumu`}
        >
          {PLAN_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-3.5">
        {scheduled.varianceDays && scheduled.varianceDays > 0 ? (
          <span className="rounded-full bg-[#fff0eb] px-2 py-1 text-[10px] font-bold text-[#ae5a43]">
            +{scheduled.varianceDays} gün
          </span>
        ) : (
          <span className="text-[11px] text-[#8c9b95]">Plan akışında</span>
        )}
        <label className="mt-2 flex items-center gap-1.5 text-[10px] text-[#71837b]">
          <span>Kayma</span>
          <input
            type="number"
            min={0}
            max={365}
            step={1}
            disabled={readOnly}
            value={task.delayDays}
            onChange={(event) => {
              const parsed = Number.parseInt(event.target.value, 10);
              const clamped = Number.isFinite(parsed)
                ? Math.max(0, Math.min(365, parsed))
                : 0;
              onTaskUpdate(task.code, { delayDays: clamped });
            }}
            className="h-6 w-14 rounded-md border border-[#dfe9e4] bg-white px-1.5 text-[10px] font-semibold tabular-nums text-[#435852] outline-none focus:border-[#6c9b88] disabled:cursor-not-allowed disabled:bg-[#f3f6f4] disabled:text-[#8d9c96]"
            aria-label={`${task.name} gecikme günü`}
          />
        </label>
        <p className="mt-1.5 text-[10px] text-[#97a39f]">
          {scheduled.isComplete
            ? 'Tamamlandı'
            : `${scheduled.remainingBusinessDays} iş günü kaldı`}
        </p>
      </td>
      <td className="px-3 py-3.5">
        <p className="text-[10px] leading-4 text-[#71837b]">
          {formatDateRange(scheduled.plannedStart, scheduled.forecastEnd)}
        </p>
        <input
          value={task.note}
          disabled={readOnly}
          onChange={(event) =>
            onTaskUpdate(task.code, { note: event.target.value })
          }
          placeholder="Not ekle"
          className="mt-2 h-7 w-full rounded-md border border-transparent bg-[#f6f9f7] px-2 text-[10px] text-[#647a71] outline-none placeholder:text-[#a1ada8] focus:border-[#bcd6c9] focus:bg-white disabled:cursor-not-allowed disabled:text-[#8d9c96]"
          aria-label={`${task.name} notu`}
        />
      </td>
    </tr>
  );
}
