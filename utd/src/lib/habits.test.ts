import { describe, expect, it } from "vitest";
import { addDays, startOfWeek, weekdayOf } from "./dates";
import {
  canEditDay,
  completionRate,
  currentStreak,
  dayProgress,
  describeFrequency,
  indexCheckins,
  isDueOn,
  validateHabitTitle,
} from "./habits";
import type { Checkin, Frequency, Habit } from "./types";

// 2026-12-02 is a Wednesday (quarta-feira).
const TODAY = "2026-12-02";

function habit(frequency: Frequency, overrides: Partial<Habit> = {}): Habit {
  return {
    id: "h1",
    createdAt: "2026-10-01T12:00:00",
    updatedAt: "2026-10-01T12:00:00",
    deletedAt: null,
    title: "Ler",
    icon: "📚",
    color: "indigo",
    frequency,
    target: 1,
    unit: "",
    reminderTime: null,
    order: 0,
    archived: false,
    ...overrides,
  };
}

function checkins(habitId: string, dates: string[], quantity = 1): Checkin[] {
  return dates.map((date) => ({
    id: `${habitId}-${date}`,
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
    habitId,
    date,
    quantity,
    note: "",
  }));
}

describe("dates", () => {
  it("knows the weekday and the Monday the week starts on", () => {
    expect(weekdayOf(TODAY)).toBe(3);
    expect(startOfWeek(TODAY)).toBe("2026-11-30");
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // Sunday belongs to the week before
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("currentStreak — daily", () => {
  const h = habit({ kind: "daily" });

  it("counts consecutive done days, today included", () => {
    const idx = indexCheckins(checkins("h1", ["2026-11-30", "2026-12-01", "2026-12-02"]));
    expect(currentStreak(h, idx, TODAY)).toEqual({ count: 3, unit: "dia" });
  });

  it("does not break while today is still open", () => {
    const idx = indexCheckins(checkins("h1", ["2026-11-30", "2026-12-01"]));
    expect(currentStreak(h, idx, TODAY).count).toBe(2);
  });

  it("breaks on a missed day", () => {
    const idx = indexCheckins(checkins("h1", ["2026-11-29", "2026-12-01"]));
    expect(currentStreak(h, idx, TODAY).count).toBe(1);
  });

  it("only counts a counted habit once the daily target is reached", () => {
    const water = habit({ kind: "daily" }, { target: 8 });
    const idx = indexCheckins([...checkins("h1", ["2026-12-01"], 8), ...checkins("h1", ["2026-11-30"], 5)]);
    expect(currentStreak(water, idx, TODAY).count).toBe(1);
  });

  it("counts days marked before the habit was created", () => {
    const fresh = habit({ kind: "daily" }, { createdAt: "2026-12-02T08:00:00" });
    const idx = indexCheckins(checkins("h1", ["2026-11-30", "2026-12-01", "2026-12-02"]));
    expect(currentStreak(fresh, idx, TODAY).count).toBe(3);
  });

  it("ignores soft-deleted check-ins", () => {
    const rows = checkins("h1", ["2026-12-01"]).map((c) => ({ ...c, deletedAt: "2026-12-01T20:00:00" }));
    expect(currentStreak(h, indexCheckins(rows), TODAY).count).toBe(0);
  });
});

describe("currentStreak — chosen weekdays", () => {
  // Monday, Wednesday, Friday
  const h = habit({ kind: "weekdays", days: [1, 3, 5] });

  it("skips days the habit is not due", () => {
    const idx = indexCheckins(checkins("h1", ["2026-11-25", "2026-11-27", "2026-11-30", "2026-12-02"]));
    expect(currentStreak(h, idx, TODAY).count).toBe(4);
  });

  it("breaks when a due day was missed", () => {
    const idx = indexCheckins(checkins("h1", ["2026-11-25", "2026-11-30"]));
    expect(currentStreak(h, idx, TODAY).count).toBe(1);
  });
});

describe("times per week", () => {
  const h = habit({ kind: "timesPerWeek", times: 3 });

  it("counts weeks that met the quota, the current one once met", () => {
    const idx = indexCheckins(
      checkins("h1", [
        "2026-11-16", "2026-11-18", "2026-11-20", // week of Nov 16: met
        "2026-11-23", "2026-11-24", "2026-11-28", // week of Nov 23: met
        "2026-11-30", // this week: 1 of 3, still open
      ]),
    );
    expect(currentStreak(h, idx, TODAY)).toEqual({ count: 2, unit: "semana" });
  });

  it("stays on today's list until the quota is met on other days", () => {
    const partial = indexCheckins(checkins("h1", ["2026-11-30", "2026-12-01"]));
    expect(isDueOn(h, partial, TODAY)).toBe(true);
    const lastWeekToo = indexCheckins(checkins("h1", ["2026-11-29", "2026-11-30", "2026-12-01"]));
    expect(isDueOn(h, lastWeekToo, "2026-12-03")).toBe(true); // Nov 29 is last week, so only 2 this week
    const full = indexCheckins(checkins("h1", ["2026-11-30", "2026-12-01", "2026-12-02"]));
    expect(isDueOn(h, full, "2026-12-03")).toBe(false);
    expect(isDueOn(h, full, TODAY)).toBe(true); // done today, so it stays visible today
  });
});

describe("isDueOn / dayProgress", () => {
  it("leaves out archived habits and days before the habit existed", () => {
    const idx = indexCheckins([]);
    expect(isDueOn(habit({ kind: "daily" }, { archived: true }), idx, TODAY)).toBe(false);
    expect(isDueOn(habit({ kind: "daily" }, { createdAt: "2026-12-03T08:00:00" }), idx, TODAY)).toBe(false);
  });

  it("counts done and due habits for the day", () => {
    const a = habit({ kind: "daily" }, { id: "a" });
    const b = habit({ kind: "weekdays", days: [3] }, { id: "b" });
    const c = habit({ kind: "weekdays", days: [4] }, { id: "c" });
    const idx = indexCheckins(checkins("a", [TODAY]));
    expect(dayProgress([a, b, c], idx, TODAY)).toEqual({ done: 1, total: 2 });
  });
});

describe("completionRate", () => {
  it("is done over due days in the window", () => {
    const h = habit({ kind: "daily" }, { createdAt: "2026-11-29T09:00:00" });
    const idx = indexCheckins(checkins("h1", ["2026-11-29", "2026-12-01"]));
    expect(completionRate(h, idx, TODAY)).toBe(0.5);
  });
});

describe("helpers", () => {
  it("describes frequencies in Portuguese", () => {
    expect(describeFrequency({ frequency: { kind: "daily" } })).toBe("Todo dia");
    expect(describeFrequency({ frequency: { kind: "weekdays", days: [1, 2, 3, 4, 5] } })).toBe("Dias úteis");
    expect(describeFrequency({ frequency: { kind: "weekdays", days: [0, 1] } })).toBe("Seg, Dom");
    expect(describeFrequency({ frequency: { kind: "timesPerWeek", times: 3 } })).toBe("3x por semana");
  });

  it("allows marking up to 7 days back", () => {
    expect(canEditDay("2026-11-25", TODAY)).toBe(true);
    expect(canEditDay("2026-11-24", TODAY)).toBe(false);
    expect(canEditDay("2026-12-03", TODAY)).toBe(false);
  });

  it("validates the title", () => {
    expect(validateHabitTitle("  ")).not.toBeNull();
    expect(validateHabitTitle("x".repeat(41))).not.toBeNull();
    expect(validateHabitTitle("Beber água")).toBeNull();
  });
});
