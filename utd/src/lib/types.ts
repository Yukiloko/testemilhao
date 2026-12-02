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
