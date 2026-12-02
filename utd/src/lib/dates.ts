import type { Weekday } from "./types";

/**
 * Calendar days are handled as local "YYYY-MM-DD" keys, never as UTC timestamps:
 * a habit done at 23:30 belongs to that local day wherever the user is.
 */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  // Noon avoids any daylight-saving edge pushing the date into the previous day.
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
}

export function addDays(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function weekdayOf(key: string): Weekday {
  return fromDateKey(key).getDay() as Weekday;
}

/** Weeks start on Monday (segunda-feira). */
export function startOfWeek(key: string): string {
  const offset = (weekdayOf(key) + 6) % 7;
  return addDays(key, -offset);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / 86_400_000);
}

const WEEKDAY_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "terça-feira, 2 de dezembro" */
export function formatLongDate(key: string): string {
  const date = fromDateKey(key);
  return `${WEEKDAY_LONG[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

/** Monday-first order used in pickers and calendars. */
export const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
