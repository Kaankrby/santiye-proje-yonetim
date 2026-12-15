import type { TaskImport } from './plan-import';

export type ScheduledTask = {
  task: TaskImport;
  plannedStart: string | null;
  plannedEnd: string | null;
  forecastStart: string | null;
  forecastEnd: string | null;
  durationBusinessDays: number | null;
  remainingBusinessDays: number | null;
  varianceDays: number | null;
  delayDays: number;
  isComplete: boolean;
  isLate: boolean;
};

export type ScheduledPhase = {
  name: string;
  order: number;
  tasks: ScheduledTask[];
  plannedStart: string | null;
  plannedEnd: string | null;
  forecastStart: string | null;
  forecastEnd: string | null;
  progress: number | null;
  delayDays: number;
  varianceDays: number | null;
  isLate: boolean;
};

export type ScheduleResult = {
  today: string;
  tasks: ScheduledTask[];
  phases: ScheduledPhase[];
  timelineStart: string | null;
  timelineEnd: string | null;
  todayPosition: number | null;
  plannedFinish: string | null;
  forecastFinish: string | null;
  overallProgress: number | null;
  delayedTaskCount: number;
  remainingTaskCount: number;
};

type DateLike = Date | string;

function toDate(value: DateLike | null | undefined): Date | null {
  if (!value) return null;
  const date =
    value instanceof Date
      ? new Date(value.getTime())
      : new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toIso(value: DateLike | null | undefined): string | null {
  const date = toDate(value);
  return date ? date.toISOString().slice(0, 10) : null;
}

function compareDates(left: string | null, right: string | null): number {
  if (!left || !right) return 0;
  return left.localeCompare(right);
}

function minDate(values: Array<string | null>): string | null {
  const dates = values.filter((value): value is string => Boolean(value));
  return dates.length ? (dates.sort()[0] ?? null) : null;
}

function maxDate(values: Array<string | null>): string | null {
  const dates = values.filter((value): value is string => Boolean(value));
  return dates.length ? (dates.sort().at(-1) ?? null) : null;
}

export function isBusinessDay(value: DateLike): boolean {
  const date = toDate(value);
  if (!date) return false;
  const day = date.getUTCDay();
  return day !== 0 && day !== 6;
}

export function addBusinessDays(value: DateLike, amount: number): string {
  const date = toDate(value) ?? new Date();
  const direction = amount < 0 ? -1 : 1;
  let remaining = Math.abs(Math.trunc(amount));
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + direction);
    if (isBusinessDay(date)) remaining -= 1;
  }
  return date.toISOString().slice(0, 10);
}

export function businessDaysInclusive(
  startValue: DateLike,
  endValue: DateLike,
): number {
  const start = toDate(startValue);
  const end = toDate(endValue);
  if (!start || !end || start > end) return 0;
  const cursor = new Date(start.getTime());
  let count = 0;
  while (cursor <= end) {
    if (isBusinessDay(cursor)) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export function businessDayDifference(
  startValue: DateLike,
  endValue: DateLike,
): number {
  const start = toIso(startValue);
  const end = toIso(endValue);
  if (!start || !end || start === end) return 0;
  if (start < end) {
    return Math.max(0, businessDaysInclusive(start, end) - 1);
  }
  return -Math.max(0, businessDaysInclusive(end, start) - 1);
}

function getToday(value?: string): string {
  const explicit = toIso(value);
  if (explicit) return explicit;
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function finalizeScheduledTask(
  task: TaskImport,
  today: string,
  plannedStart: string | null,
  plannedEnd: string | null,
  forecastStart: string | null,
  forecastEnd: string | null,
  durationBusinessDays: number | null,
  delayDays: number,
  isComplete: boolean,
): ScheduledTask {
  const effectiveForecastEnd =
    !forecastEnd && forecastStart ? forecastStart : forecastEnd;
  const varianceDays =
    plannedEnd && effectiveForecastEnd
      ? businessDayDifference(plannedEnd, effectiveForecastEnd)
      : null;
  const isLate =
    !isComplete &&
    Boolean(
      (plannedEnd && compareDates(today, plannedEnd) > 0) ||
      (varianceDays !== null && varianceDays > 0),
    );
  const remainingBusinessDays =
    !isComplete && effectiveForecastEnd
      ? compareDates(today, effectiveForecastEnd) > 0
        ? 0
        : businessDaysInclusive(
            compareDates(today, forecastStart ?? today) > 0
              ? today
              : (forecastStart ?? today),
            effectiveForecastEnd,
          )
      : 0;

  return {
    task,
    plannedStart,
    plannedEnd,
    forecastStart,
    forecastEnd: effectiveForecastEnd,
    durationBusinessDays,
    remainingBusinessDays,
    varianceDays,
    delayDays,
    isComplete,
    isLate,
  };
}

function scheduledTask(task: TaskImport, today: string): ScheduledTask {
  const plannedStart = toIso(task.startDate);
  const plannedEnd = toIso(task.endDate);
  const actualStart = toIso(task.actualStartDate);
  const actualEnd = toIso(task.actualEndDate);
  const progress = task.progress ?? 0;
  const isComplete = task.status === 'Tamamlandı' || progress >= 100;
  const delayDays = Math.max(0, task.delayDays ?? 0);
  const durationBusinessDays =
    plannedStart && plannedEnd
      ? Math.max(1, businessDaysInclusive(plannedStart, plannedEnd))
      : null;
  const forecastStart = actualStart ?? plannedStart;
  let forecastEnd = actualEnd ?? plannedEnd;

  if (!isComplete && plannedEnd) {
    const duration = durationBusinessDays ?? 1;
    const completedDays = Math.round((duration * progress) / 100);
    const remainingDays = Math.max(1, duration - completedDays);
    const plannedWithDelay = addBusinessDays(plannedEnd, delayDays);
    const projectedFromToday =
      compareDates(today, plannedEnd) > 0
        ? addBusinessDays(today, remainingDays + delayDays - 1)
        : plannedWithDelay;
    forecastEnd = maxDate([plannedWithDelay, projectedFromToday]);
  }

  return finalizeScheduledTask(
    task,
    today,
    plannedStart,
    plannedEnd,
    forecastStart,
    forecastEnd,
    durationBusinessDays,
    delayDays,
    isComplete,
  );
}

function buildPhase(
  name: string,
  order: number,
  tasks: ScheduledTask[],
): ScheduledPhase {
  const progressValues = tasks
    .map((item) => item.task.progress)
    .filter((value): value is number => value !== null);
  const variances = tasks
    .map((item) => item.varianceDays)
    .filter((value): value is number => value !== null);
  const varianceDays = variances.length ? Math.max(...variances) : null;
  return {
    name,
    order,
    tasks,
    plannedStart: minDate(tasks.map((item) => item.plannedStart)),
    plannedEnd: maxDate(tasks.map((item) => item.plannedEnd)),
    forecastStart: minDate(tasks.map((item) => item.forecastStart)),
    forecastEnd: maxDate(tasks.map((item) => item.forecastEnd)),
    progress: progressValues.length
      ? Math.round(
          progressValues.reduce((sum, value) => sum + value, 0) /
            progressValues.length,
        )
      : null,
    delayDays: Math.max(0, varianceDays ?? 0),
    varianceDays,
    isLate: tasks.some((item) => item.isLate),
  };
}

function assembleScheduleResult(
  scheduledTasks: ScheduledTask[],
  today: string,
): ScheduleResult {
  const grouped = new Map<string, { order: number; items: ScheduledTask[] }>();
  scheduledTasks.forEach((item, index) => {
    const existing = grouped.get(item.task.phase);
    if (existing) {
      existing.items.push(item);
      existing.order = Math.min(
        existing.order,
        item.task.phaseOrder ?? Number.MAX_SAFE_INTEGER,
      );
    } else {
      grouped.set(item.task.phase, {
        order: item.task.phaseOrder ?? index,
        items: [item],
      });
    }
  });
  const phases = Array.from(grouped.entries())
    .sort((left, right) => left[1].order - right[1].order)
    .map(([name, group]) => buildPhase(name, group.order, group.items));
  const datedTasks = scheduledTasks.filter(
    (item) => item.plannedStart || item.plannedEnd || item.forecastEnd,
  );
  const rawStart = minDate(
    datedTasks.flatMap((item) => [item.plannedStart, item.forecastStart]),
  );
  const rawEnd = maxDate(
    datedTasks.flatMap((item) => [item.plannedEnd, item.forecastEnd]),
  );
  const timelineStart = rawStart ? minDate([rawStart, today]) : null;
  const timelineEnd = rawEnd ? maxDate([rawEnd, today]) : null;
  const progressValues = scheduledTasks
    .map((item) => item.task.progress)
    .filter((value): value is number => value !== null);

  return {
    today,
    tasks: scheduledTasks,
    phases,
    timelineStart,
    timelineEnd,
    todayPosition:
      timelineStart && timelineEnd
        ? getDateFraction(today, timelineStart, timelineEnd)
        : null,
    plannedFinish: maxDate(scheduledTasks.map((item) => item.plannedEnd)),
    forecastFinish: maxDate(scheduledTasks.map((item) => item.forecastEnd)),
    overallProgress: progressValues.length
      ? Math.round(
          progressValues.reduce((sum, value) => sum + value, 0) /
            progressValues.length,
        )
      : null,
    delayedTaskCount: scheduledTasks.filter((item) => item.isLate).length,
    remainingTaskCount: scheduledTasks.filter((item) => !item.isComplete)
      .length,
  };
}

export function buildScheduleForecast(
  tasks: TaskImport[],
  options: { today?: string } = {},
): ScheduleResult {
  const today = getToday(options.today);
  const initialMap = new Map<string, ScheduledTask>();
  for (const task of tasks) {
    initialMap.set(task.code, scheduledTask(task, today));
  }
  const resolvedMap = new Map<string, ScheduledTask>();
  const visiting = new Set<string>();

  function resolveTask(code: string): ScheduledTask | undefined {
    const cached = resolvedMap.get(code);
    if (cached) return cached;
    const base = initialMap.get(code);
    if (!base) return undefined;
    if (visiting.has(code)) return base;

    visiting.add(code);
    let next = base;
    const actualStart = toIso(base.task.actualStartDate);
    if (
      !base.isComplete &&
      !actualStart &&
      base.plannedStart &&
      base.task.dependencies.length > 0
    ) {
      const depStarts: string[] = [];
      for (const depCode of base.task.dependencies) {
        if (depCode === code || visiting.has(depCode)) continue;
        const pred = resolveTask(depCode);
        if (
          pred?.plannedEnd &&
          pred.forecastEnd &&
          compareDates(base.plannedStart, pred.plannedEnd) > 0
        ) {
          depStarts.push(addBusinessDays(pred.forecastEnd, 1));
        }
      }
      const maxDepStart = maxDate(depStarts);
      if (
        maxDepStart &&
        (!base.forecastStart ||
          compareDates(maxDepStart, base.forecastStart) > 0)
      ) {
        const forecastStart = maxDepStart;
        const span = Math.max(
          0,
          (base.durationBusinessDays ?? 1) - 1 + base.delayDays,
        );
        const depEnd = addBusinessDays(forecastStart, span);
        const forecastEnd = maxDate([base.forecastEnd, depEnd]);
        next = finalizeScheduledTask(
          base.task,
          today,
          base.plannedStart,
          base.plannedEnd,
          forecastStart,
          forecastEnd,
          base.durationBusinessDays,
          base.delayDays,
          base.isComplete,
        );
      }
    }
    visiting.delete(code);
    resolvedMap.set(code, next);
    return next;
  }

  const scheduledTasks = tasks.map(
    (task) => resolveTask(task.code) ?? scheduledTask(task, today),
  );
  return assembleScheduleResult(scheduledTasks, today);
}

export function filterScheduleByTasks(
  schedule: ScheduleResult,
  allowedCodes: Set<string>,
): ScheduleResult {
  const filteredTasks = schedule.tasks.filter((item) =>
    allowedCodes.has(item.task.code),
  );
  return assembleScheduleResult(filteredTasks, schedule.today);
}

export function getDateFraction(
  value: string | null,
  start: string | null,
  end: string | null,
): number | null {
  const current = toDate(value);
  const first = toDate(start);
  const last = toDate(end);
  if (!current || !first || !last || first.getTime() === last.getTime()) {
    return current && first ? 50 : null;
  }
  const fraction =
    ((current.getTime() - first.getTime()) /
      (last.getTime() - first.getTime())) *
    100;
  return Math.max(0, Math.min(100, fraction));
}
