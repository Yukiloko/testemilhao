import { describe, expect, it } from "vitest";
import { defaultEnd, eventPhases, eventsOn, formatTimeRange, layoutDay, validateEvent } from "./events";
import type { CalendarEvent } from "./types";

function ev(id: string, start: string | null, end: string | null, overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
    title: id,
    date: "2026-12-02",
    allDay: start === null,
    start,
    end,
    location: "",
    ...overrides,
  };
}

describe("eventsOn", () => {
  it("lists the day's events, all-day first, then by start", () => {
    const list = eventsOn(
      [ev("almoço", "12:00", "13:00"), ev("feriado", null, null), ev("reunião", "09:00", "10:00"), ev("outro dia", "08:00", "09:00", { date: "2026-12-03" }), ev("apagado", "07:00", "08:00", { deletedAt: "x" })],
      "2026-12-02",
    );
    expect(list.map((e) => e.id)).toEqual(["feriado", "reunião", "almoço"]);
  });
});

describe("eventPhases", () => {
  it("marks past, current, the next one, and later ones", () => {
    const phases = eventPhases([ev("a", "08:00", "09:00"), ev("b", "09:30", "11:00"), ev("c", "14:00", "15:00"), ev("d", "16:00", "17:00"), ev("dia", null, null)], 10 * 60);
    expect(Object.fromEntries(phases)).toEqual({ a: "past", b: "now", c: "next", d: "later" });
  });
});

describe("layoutDay", () => {
  it("keeps full width for events that do not overlap", () => {
    const placed = layoutDay([ev("a", "08:00", "09:00"), ev("b", "09:00", "10:00")]);
    expect(placed.map((p) => [p.event.id, p.column, p.columns])).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ]);
  });

  it("puts overlapping events side by side and reuses free columns", () => {
    const placed = layoutDay([ev("a", "09:00", "11:00"), ev("b", "09:30", "10:00"), ev("c", "10:15", "10:45"), ev("d", "13:00", "14:00")]);
    const byId = Object.fromEntries(placed.map((p) => [p.event.id, [p.column, p.columns]]));
    expect(byId).toEqual({ a: [0, 2], b: [1, 2], c: [1, 2], d: [0, 1] });
  });

  it("gives an event without an end one hour and skips all-day events", () => {
    const placed = layoutDay([ev("a", "08:00", null), ev("dia", null, null)]);
    expect(placed).toHaveLength(1);
    expect([placed[0]?.start, placed[0]?.end]).toEqual([480, 540]);
  });
});

describe("helpers", () => {
  it("formats time ranges", () => {
    expect(formatTimeRange(ev("a", "09:00", "10:30"))).toBe("09:00–10:30");
    expect(formatTimeRange(ev("a", null, null))).toBe("Dia inteiro");
  });

  it("validates events", () => {
    const base = { title: "Dentista", date: "2026-12-02", allDay: false, start: "10:00", end: "11:00", location: "" };
    expect(validateEvent(base)).toBeNull();
    expect(validateEvent({ ...base, title: " " })).not.toBeNull();
    expect(validateEvent({ ...base, end: "09:00" })).toBe("O fim precisa ser depois do início.");
    expect(validateEvent({ ...base, start: null })).not.toBeNull();
    expect(validateEvent({ ...base, allDay: true, start: null, end: null })).toBeNull();
  });

  it("defaults the end one hour later, within the day", () => {
    expect(defaultEnd("09:30")).toBe("10:30");
    expect(defaultEnd("23:30")).toBe("23:59");
  });
});
