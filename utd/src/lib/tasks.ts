import { addDays, daysBetween, formatLongDate, fromDateKey, toDateKey, WEEK_ORDER, WEEKDAY_SHORT, weekdayOf } from "./dates";
import type { Recurrence, Task, Weekday } from "./types";

const WEEKDAY_FULL = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** The day `day` of a month, clamped to the month's last day (31 → 30 in abril, 28/29 in fevereiro). */
function clampedDate(year: number, month0: number, day: number): string {
  return toDateKey(new Date(year, month0, Math.min(day, daysInMonth(year, month0)), 12));
}

/** First date strictly after `after` on which the recurrence falls. */
export function nextOccurrence(rule: Recurrence, after: string): string {
  switch (rule.kind) {
    case "daily":
      return addDays(after, 1);
    case "weekdays": {
      if (rule.days.length === 0) return addDays(after, 1);
      for (let i = 1; i <= 7; i++) {
        const day = addDays(after, i);
        if (rule.days.includes(weekdayOf(day))) return day;
      }
      return addDays(after, 7);
    }
    case "monthly": {
      const base = fromDateKey(after);
      for (let m = 0; m <= 12; m++) {
        const candidate = clampedDate(base.getFullYear(), base.getMonth() + m, rule.day);
        if (candidate > after) return candidate;
      }
      return addDays(after, 28);
    }
    case "yearly": {
      const year = fromDateKey(after).getFullYear();
      for (let y = 0; y <= 1; y++) {
        const candidate = clampedDate(year + y, rule.month - 1, rule.day);
        if (candidate > after) return candidate;
      }
      return clampedDate(year + 1, rule.month - 1, rule.day);
    }
  }
}

/** Whether `date` is one of the recurrence's days. */
export function fallsOn(rule: Recurrence, date: string): boolean {
  return nextOccurrence(rule, addDays(date, -1)) === date;
}

/** A recurrence anchored on a date, as offered when the user picks "Todo mês" or "Todo ano". */
export function recurrenceFor(kind: Recurrence["kind"], anchor: string, days?: Weekday[]): Recurrence {
  const date = fromDateKey(anchor);
  if (kind === "daily") return { kind };
  if (kind === "weekdays") return { kind, days: days && days.length > 0 ? days : [weekdayOf(anchor)] };
  if (kind === "monthly") return { kind, day: date.getDate() };
  return { kind, month: date.getMonth() + 1, day: date.getDate() };
}

export function describeRecurrence(rule: Recurrence): string {
  switch (rule.kind) {
    case "daily":
      return "Todo dia";
    case "weekdays": {
      if (rule.days.length === 7) return "Todo dia";
      const workdays: Weekday[] = [1, 2, 3, 4, 5];
      if (rule.days.length === 5 && workdays.every((d) => rule.days.includes(d))) return "Dias úteis";
      if (rule.days.length === 1) return `Toda ${WEEKDAY_FULL[rule.days[0] ?? 0]}`;
      return WEEK_ORDER.filter((d) => rule.days.includes(d))
        .map((d) => WEEKDAY_SHORT[d])
        .join(", ");
    }
    case "monthly":
      return `Todo mês, dia ${rule.day}`;
    case "yearly":
      return `Todo ano, ${rule.day} de ${MONTHS_SHORT[rule.month - 1]}`;
  }
}


/** What ticking a task does: a one-off task is done; a recurring one moves to its next date. */
export function completionPatch(task: Task, today: string, nowIso: string): Pick<Task, "completedAt" | "lastCompletedAt" | "dueDate"> {
  if (task.recurrence) {
    // Counting from the later of the due date and today: an overdue daily task ticked today comes
    // back tomorrow, and a weekly task ticked early still moves a whole week.
    const from = task.dueDate && task.dueDate > today ? task.dueDate : today;
    return { completedAt: null, lastCompletedAt: nowIso, dueDate: nextOccurrence(task.recurrence, from) };
  }
  return { completedAt: nowIso, lastCompletedAt: nowIso, dueDate: task.dueDate };
}

export function isOpen(task: Task): boolean {
  return !task.deletedAt && !task.completedAt;
}

export type Bucket = "overdue" | "today" | "tomorrow" | "week" | "later" | "nodate";

export function bucketOf(task: Pick<Task, "dueDate">, today: string): Bucket {
  if (!task.dueDate) return "nodate";
  const diff = daysBetween(today, task.dueDate);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff < 7) return "week";
  return "later";
}

/** Open tasks first by date (no date last), then by manual order and creation. */
export function compareTasks(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return a.order - b.order || a.createdAt.localeCompare(b.createdAt);
}

export interface TaskSection {
  key: string;
  title: string;
  tasks: Task[];
}

/**
 * Open tasks grouped for a list view: Atrasadas, Hoje, Amanhã, each of the next days by name,
 * Mais tarde, Sem data.
 */
export function groupByDate(tasks: readonly Task[], today: string): TaskSection[] {
  const sections = new Map<string, TaskSection>();
  const add = (key: string, title: string, task: Task) => {
    let section = sections.get(key);
    if (!section) {
      section = { key, title, tasks: [] };
      sections.set(key, section);
    }
    section.tasks.push(task);
  };
  for (const task of [...tasks].filter(isOpen).sort(compareTasks)) {
    const bucket = bucketOf(task, today);
    if (bucket === "overdue") add("overdue", "Atrasadas", task);
    else if (bucket === "today") add("today", "Hoje", task);
    else if (bucket === "tomorrow") add("tomorrow", "Amanhã", task);
    else if (bucket === "week" && task.dueDate) add(task.dueDate, capitalize(formatLongDate(task.dueDate)), task);
    else if (bucket === "later") add("later", "Mais tarde", task);
    else add("nodate", "Sem data", task);
  }
  return [...sections.values()];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Short label for a due date next to a task: "Hoje", "Amanhã", "Ontem", "sex, 5 dez". */
export function formatDue(date: string, today: string): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff === -1) return "Ontem";
  const d = fromDateKey(date);
  const label = `${WEEKDAY_SHORT[d.getDay()]?.toLowerCase()}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return d.getFullYear() === fromDateKey(today).getFullYear() ? label : `${label} ${d.getFullYear()}`;
}

export const TASK_TITLE_MAX = 200;

export function validateTaskTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return "Escreva a tarefa.";
  if (trimmed.length > TASK_TITLE_MAX) return `Use até ${TASK_TITLE_MAX} caracteres.`;
  return null;
}
