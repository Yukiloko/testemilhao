"use client";

import { useSyncExternalStore } from "react";
import { getAll, putMany, type StoreName } from "./db";
import { checkinKey, indexCheckins } from "./habits";
import { completionPatch } from "./tasks";
import type { CalendarEvent, Checkin, EventInput, Habit, HabitInput, Task, TaskInput, TaskList } from "./types";

export interface AppState {
  status: "loading" | "ready" | "error";
  error: string | null;
  habits: Habit[];
  checkins: Checkin[];
  lists: TaskList[];
  tasks: Task[];
  events: CalendarEvent[];
  /** Active (non-deleted) check-ins by `${habitId}:${date}`. */
  checkinIndex: ReadonlyMap<string, Checkin>;
}

const EMPTY: AppState = { status: "loading", error: null, habits: [], checkins: [], lists: [], tasks: [], events: [], checkinIndex: new Map() };

let state: AppState = EMPTY;
let loadStarted = false;
const listeners = new Set<() => void>();

function setState(next: Partial<AppState>) {
  state = { ...state, ...next };
  if (next.checkins) state.checkinIndex = indexCheckins(state.checkins);
  for (const listener of listeners) listener();
}

async function load() {
  try {
    const [habits, checkins, lists, tasks, events] = await Promise.all([
      getAll<Habit>("habits"),
      getAll<Checkin>("checkins"),
      getAll<TaskList>("lists"),
      getAll<Task>("tasks"),
      getAll<CalendarEvent>("events"),
    ]);
    setState({ status: "ready", habits, checkins, lists, tasks, events });
  } catch (error) {
    // Without IndexedDB (private mode on some browsers) the app still works, in memory only.
    setState({ status: "ready", error: error instanceof Error ? error.message : String(error) });
  }
}

type ChangeListener = (store: StoreName, ids: string[]) => void;
let changeListener: ChangeListener | null = null;

/** Lets the sync layer hear about every local write (it marks the rows dirty and schedules a push). */
export function onLocalChange(listener: ChangeListener | null) {
  changeListener = listener;
}

function writeLocal(store: StoreName, rows: object[]) {
  putMany(store, rows).catch((error: unknown) => {
    setState({ error: `Não foi possível salvar no aparelho: ${error instanceof Error ? error.message : String(error)}` });
  });
}

function persist(store: StoreName, rows: { id: string }[]) {
  writeLocal(store, rows);
  changeListener?.(store, rows.map((r) => r.id));
}

type Collection = "habits" | "checkins" | "lists" | "tasks" | "events";

/** Current rows of a collection (deleted ones included), for the sync layer. */
export function rowsOf(kind: Collection): readonly { id: string; updatedAt: string; deletedAt: string | null }[] {
  return state[kind];
}

/** Rows that came from the server: merged into memory and saved on the device, without being re-sent. */
export function applyRemote(kind: Collection, rows: { id: string }[]) {
  if (rows.length === 0) return;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const current = state[kind] as { id: string }[];
  const merged = current.map((r) => byId.get(r.id) ?? r);
  const known = new Set(current.map((r) => r.id));
  for (const r of rows) if (!known.has(r.id)) merged.push(r);
  setState({ [kind]: merged } as Partial<AppState>);
  writeLocal(kind, rows);
}

/** Resolves once the local data has been loaded from the device. */
export function whenLoaded(): Promise<void> {
  if (state.status !== "loading") return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = subscribe(() => {
      if (state.status !== "loading") {
        unsubscribe();
        resolve();
      }
    });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loadStarted) {
    loadStarted = true;
    void load();
  }
  return () => listeners.delete(listener);
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

function now() {
  return new Date().toISOString();
}

function nextOrder(rows: readonly { order: number }[]) {
  return Math.max(-1, ...rows.map((r) => r.order)) + 1;
}

/** Replaces one row of a collection and saves it. */
function saveRow<K extends "habits" | "lists" | "tasks" | "events">(key: K, row: AppState[K][number]) {
  const rows = state[key] as { id: string }[];
  const exists = rows.some((r) => r.id === row.id);
  setState({ [key]: exists ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row] } as Partial<AppState>);
  persist(key, [row]);
}

/* ---------- Hábitos ---------- */

/** Habits that exist (not deleted), in display order. */
export function liveHabits(habits: readonly Habit[]): Habit[] {
  return habits.filter((h) => !h.deletedAt).sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function createHabit(input: HabitInput): Habit {
  const stamp = now();
  const habit: Habit = { ...input, id: crypto.randomUUID(), createdAt: stamp, updatedAt: stamp, deletedAt: null, order: nextOrder(state.habits), archived: false };
  saveRow("habits", habit);
  return habit;
}

export function updateHabit(id: string, patch: Partial<Omit<Habit, "id" | "createdAt">>) {
  const current = state.habits.find((h) => h.id === id);
  if (current) saveRow("habits", { ...current, ...patch, updatedAt: now() });
}

export function deleteHabit(id: string) {
  updateHabit(id, { deletedAt: now() });
}

/** Sets the day's quantity for a habit; 0 removes the check-in. */
export function setCheckin(habitId: string, date: string, quantity: number) {
  const stamp = now();
  const existing = state.checkins.find((c) => c.habitId === habitId && c.date === date);
  const qty = Math.max(0, Math.round(quantity));
  let row: Checkin;
  if (existing) {
    row = { ...existing, quantity: qty, updatedAt: stamp, deletedAt: qty === 0 ? stamp : null };
  } else {
    if (qty === 0) return;
    // A stable id per habit and day keeps two devices from creating duplicate check-ins.
    row = { id: checkinKey(habitId, date), habitId, date, quantity: qty, note: "", createdAt: stamp, updatedAt: stamp, deletedAt: null };
  }
  setState({ checkins: existing ? state.checkins.map((c) => (c === existing ? row : c)) : [...state.checkins, row] });
  persist("checkins", [row]);
}

/* ---------- Listas ---------- */

export function liveLists(lists: readonly TaskList[]): TaskList[] {
  return lists.filter((l) => !l.deletedAt).sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function createList(name: string, color: TaskList["color"]): TaskList {
  const stamp = now();
  const list: TaskList = { id: crypto.randomUUID(), name: name.trim(), color, order: nextOrder(state.lists), createdAt: stamp, updatedAt: stamp, deletedAt: null };
  saveRow("lists", list);
  return list;
}

export function updateList(id: string, patch: Partial<Pick<TaskList, "name" | "color" | "order">>) {
  const current = state.lists.find((l) => l.id === id);
  if (current) saveRow("lists", { ...current, ...patch, updatedAt: now() });
}

/** Deletes a list; its tasks move to Entrada instead of being lost. */
export function deleteList(id: string) {
  const stamp = now();
  const moved = state.tasks.filter((t) => t.listId === id).map((t) => ({ ...t, listId: null, updatedAt: stamp }));
  if (moved.length > 0) {
    const byId = new Map(moved.map((t) => [t.id, t]));
    setState({ tasks: state.tasks.map((t) => byId.get(t.id) ?? t) });
    persist("tasks", moved);
  }
  const current = state.lists.find((l) => l.id === id);
  if (current) saveRow("lists", { ...current, deletedAt: stamp, updatedAt: stamp });
}

/* ---------- Tarefas ---------- */

export function liveTasks(tasks: readonly Task[]): Task[] {
  return tasks.filter((t) => !t.deletedAt);
}

export function createTask(input: TaskInput): Task {
  const stamp = now();
  const task: Task = {
    ...input,
    title: input.title.trim(),
    id: crypto.randomUUID(),
    completedAt: null,
    lastCompletedAt: null,
    order: nextOrder(state.tasks),
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  };
  saveRow("tasks", task);
  return task;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
  const current = state.tasks.find((t) => t.id === id);
  if (current) saveRow("tasks", { ...current, ...patch, updatedAt: now() });
}

/** Ticks a task. Returns the task as it was, so the caller can offer "Desfazer". */
export function completeTask(id: string, today: string): Task | null {
  const current = state.tasks.find((t) => t.id === id);
  if (!current) return null;
  updateTask(id, completionPatch(current, today, now()));
  return current;
}

export function reopenTask(id: string) {
  updateTask(id, { completedAt: null });
}

/** Puts a task back exactly as it was (used by "Desfazer"). */
export function restoreTask(snapshot: Task) {
  saveRow("tasks", { ...snapshot, updatedAt: now() });
}

export function deleteTask(id: string) {
  updateTask(id, { deletedAt: now() });
}

/* ---------- Agenda ---------- */

export function createEvent(input: EventInput): CalendarEvent {
  const stamp = now();
  const event: CalendarEvent = { ...input, title: input.title.trim(), location: input.location.trim(), id: crypto.randomUUID(), createdAt: stamp, updatedAt: stamp, deletedAt: null };
  saveRow("events", event);
  return event;
}

export function updateEvent(id: string, patch: Partial<EventInput>) {
  const current = state.events.find((e) => e.id === id);
  if (current) saveRow("events", { ...current, ...patch, updatedAt: now() });
}

export function deleteEvent(id: string) {
  const current = state.events.find((e) => e.id === id);
  if (current) saveRow("events", { ...current, deletedAt: now(), updatedAt: now() });
}

/** Full local backup, used by Ajustes → Exportar. */
export function exportData() {
  return { app: "UTD", version: 3, exportedAt: now(), lists: state.lists, tasks: state.tasks, events: state.events, habits: state.habits, checkins: state.checkins };
}
