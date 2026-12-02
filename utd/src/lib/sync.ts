"use client";

import type { RealtimeChannel, Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { applyRemote, onLocalChange, rowsOf, whenLoaded } from "./store";
import { supabase } from "./supabase";
import { outboxKey, SYNC_KINDS, SyncEngine, type RemoteRecord, type RemoteStore, type SyncKind, type SyncRow, type SyncStateStore } from "./sync-core";

export interface SyncStatus {
  phase: "disabled" | "signed-out" | "idle" | "syncing" | "offline" | "error";
  email: string | null;
  lastSyncAt: string | null;
  pending: number;
  error: string | null;
}

let status: SyncStatus = { phase: "disabled", email: null, lastSyncAt: null, pending: 0, error: null };
const listeners = new Set<() => void>();

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  for (const l of listeners) l();
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      startSync();
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

/* ---------- Persistent sync state (per signed-in user) ---------- */

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: sync still works for this visit.
  }
}

// The outbox is kept even while signed out, so edits made offline or logged out are sent later.
let outboxCache: Set<string> | null = null;

function getOutbox(): Set<string> {
  outboxCache ??= new Set(JSON.parse(storageGet("utd-sync-outbox") ?? "[]") as string[]);
  return new Set(outboxCache);
}

function setOutbox(keys: Set<string>) {
  outboxCache = new Set(keys);
  storageSet("utd-sync-outbox", JSON.stringify([...keys]));
}

function stateStore(userId: string): SyncStateStore {
  return {
    getOutbox,
    setOutbox,
    getCursor: () => storageGet(`utd-sync-cursor:${userId}`),
    setCursor: (cursor) => storageSet(`utd-sync-cursor:${userId}`, cursor),
  };
}

/* ---------- Supabase adapter ---------- */

interface RecordRow {
  kind: SyncKind;
  id: string;
  data: SyncRow;
  server_updated_at: string;
}

function remoteStore(userId: string): RemoteStore {
  const db = supabase();
  if (!db) throw new Error("Supabase não configurado.");
  return {
    async upsert(rows) {
      const { error } = await db.from("records").upsert(
        rows.map(({ kind, row }) => ({ user_id: userId, kind, id: row.id, data: row, updated_at: row.updatedAt, deleted_at: row.deletedAt })),
        { onConflict: "user_id,kind,id" },
      );
      if (error) throw new Error(error.message);
    },
    async pullSince(since, limit) {
      let query = db.from("records").select("kind,id,data,server_updated_at").order("server_updated_at", { ascending: true }).limit(limit);
      if (since) query = query.gt("server_updated_at", since);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data as RecordRow[]).map((r): RemoteRecord => ({ kind: r.kind, id: r.id, data: r.data, serverUpdatedAt: r.server_updated_at }));
    },
  };
}

const localStore = {
  rows: (kind: SyncKind) => rowsOf(kind),
  applyRemote: (kind: SyncKind, rows: SyncRow[]) => applyRemote(kind, rows),
};

/* ---------- Controller ---------- */

let started = false;
let engine: SyncEngine | null = null;
let channel: RealtimeChannel | null = null;
let running: Promise<void> | null = null;
let again = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

function friendly(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/records.*(does not exist|schema cache)|relation .*records/i.test(message)) return "A tabela do UTD ainda não existe no Supabase. Rode o arquivo supabase/schema.sql no SQL Editor.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return "Sem conexão com o Supabase.";
  return message;
}

/** Runs one sync; calls made while one is running are folded into a single follow-up run. */
export function syncNow(): Promise<void> {
  if (!engine) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus({ phase: "offline", pending: engine?.pendingCount() ?? 0 });
        return;
      }
      setStatus({ phase: "syncing", error: null });
      try {
        await engine?.sync();
        setStatus({ phase: "idle", lastSyncAt: new Date().toISOString(), pending: engine?.pendingCount() ?? 0, error: null });
      } catch (error) {
        setStatus({ phase: "error", error: friendly(error), pending: engine?.pendingCount() ?? 0 });
        return;
      }
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void syncNow(), 800);
}

async function onSession(session: Session | null) {
  const db = supabase();
  if (channel && db) {
    void db.removeChannel(channel);
    channel = null;
  }
  if (!session || !db) {
    engine = null;
    setStatus({ phase: "signed-out", email: null, pending: 0, error: null });
    return;
  }
  const userId = session.user.id;
  await whenLoaded();
  engine = new SyncEngine(localStore, remoteStore(userId), stateStore(userId));
  // First sync of this device for this account: everything already on the device goes up.
  if (storageGet("utd-sync-user") !== userId) {
    engine.markAllDirty();
    storageSet("utd-sync-user", userId);
  }
  setStatus({ email: session.user.email ?? null, pending: engine.pendingCount() });

  channel = db
    .channel(`records:${userId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "records", filter: `user_id=eq.${userId}` }, (payload) => {
      const row = payload.new as Partial<RecordRow> | undefined;
      if (!row?.kind || !row.id || !row.data || !SYNC_KINDS.includes(row.kind)) return;
      engine?.applyRecords([{ kind: row.kind, id: row.id, data: row.data, serverUpdatedAt: row.server_updated_at ?? "" }]);
    })
    .subscribe();

  await syncNow();
}

/** Starts listening for the session and local changes (once per page load). */
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  const db = supabase();
  if (!db) {
    setStatus({ phase: "disabled" });
    return;
  }
  setStatus({ phase: "signed-out" });

  onLocalChange((store, ids) => {
    const outbox = getOutbox();
    for (const id of ids) outbox.add(outboxKey(store, id));
    setOutbox(outbox);
    setStatus({ pending: outbox.size });
    if (engine) schedulePush();
  });

  db.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "SIGNED_OUT") {
      // Supabase asks not to await other Supabase calls inside this callback.
      setTimeout(() => void onSession(session), 0);
    }
  });

  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
  // Fallback in case a realtime message was missed.
  setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 60_000);
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const db = supabase();
  if (!db) return "Supabase não configurado.";
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) return null;
  if (/Invalid login credentials/i.test(error.message)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(error.message)) return "Confirme o e-mail primeiro: abra o link que o Supabase enviou.";
  return error.message;
}

export async function signUp(email: string, password: string): Promise<{ error: string | null; needsConfirmation: boolean }> {
  const db = supabase();
  if (!db) return { error: "Supabase não configurado.", needsConfirmation: false };
  const { data, error } = await db.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + "/ajustes/" } });
  if (error) {
    if (/signups not allowed|Signups not allowed/i.test(error.message)) return { error: "Novos cadastros estão desativados neste projeto.", needsConfirmation: false };
    if (/at least/i.test(error.message)) return { error: "Use uma senha com pelo menos 6 caracteres.", needsConfirmation: false };
    return { error: error.message, needsConfirmation: false };
  }
  return { error: null, needsConfirmation: !data.session };
}

export async function signOut() {
  await supabase()?.auth.signOut();
}
