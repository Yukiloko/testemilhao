import { addDays, daysBetween, startOfWeek, toDateKey, weekdayOf, WEEK_ORDER, WEEKDAY_SHORT } from "./dates";
import type { Checkin, Habit, Weekday } from "./types";

/** Lookup of check-ins by `${habitId}:${date}`. Deleted check-ins must be left out. */
export type CheckinIndex = ReadonlyMap<string, Checkin>;

export function checkinKey(habitId: string, date: string): string {
  return `${habitId}:${date}`;
}

export function indexCheckins(checkins: Iterable<Checkin>): Map<string, Checkin> {
  const index = new Map<string, Checkin>();
  for (const c of checkins) if (!c.deletedAt) index.set(checkinKey(c.habitId, c.date), c);
  return index;
}

export function quantityOn(index: CheckinIndex, habitId: string, date: string): number {
  return index.get(checkinKey(habitId, date))?.quantity ?? 0;
}

export function isDoneOn(habit: Habit, index: CheckinIndex, date: string): boolean {
  return quantityOn(index, habit.id, date) >= habit.target;
}

function createdDay(habit: Habit): string {
  return toDateKey(new Date(habit.createdAt));
}

/** Completed days in the Monday-based week of `date`, optionally ignoring `date` itself. */
export function weekCount(habit: Habit, index: CheckinIndex, date: string, excludeDate = false): number {
  const start = startOfWeek(date);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    if (excludeDate && day === date) continue;
    if (isDoneOn(habit, index, day)) count++;
  }
  return count;
}

/** Whether the habit is due on a fixed day (daily / chosen weekdays). */
function isFixedDay(habit: Habit, date: string): boolean {
  const f = habit.frequency;
  if (f.kind === "daily") return true;
  if (f.kind === "weekdays") return f.days.includes(weekdayOf(date));
  return false;
}

/**
 * Whether the habit belongs on the list for `date`. A "X vezes por semana" habit shows every day
 * until the week's quota is met by other days; it stays if it was done that day.
 */
export function isDueOn(habit: Habit, index: CheckinIndex, date: string): boolean {
  if (habit.archived || habit.deletedAt) return false;
  if (date < createdDay(habit)) return false;
  const f = habit.frequency;
  if (f.kind === "timesPerWeek") {
    return isDoneOn(habit, index, date) || weekCount(habit, index, date, true) < f.times;
  }
  return isFixedDay(habit, date);
}

export interface Streak {
  count: number;
  unit: "dia" | "semana";
}

const MAX_LOOKBACK_DAYS = 3660;

/**
 * Current streak. Daily/weekday habits count consecutive due days that were done; days the habit
 * is not due never break it, and today only counts once done (an open today does not break it).
 * "X vezes por semana" habits count consecutive weeks that met the quota, the current week included
 * once met.
 */
export function currentStreak(habit: Habit, index: CheckinIndex, today: string): Streak {
  const f = habit.frequency;

  if (f.kind === "timesPerWeek") {
    let count = 0;
    let week = startOfWeek(today);
    if (weekCount(habit, index, week) >= f.times) count++;
    week = addDays(week, -7);
    for (let i = 0; i < MAX_LOOKBACK_DAYS / 7; i++) {
      if (weekCount(habit, index, week) < f.times) break;
      count++;
      week = addDays(week, -7);
    }
    return { count, unit: "semana" };
  }

  let count = 0;
  if (isFixedDay(habit, today) && isDoneOn(habit, index, today)) count++;
  let day = addDays(today, -1);
  // No creation-date cut-off: days marked before the habit was created (backfill) still count,
  // and the first due day that was not done ends the streak anyway.
  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    if (isFixedDay(habit, day)) {
      if (!isDoneOn(habit, index, day)) break;
      count++;
    }
    day = addDays(day, -1);
  }
  return { count, unit: "dia" };
}

export function formatStreak(streak: Streak): string {
  const plural = streak.count === 1 ? "" : "s";
  return `${streak.count} ${streak.unit}${plural}`;
}

/** Share of due days done over the last `days` days (today included), from the habit's creation. */
export function completionRate(habit: Habit, index: CheckinIndex, today: string, days = 30): number | null {
  const created = createdDay(habit);
  const f = habit.frequency;
  if (f.kind === "timesPerWeek") {
    let done = 0;
    const first = addDays(today, -(days - 1));
    for (let i = 0; i < days; i++) {
      const day = addDays(first, i);
      if (day < created) continue;
      if (isDoneOn(habit, index, day)) done++;
    }
    const span = Math.min(days, daysBetween(created, today) + 1);
    const expected = (span / 7) * f.times;
    return expected > 0 ? Math.min(1, done / expected) : null;
  }
  let due = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(today, -i);
    if (day < created) break;
    if (!isFixedDay(habit, day)) continue;
    due++;
    if (isDoneOn(habit, index, day)) done++;
  }
  return due > 0 ? done / due : null;
}

export interface DayProgress {
  done: number;
  total: number;
}

export function dayProgress(habits: readonly Habit[], index: CheckinIndex, date: string): DayProgress {
  let done = 0;
  let total = 0;
  for (const habit of habits) {
    if (!isDueOn(habit, index, date)) continue;
    total++;
    if (isDoneOn(habit, index, date)) done++;
  }
  return { done, total };
}

export function describeFrequency(habit: Pick<Habit, "frequency">): string {
  const f = habit.frequency;
  if (f.kind === "daily") return "Todo dia";
  if (f.kind === "timesPerWeek") return `${f.times}x por semana`;
  if (f.days.length === 7) return "Todo dia";
  const workdays: Weekday[] = [1, 2, 3, 4, 5];
  if (f.days.length === 5 && workdays.every((d) => f.days.includes(d))) return "Dias úteis";
  return WEEK_ORDER.filter((d) => f.days.includes(d))
    .map((d) => WEEKDAY_SHORT[d])
    .join(", ");
}

/** How far back a day can still be marked, per the spec (7 days). */
export const BACKFILL_DAYS = 7;

export function canEditDay(date: string, today: string): boolean {
  const diff = daysBetween(date, today);
  return diff >= 0 && diff <= BACKFILL_DAYS;
}

export const TITLE_MAX = 40;

export function validateHabitTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return "Dê um nome ao hábito.";
  if (trimmed.length > TITLE_MAX) return `Use até ${TITLE_MAX} caracteres.`;
  return null;
}
