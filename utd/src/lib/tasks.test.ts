import { describe, expect, it } from "vitest";
import { bucketOf, completionPatch, describeRecurrence, fallsOn, formatDue, groupByDate, nextOccurrence, recurrenceFor } from "./tasks";
import type { Task } from "./types";

// 2026-12-02 is a Wednesday.
const TODAY = "2026-12-02";
const NOW = "2026-12-02T15:00:00.000Z";

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: overrides.title ?? "t",
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
    deletedAt: null,
    title: "Tarefa",
    listId: null,
    dueDate: null,
    recurrence: null,
    completedAt: null,
    lastCompletedAt: null,
    order: 0,
    ...overrides,
  };
}

describe("nextOccurrence", () => {
  it("daily is the next day", () => {
    expect(nextOccurrence({ kind: "daily" }, "2026-12-31")).toBe("2027-01-01");
  });

  it("weekdays finds the next chosen weekday", () => {
    const monWedFri = { kind: "weekdays" as const, days: [1, 3, 5] as (1 | 3 | 5)[] };
    expect(nextOccurrence(monWedFri, TODAY)).toBe("2026-12-04"); // Wed → Fri
    expect(nextOccurrence(monWedFri, "2026-12-04")).toBe("2026-12-07"); // Fri → Mon
    expect(nextOccurrence({ kind: "weekdays", days: [3] }, TODAY)).toBe("2026-12-09"); // a week later
  });

  it("monthly keeps the anchor day and clamps short months", () => {
    const day31 = { kind: "monthly" as const, day: 31 };
    expect(nextOccurrence(day31, "2027-01-31")).toBe("2027-02-28");
    expect(nextOccurrence(day31, "2027-02-28")).toBe("2027-03-31");
    expect(nextOccurrence({ kind: "monthly", day: 10 }, "2026-12-02")).toBe("2026-12-10");
    expect(nextOccurrence({ kind: "monthly", day: 10 }, "2026-12-10")).toBe("2027-01-10");
  });

  it("yearly handles 29 de fevereiro", () => {
    expect(nextOccurrence({ kind: "yearly", month: 2, day: 29 }, "2027-01-01")).toBe("2027-02-28");
    expect(nextOccurrence({ kind: "yearly", month: 2, day: 29 }, "2027-12-01")).toBe("2028-02-29");
    expect(nextOccurrence({ kind: "yearly", month: 12, day: 25 }, TODAY)).toBe("2026-12-25");
  });

  it("fallsOn matches the rule's days", () => {
    expect(fallsOn({ kind: "weekdays", days: [3] }, TODAY)).toBe(true);
    expect(fallsOn({ kind: "weekdays", days: [4] }, TODAY)).toBe(false);
  });
});

describe("completionPatch", () => {
  it("finishes a one-off task", () => {
    expect(completionPatch(task({ dueDate: TODAY }), TODAY, NOW)).toEqual({ completedAt: NOW, lastCompletedAt: NOW, dueDate: TODAY });
  });

  it("moves a recurring task due today to its next date", () => {
    const t = task({ dueDate: TODAY, recurrence: { kind: "daily" } });
    expect(completionPatch(t, TODAY, NOW)).toEqual({ completedAt: null, lastCompletedAt: NOW, dueDate: "2026-12-03" });
  });

  it("an overdue recurring task comes back after today, not in the past", () => {
    const t = task({ dueDate: "2026-11-28", recurrence: { kind: "daily" } });
    expect(completionPatch(t, TODAY, NOW).dueDate).toBe("2026-12-03");
  });

  it("a weekly task ticked early still moves a whole cycle", () => {
    const t = task({ dueDate: "2026-12-04", recurrence: { kind: "weekdays", days: [5] } });
    expect(completionPatch(t, TODAY, NOW).dueDate).toBe("2026-12-11");
  });
});

describe("grouping and labels", () => {
  it("puts tasks in date buckets", () => {
    expect(bucketOf({ dueDate: "2026-12-01" }, TODAY)).toBe("overdue");
    expect(bucketOf({ dueDate: TODAY }, TODAY)).toBe("today");
    expect(bucketOf({ dueDate: "2026-12-03" }, TODAY)).toBe("tomorrow");
    expect(bucketOf({ dueDate: "2026-12-08" }, TODAY)).toBe("week");
    expect(bucketOf({ dueDate: "2026-12-09" }, TODAY)).toBe("later");
    expect(bucketOf({ dueDate: null }, TODAY)).toBe("nodate");
  });

  it("groups open tasks in reading order and leaves done ones out", () => {
    const sections = groupByDate(
      [
        task({ title: "sem data" }),
        task({ title: "sexta", dueDate: "2026-12-04" }),
        task({ title: "atrasada", dueDate: "2026-11-30" }),
        task({ title: "hoje", dueDate: TODAY }),
        task({ title: "feita", dueDate: TODAY, completedAt: NOW }),
      ],
      TODAY,
    );
    expect(sections.map((s) => s.title)).toEqual(["Atrasadas", "Hoje", "Sexta-feira, 4 de dezembro", "Sem data"]);
    expect(sections.flatMap((s) => s.tasks.map((t) => t.title))).toEqual(["atrasada", "hoje", "sexta", "sem data"]);
  });

  it("formats due dates", () => {
    expect(formatDue(TODAY, TODAY)).toBe("Hoje");
    expect(formatDue("2026-12-03", TODAY)).toBe("Amanhã");
    expect(formatDue("2026-12-01", TODAY)).toBe("Ontem");
    expect(formatDue("2026-12-04", TODAY)).toBe("sex, 4 dez");
    expect(formatDue("2027-01-15", TODAY)).toBe("sex, 15 jan 2027");
  });

  it("describes recurrences", () => {
    expect(describeRecurrence(recurrenceFor("monthly", "2026-12-10"))).toBe("Todo mês, dia 10");
    expect(describeRecurrence(recurrenceFor("yearly", "2026-12-25"))).toBe("Todo ano, 25 de dez");
    expect(describeRecurrence(recurrenceFor("weekdays", TODAY))).toBe("Toda quarta");
    expect(describeRecurrence({ kind: "weekdays", days: [1, 2, 3, 4, 5] })).toBe("Dias úteis");
  });
});
