"use client";

import { useSyncExternalStore } from "react";
import { getAll, putMany } from "./db";
import { checkinKey, indexCheckins } from "./habits";
import type { Checkin, Habit, HabitInput } from "./types";

export interface AppState {
  status: "loading" | "ready" | "error";
  error: string | null;
  habits: Habit[];
  checkins: Checkin[];
  /** Active (non-deleted) check-ins by `${habitId}:${date}`. */
  checkinIndex: ReadonlyMap<string, Checkin>;
}

const EMPTY: AppState = { status: "loading", error: null, habits: [], checkins: [], checkinIndex: new Map() };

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
    const [habits, checkins] = await Promise.all([getAll<Habit>("habits"), getAll<Checkin>("checkins")]);
    setState({ status: "ready", habits, checkins });
  } catch (error) {
    // Without IndexedDB (private mode on some browsers) the app still works, in memory only.
    setState({ status: "ready", error: error instanceof Error ? error.message : String(error) });
  }
}

function persist(store: "habits" | "checkins", rows: object[]) {
  putMany(store, rows).catch((error: unknown) => {
    setState({ error: `Não foi possível salvar no aparelho: ${error instanceof Error ? error.message : String(error)}` });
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

/** Habits that exist (not deleted), in display order. */
export function liveHabits(habits: readonly Habit[]): Habit[] {
  return habits.filter((h) => !h.deletedAt).sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function createHabit(input: HabitInput): Habit {
  const stamp = now();
  const order = Math.max(-1, ...state.habits.map((h) => h.order)) + 1;
  const habit: Habit = { ...input, id: crypto.randomUUID(), createdAt: stamp, updatedAt: stamp, deletedAt: null, order, archived: false };
  setState({ habits: [...state.habits, habit] });
  persist("habits", [habit]);
  return habit;
}

export function updateHabit(id: string, patch: Partial<Omit<Habit, "id" | "createdAt">>) {
  const current = state.habits.find((h) => h.id === id);
  if (!current) return;
  const changed: Habit = { ...current, ...patch, updatedAt: now() };
  setState({ habits: state.habits.map((h) => (h === current ? changed : h)) });
  persist("habits", [changed]);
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

/** Full local backup, used by Ajustes → Exportar. */
export function exportData() {
  return { app: "UTD", version: 1, exportedAt: now(), habits: state.habits, checkins: state.checkins };
}
