/** Weekday number as returned by Date#getDay(): 0 = domingo … 6 = sábado. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Frequency =
  | { kind: "daily" }
  | { kind: "weekdays"; days: Weekday[] }
  | { kind: "timesPerWeek"; times: number };

/** Every synced row carries these, so an offline-first sync can push rows changed since the last sync. */
export interface SyncFields {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Soft delete: the row stays so the deletion can be synced to other devices. */
  deletedAt: string | null;
}

export interface Habit extends SyncFields {
  title: string;
  icon: string;
  color: HabitColor;
  frequency: Frequency;
  /** Daily target. 1 = a simple yes/no habit; more = a counted habit (8 copos). */
  target: number;
  unit: string;
  /** "HH:MM" local time, or null for no reminder. */
  reminderTime: string | null;
  order: number;
  archived: boolean;
}

export interface Checkin extends SyncFields {
  habitId: string;
  /** Local calendar day, "YYYY-MM-DD". */
  date: string;
  quantity: number;
  note: string;
}

export const HABIT_COLORS = ["indigo", "teal", "green", "amber", "orange", "rose", "violet", "sky"] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

export type HabitInput = Pick<Habit, "title" | "icon" | "color" | "frequency" | "target" | "unit" | "reminderTime">;

/** How a recurring task repeats. Month/year rules keep the anchor day so "dia 31" does not drift. */
export type Recurrence =
  | { kind: "daily" }
  | { kind: "weekdays"; days: Weekday[] }
  | { kind: "monthly"; day: number }
  | { kind: "yearly"; month: number; day: number };

export const LIST_COLORS = HABIT_COLORS;
export type ListColor = HabitColor;

export interface TaskList extends SyncFields {
  name: string;
  color: ListColor;
  order: number;
}

export interface Task extends SyncFields {
  title: string;
  /** null = Entrada (inbox). */
  listId: string | null;
  /** Local day "YYYY-MM-DD", or null for no date. A recurring task always has one. */
  dueDate: string | null;
  recurrence: Recurrence | null;
  /** Set when a one-off task is done. Recurring tasks move their due date instead. */
  completedAt: string | null;
  /** Last time it was ticked (also for recurring tasks). */
  lastCompletedAt: string | null;
  order: number;
}

export type TaskInput = Pick<Task, "title" | "listId" | "dueDate" | "recurrence">;

export interface CalendarEvent extends SyncFields {
  title: string;
  /** Local day "YYYY-MM-DD". Events start and end on the same day in the MVP. */
  date: string;
  allDay: boolean;
  /** "HH:MM" local time; null when allDay. */
  start: string | null;
  end: string | null;
  location: string;
}

export type EventInput = Pick<CalendarEvent, "title" | "date" | "allDay" | "start" | "end" | "location">;
