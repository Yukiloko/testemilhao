import type { CalendarEvent, EventInput } from "./types";

/** "HH:MM" → minutes since midnight. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function fromMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(total)));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

/** Minutes the event covers on its day: all-day and open-ended events get sensible bounds. */
export function eventSpan(event: Pick<CalendarEvent, "allDay" | "start" | "end">): { start: number; end: number } {
  if (event.allDay || !event.start) return { start: 0, end: 24 * 60 };
  const start = toMinutes(event.start);
  const end = event.end ? toMinutes(event.end) : start + 60;
  return { start, end: Math.max(end, start + 15) };
}

/** All-day events first, then by start time, then by title. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
  const byStart = eventSpan(a).start - eventSpan(b).start;
  return byStart || a.title.localeCompare(b.title, "pt-BR");
}

export function eventsOn(events: readonly CalendarEvent[], date: string): CalendarEvent[] {
  return events.filter((e) => !e.deletedAt && e.date === date).sort(compareEvents);
}

export type EventPhase = "past" | "now" | "next" | "later";

/**
 * Where each timed event of a day stands relative to `nowMinutes`: finished, happening, the next
 * one to come, or later. All-day events are left out. Used to dim past events and highlight the next.
 */
export function eventPhases(events: readonly CalendarEvent[], nowMinutes: number): Map<string, EventPhase> {
  const phases = new Map<string, EventPhase>();
  let nextAssigned = false;
  for (const event of [...events].filter((e) => !e.allDay).sort(compareEvents)) {
    const { start, end } = eventSpan(event);
    if (end <= nowMinutes) phases.set(event.id, "past");
    else if (start <= nowMinutes) phases.set(event.id, "now");
    else if (!nextAssigned) {
      phases.set(event.id, "next");
      nextAssigned = true;
    } else phases.set(event.id, "later");
  }
  return phases;
}

export interface PlacedEvent {
  event: CalendarEvent;
  start: number;
  end: number;
  /** Column inside its group of overlapping events, and how many columns that group needs. */
  column: number;
  columns: number;
}

/**
 * Lays out a day's timed events for a time grid. Overlapping events sit side by side; events
 * that do not overlap anything keep the full width.
 */
export function layoutDay(events: readonly CalendarEvent[]): PlacedEvent[] {
  const timed = events
    .filter((e) => !e.allDay && e.start)
    .map((event) => ({ event, ...eventSpan(event) }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const placed: PlacedEvent[] = [];
  let group: PlacedEvent[] = [];
  let groupEnd = -1;
  let columnEnds: number[] = [];

  const closeGroup = () => {
    const columns = Math.max(1, columnEnds.length);
    for (const p of group) p.columns = columns;
    group = [];
    columnEnds = [];
  };

  for (const item of timed) {
    if (item.start >= groupEnd) {
      closeGroup();
      groupEnd = item.end;
    }
    let column = columnEnds.findIndex((end) => end <= item.start);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(item.end);
    } else {
      columnEnds[column] = item.end;
    }
    const p: PlacedEvent = { ...item, column, columns: 1 };
    group.push(p);
    placed.push(p);
    groupEnd = Math.max(groupEnd, item.end);
  }
  closeGroup();
  return placed;
}

export function formatTimeRange(event: Pick<CalendarEvent, "allDay" | "start" | "end">): string {
  if (event.allDay || !event.start) return "Dia inteiro";
  return event.end ? `${event.start}–${event.end}` : event.start;
}

export const EVENT_TITLE_MAX = 120;

export function validateEvent(input: EventInput): string | null {
  const title = input.title.trim();
  if (!title) return "Dê um nome ao evento.";
  if (title.length > EVENT_TITLE_MAX) return `Use até ${EVENT_TITLE_MAX} caracteres.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return "Escolha a data.";
  if (!input.allDay) {
    if (!input.start) return "Escolha o horário de início.";
    if (input.end && toMinutes(input.end) <= toMinutes(input.start)) return "O fim precisa ser depois do início.";
  }
  return null;
}

/** Default end one hour after the start, capped at 23:59. */
export function defaultEnd(start: string): string {
  return fromMinutes(Math.min(toMinutes(start) + 60, 24 * 60 - 1));
}
