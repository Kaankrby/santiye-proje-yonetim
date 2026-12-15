'use client';

import { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronRight } from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ProgressBar, StatusPill } from '@/components/workspace-primitives';
import {
  asDate,
  formatDate,
  formatDateRange,
  formatMonth,
  formatShortDate,
} from '@/lib/format';
import {
  getDateFraction,
  type ScheduleResult,
  type ScheduledTask,
} from '@/lib/schedule';
import { cn } from '@/lib/utils';

function getTimelineTicks(schedule: ScheduleResult) {
  const start = asDate(schedule.timelineStart);
  const end = asDate(schedule.timelineEnd);
  if (!start || !end) return [];
  const total = Math.max(1, end.getTime() - start.getTime());
  return Array.from({ length: 6 }, (_, index) => {
    const position = (index / 5) * 100;
    const date = new Date(start.getTime() + (total * index) / 5);
    return {
      position,
      label: formatShortDate(date.toISOString().slice(0, 10)),
    };
  });
}

function getBarStyle(
  start: string | null,
  end: string | null,
  schedule: ScheduleResult,
) {
  const left = getDateFraction(
    start,
    schedule.timelineStart,
    schedule.timelineEnd,
  );
  const right = getDateFraction(
    end ?? start,
    schedule.timelineStart,
    schedule.timelineEnd,
  );
  if (left === null || right === null) return undefined;
  return {
    left: `${Math.min(left, right)}%`,
    width: `${Math.max(2, Math.abs(right - left))}%`,
  };
}

export function MainGantt({
  schedule,
  compact = false,
}: {
  schedule: ScheduleResult;
  compact?: boolean;
}) {
  const [phaseFilter, setPhaseFilter] = useState('Tümü');
  const [phaseOverrides, setPhaseOverrides] = useState<Record<string, boolean>>(
    {},
  );
  const [mobileChartMode, setMobileChartMode] = useState<'cards' | 'gantt'>(
    'cards',
  );
  const effectivePhaseFilter =
    phaseFilter === 'Tümü' ||
    schedule.phases.some((phase) => phase.name === phaseFilter)
      ? phaseFilter
      : 'Tümü';
  const phases = schedule.phases.filter(
    (phase) =>
      effectivePhaseFilter === 'Tümü' || phase.name === effectivePhaseFilter,
  );
  const defaultCollapsed =
    effectivePhaseFilter === 'Tümü'
      ? compact || schedule.tasks.length > 40
      : false;
  const allExpanded =
    phases.length > 0 &&
    phases.every((phase) => !(phaseOverrides[phase.name] ?? defaultCollapsed));
  const ticks = getTimelineTicks(schedule);
  const hasTimeline = Boolean(schedule.timelineStart && schedule.timelineEnd);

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
      for (const phase of phases) {
        next[phase.name] = collapseAll;
      }
      return next;
    });
  }

  return (
    <Card className="overflow-hidden border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
      <CardHeader className="gap-3.5 border-b border-[#edf1ef] px-4 py-4 sm:px-5 sm:py-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a6b2b]">
              Ana plan görünümü
            </p>
            <CardTitle className="mt-1 text-[17px] text-[#263d38] sm:text-[18px]">
              Gantt Şeması & İmalat Takip Matrisi
            </CardTitle>
            <CardDescription className="mt-1 max-w-2xl text-xs leading-5">
              Açık çizgi sabit planı, renkli çizgi güncel tahmini gösterir.
              Kırmızı dik çizgi bugündür; tarih ve ilerleme değiştikçe tahmin
              yeniden hesaplanır.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
            <span className="rounded-full border border-[#dbe8e0] bg-[#f4faf6] px-2.5 py-1 text-[#4d806e]">
              {schedule.phases.length} faz
            </span>
            <span
              className={cn(
                'rounded-full border px-2.5 py-1',
                schedule.delayedTaskCount
                  ? 'border-[#f0c9bd] bg-[#fff2ed] text-[#a4543d]'
                  : 'border-[#dbe8e0] bg-[#f4faf6] text-[#4d806e]',
              )}
            >
              {schedule.delayedTaskCount
                ? `${schedule.delayedTaskCount} gecikme`
                : 'Gecikme yok'}
            </span>
            {phases.length > 1 ? (
              <button
                type="button"
                onClick={toggleAllPhases}
                className="min-h-[30px] rounded-full border border-[#d6dfdc] bg-white px-2.5 py-1 text-[#365a50] transition hover:bg-[#f5faf7] sm:min-h-0"
              >
                {allExpanded ? 'Tümünü daralt' : 'Tümünü aç'}
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {/* Mobile: Compact Phase Select + Kart/Yatay Toggle */}
          <div className="flex items-center gap-2 sm:hidden">
            <select
              aria-label="Gantt faz filtresi (mobil)"
              value={effectivePhaseFilter}
              onChange={(event) => setPhaseFilter(event.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold text-[#263d38] outline-none focus:border-[#4b8571]"
            >
              <option value="Tümü">
                Tüm Fazlar ({schedule.phases.length} faz ·{' '}
                {schedule.tasks.length} kalem)
              </option>
              {schedule.phases.map((phase) => (
                <option key={phase.name} value={phase.name}>
                  {phase.name} ({phase.progress ?? 0}%)
                </option>
              ))}
            </select>
            <div className="grid shrink-0 grid-cols-2 rounded-lg bg-[#f3f6f4] p-1">
              <button
                type="button"
                onClick={() => setMobileChartMode('cards')}
                aria-pressed={mobileChartMode === 'cards'}
                className={cn(
                  'rounded-md px-2.5 py-1.5 text-[10px] font-bold transition',
                  mobileChartMode === 'cards'
                    ? 'bg-white text-[#2d6c59] shadow-xs'
                    : 'text-[#6c8079]',
                )}
              >
                Kartlar
              </button>
              <button
                type="button"
                onClick={() => setMobileChartMode('gantt')}
                aria-pressed={mobileChartMode === 'gantt'}
                className={cn(
                  'rounded-md px-2.5 py-1.5 text-[10px] font-bold transition',
                  mobileChartMode === 'gantt'
                    ? 'bg-white text-[#2d6c59] shadow-xs'
                    : 'text-[#6c8079]',
                )}
              >
                Yatay
              </button>
            </div>
          </div>

          {/* Desktop: Pill Phase Filter Strip */}
          <div
            className="hidden w-full flex-wrap items-center gap-1 rounded-lg bg-[#f3f6f4] p-1 sm:flex"
            aria-label="Gantt faz filtresi"
          >
            {['Tümü', ...schedule.phases.map((phase) => phase.name)].map(
              (name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPhaseFilter(name)}
                  aria-pressed={effectivePhaseFilter === name}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap transition',
                    effectivePhaseFilter === name
                      ? 'bg-white text-[#2d6c59] shadow-sm'
                      : 'text-[#7e8f89] hover:text-[#3e6256]',
                  )}
                >
                  {name}
                </button>
              ),
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-[#71827b]">
            <span>
              {schedule.overallProgress === null
                ? 'İlerleme teyit bekliyor'
                : `Genel ilerleme ${schedule.overallProgress}%`}
            </span>
            <span className="text-[#607770]">
              Tahmini bitiş: {formatDate(schedule.forecastFinish)}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {!hasTimeline ? (
          <div className="m-5 rounded-xl border border-dashed border-[#d8e4de] bg-[#fbfdfb] p-6 text-center">
            <CalendarDays className="mx-auto h-7 w-7 text-[#9eb1a8]" />
            <p className="mt-3 text-sm font-semibold text-[#49665c]">
              Gantt için tarih bekleniyor
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#81918b]">
              Excel şablonundaki PLAN sayfasında Başlangıç ve Bitiş alanlarını
              doldurduğunda bu alan otomatik ölçeklenir.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Phase Card Timeline (Zero Horizontal Scroll) */}
            {mobileChartMode === 'cards' ? (
              <div className="divide-y divide-[#edf3ef] md:hidden">
                {phases.map((phase) => {
                  const isCollapsed =
                    phaseOverrides[phase.name] ?? defaultCollapsed;
                  return (
                    <div key={phase.name} className="p-3.5">
                      <button
                        type="button"
                        onClick={() => togglePhase(phase.name)}
                        aria-expanded={!isCollapsed}
                        className="flex w-full items-start gap-2.5 text-left"
                      >
                        <span className="mt-0.5 text-[#5b7e70]">
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold leading-4 text-[#273e38]">
                              {phase.name}
                            </p>
                            <span
                              className={cn(
                                'shrink-0 text-[10px] font-bold',
                                phase.isLate
                                  ? 'text-[#b35e49]'
                                  : 'text-[#39856a]',
                              )}
                            >
                              {phase.progress === null
                                ? '—'
                                : `%${phase.progress}`}
                            </span>
                          </div>
                          <div className="mt-2">
                            <ProgressBar
                              value={phase.progress ?? 0}
                              tone={phase.isLate ? 'gold' : 'green'}
                            />
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#7a8b85]">
                            <span>
                              {phase.tasks.length} kalem ·{' '}
                              {phase.isLate ? 'Gecikiyor' : 'Plan akışında'}
                            </span>
                            <span>
                              {formatDateRange(
                                phase.forecastStart,
                                phase.forecastEnd,
                              )}
                            </span>
                          </div>
                        </div>
                      </button>

                      {!isCollapsed ? (
                        <div className="mt-3 space-y-2 border-l-2 border-[#dfe9e4] pl-3">
                          {phase.tasks.map((scheduled) => (
                            <div
                              key={scheduled.task.code}
                              className="rounded-lg border border-[#e8efec] bg-[#fafcfb] p-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-[#2d443e]">
                                    {scheduled.task.name}
                                  </p>
                                  <p className="mt-0.5 text-[10px] text-[#83948e]">
                                    {scheduled.task.code} ·{' '}
                                    {formatDateRange(
                                      scheduled.forecastStart,
                                      scheduled.forecastEnd,
                                    )}
                                  </p>
                                </div>
                                <StatusPill
                                  label={
                                    scheduled.isLate
                                      ? 'Gecikiyor'
                                      : scheduled.task.status
                                  }
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {phases.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#7f8e8a]">
                    Bu filtrede gösterilecek faz yok.
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Horizontal Timeline Gantt (Always on md+, optional on mobile) */}
            <div
              className={cn(
                'gantt-horizontal',
                mobileChartMode === 'cards' ? 'hidden md:block' : 'block',
              )}
            >
              <div className="phase-gantt-grid phase-gantt-head">
                <div>Faz / imalat</div>
                <div className="phase-gantt-axis">
                  <div className="phase-gantt-month">
                    {formatMonth(schedule.timelineStart)}
                  </div>
                  <div className="phase-gantt-ticks">
                    {ticks.map((tick) => (
                      <span
                        key={`${tick.position}-${tick.label}`}
                        style={{ left: `${tick.position}%` }}
                      >
                        {tick.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-right">Durum</div>
              </div>
              <div className="phase-gantt-list">
                {phases.map((phase) => {
                  const isCollapsed =
                    phaseOverrides[phase.name] ?? defaultCollapsed;
                  const plannedStyle = getBarStyle(
                    phase.plannedStart,
                    phase.plannedEnd,
                    schedule,
                  );
                  const forecastStyle = getBarStyle(
                    phase.forecastStart,
                    phase.forecastEnd,
                    schedule,
                  );
                  return (
                    <div key={phase.name}>
                      <div className="phase-gantt-grid phase-gantt-row">
                        <button
                          type="button"
                          onClick={() => togglePhase(phase.name)}
                          className="phase-gantt-label text-left rounded-md hover:bg-[#edf6f1] focus-visible:outline-2 focus-visible:outline-[#236b58]"
                          aria-expanded={!isCollapsed}
                          aria-label={`${phase.name} fazını ${isCollapsed ? 'aç' : 'daralt'}`}
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                          <span className="min-w-0">
                            <span className="block text-xs font-bold text-[#304640]">
                              {phase.name}
                            </span>
                            <span className="mt-1 block text-[10px] text-[#899792]">
                              {phase.tasks.length} iş kalemi ·{' '}
                              {phase.progress === null
                                ? 'İlerleme teyit bekliyor'
                                : `${phase.progress}% ilerleme`}
                            </span>
                          </span>
                        </button>
                        <div className="phase-gantt-track">
                          <div className="phase-gantt-lines" />
                          {schedule.todayPosition !== null ? (
                            <span
                              className="phase-gantt-today"
                              style={{ left: `${schedule.todayPosition}%` }}
                            >
                              <span>Bugün</span>
                            </span>
                          ) : null}
                          {plannedStyle ? (
                            <div
                              className="phase-gantt-planned"
                              style={plannedStyle}
                            />
                          ) : null}
                          {forecastStyle ? (
                            <div
                              className={cn(
                                'phase-gantt-forecast',
                                phase.isLate && 'phase-gantt-forecast-late',
                              )}
                              style={forecastStyle}
                            />
                          ) : null}
                        </div>
                        <div className="phase-gantt-status">
                          {phase.isLate ? (
                            <span className="gantt-late-label">Gecikiyor</span>
                          ) : (
                            <span className="gantt-on-track-label">
                              Plan akışında
                            </span>
                          )}
                          <strong>
                            {phase.progress === null
                              ? '—'
                              : `${phase.progress}%`}
                          </strong>
                        </div>
                      </div>
                      {!isCollapsed
                        ? phase.tasks.map((scheduled) => (
                            <GanttTaskRow
                              key={scheduled.task.code}
                              scheduled={scheduled}
                              schedule={schedule}
                            />
                          ))
                        : null}
                    </div>
                  );
                })}
                {phases.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#7f8e8a]">
                    Bu filtrede gösterilecek faz yok.
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-4 border-t border-[#edf1ef] px-4 py-3 text-[10px] font-semibold text-[#7d8d88] sm:px-5">
          <span className="inline-flex items-center gap-1.5">
            <i className="gantt-legend-line gantt-legend-plan" /> Sabit plan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="gantt-legend-line gantt-legend-forecast" /> Güncel
            tahmin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="gantt-legend-today" /> Bugün
          </span>
          <span className="ml-auto hidden text-[#9aa7a2] sm:inline">
            Faz satırını daraltıp/açabilirsin
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function GanttTaskRow({
  scheduled,
  schedule,
}: {
  scheduled: ScheduledTask;
  schedule: ScheduleResult;
}) {
  const plannedStyle = getBarStyle(
    scheduled.plannedStart,
    scheduled.plannedEnd,
    schedule,
  );
  const barStyle = getBarStyle(
    scheduled.forecastStart,
    scheduled.forecastEnd,
    schedule,
  );
  return (
    <div className="phase-gantt-grid phase-gantt-row phase-gantt-task-row">
      <div className="phase-gantt-label phase-gantt-task-label">
        <span className="task-dot" />
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-[#435852]">
            {scheduled.task.name}
          </p>
          <p className="mt-1 truncate text-[10px] text-[#9aa6a2]">
            {scheduled.task.code} ·{' '}
            {scheduled.task.owner || 'Sorumlu teyit bekliyor'}
          </p>
        </div>
      </div>
      <div className="phase-gantt-track phase-gantt-task-track">
        <div className="phase-gantt-lines" />
        {schedule.todayPosition !== null ? (
          <span
            className="phase-gantt-today phase-gantt-today-task"
            style={{ left: `${schedule.todayPosition}%` }}
          />
        ) : null}
        {plannedStyle ? (
          <div
            className="phase-gantt-planned phase-gantt-planned-task"
            style={plannedStyle}
          />
        ) : null}
        {barStyle ? (
          <div
            className={cn(
              'phase-gantt-forecast phase-gantt-forecast-task',
              scheduled.isLate && 'phase-gantt-forecast-late',
            )}
            style={barStyle}
          >
            <span>
              {scheduled.task.progress === null
                ? '—'
                : `${scheduled.task.progress}%`}
            </span>
          </div>
        ) : null}
      </div>
      <div className="phase-gantt-status phase-gantt-task-status">
        <StatusPill
          label={scheduled.isLate ? 'Gecikiyor' : scheduled.task.status}
        />
        <span>
          {formatDateRange(scheduled.plannedStart, scheduled.forecastEnd)}
        </span>
      </div>
    </div>
  );
}
