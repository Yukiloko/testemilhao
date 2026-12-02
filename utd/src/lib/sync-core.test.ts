import { describe, expect, it } from "vitest";
import { remoteWins, SyncEngine, type LocalStore, type RemoteRecord, type RemoteStore, type SyncKind, type SyncRow, type SyncStateStore } from "./sync-core";

interface Row extends SyncRow {
  title: string;
}

/** In-memory stand-in for the Supabase `records` table, with the same trigger rules. */
class FakeServer implements RemoteStore {
  rows = new Map<string, RemoteRecord>();
  private clock = 0;
  failNext = false;

  async upsert(batch: { kind: SyncKind; row: SyncRow }[]) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("network down");
    }
    for (const { kind, row } of batch) {
      const key = `${kind}:${row.id}`;
      const existing = this.rows.get(key);
      if (existing && row.updatedAt < existing.data.updatedAt) continue; // older edit never wins
      this.clock++;
      this.rows.set(key, { kind, id: row.id, data: structuredClone(row), serverUpdatedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, this.clock)).toISOString() });
    }
  }

  async pullSince(since: string | null, limit: number) {
    return [...this.rows.values()]
      .filter((r) => since === null || r.serverUpdatedAt > since)
      .sort((a, b) => a.serverUpdatedAt.localeCompare(b.serverUpdatedAt))
      .slice(0, limit)
      .map((r) => structuredClone(r));
  }
}

class Device implements LocalStore, SyncStateStore {
  data = new Map<SyncKind, Row[]>();
  outbox = new Set<string>();
  cursor: string | null = null;
  engine: SyncEngine;

  constructor(server: RemoteStore) {
    this.engine = new SyncEngine(this, server, this);
  }

  rows(kind: SyncKind) {
    return this.data.get(kind) ?? [];
  }
  applyRemote(kind: SyncKind, rows: SyncRow[]) {
    const list = [...this.rows(kind)];
    for (const row of rows as Row[]) {
      const i = list.findIndex((r) => r.id === row.id);
      if (i >= 0) list[i] = row;
      else list.push(row);
    }
    this.data.set(kind, list);
  }
  getOutbox() {
    return new Set(this.outbox);
  }
  setOutbox(keys: Set<string>) {
    this.outbox = new Set(keys);
  }
  getCursor() {
    return this.cursor;
  }
  setCursor(c: string | null) {
    this.cursor = c;
  }

  /** A local edit, as the app's store does it. */
  write(kind: SyncKind, row: Row) {
    this.applyRemote(kind, [row]);
    this.engine.markDirty(kind, [row.id]);
  }
  get(kind: SyncKind, id: string) {
    return this.rows(kind).find((r) => r.id === id);
  }
}

const row = (id: string, title: string, updatedAt: string, deletedAt: string | null = null): Row => ({ id, title, updatedAt, deletedAt });

describe("remoteWins", () => {
  it("takes the later edit; on a tie keeps a dirty local row", () => {
    expect(remoteWins(undefined, row("a", "x", "2026-01-01T10:00:00Z"), false)).toBe(true);
    expect(remoteWins(row("a", "x", "2026-01-01T10:00:00Z"), row("a", "y", "2026-01-01T11:00:00Z"), true)).toBe(true);
    expect(remoteWins(row("a", "x", "2026-01-01T12:00:00Z"), row("a", "y", "2026-01-01T11:00:00Z"), false)).toBe(false);
    expect(remoteWins(row("a", "x", "2026-01-01T10:00:00Z"), row("a", "y", "2026-01-01T10:00:00Z"), true)).toBe(false);
    expect(remoteWins(row("a", "x", "2026-01-01T10:00:00Z"), row("a", "y", "2026-01-01T10:00:00Z"), false)).toBe(true);
  });
});

describe("SyncEngine — two devices through one server", () => {
  it("a task created on the iPhone shows up on the computer", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    const desk = new Device(server);
    phone.write("tasks", row("t1", "Pagar luz", "2026-12-02T10:00:00Z"));
    await phone.engine.sync();
    expect(phone.outbox.size).toBe(0);
    await desk.engine.sync();
    expect(desk.get("tasks", "t1")?.title).toBe("Pagar luz");
  });

  it("the later edit wins whichever device syncs last", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    const desk = new Device(server);
    phone.write("tasks", row("t1", "v1", "2026-12-02T10:00:00Z"));
    await phone.engine.sync();
    await desk.engine.sync();

    desk.write("tasks", row("t1", "editado no PC (mais novo)", "2026-12-02T12:00:00Z"));
    phone.write("tasks", row("t1", "editado no iPhone (mais velho)", "2026-12-02T11:00:00Z"));
    await desk.engine.sync();
    await phone.engine.sync(); // the phone's older edit is refused by the server, then the newer one comes down
    await desk.engine.sync();

    expect(phone.get("tasks", "t1")?.title).toBe("editado no PC (mais novo)");
    expect(desk.get("tasks", "t1")?.title).toBe("editado no PC (mais novo)");
  });

  it("deletions travel as soft deletes", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    const desk = new Device(server);
    phone.write("events", row("e1", "Dentista", "2026-12-02T10:00:00Z"));
    await phone.engine.sync();
    await desk.engine.sync();
    desk.write("events", row("e1", "Dentista", "2026-12-02T10:05:00Z", "2026-12-02T10:05:00Z"));
    await desk.engine.sync();
    await phone.engine.sync();
    expect(phone.get("events", "e1")?.deletedAt).toBe("2026-12-02T10:05:00Z");
  });

  it("offline edits stay in the outbox until the upload works", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    phone.write("habits", row("h1", "Ler", "2026-12-02T10:00:00Z"));
    server.failNext = true;
    await expect(phone.engine.sync()).rejects.toThrow("network down");
    expect(phone.outbox.has("habits:h1")).toBe(true);
    await phone.engine.sync();
    expect(phone.outbox.size).toBe(0);
    expect(server.rows.has("habits:h1")).toBe(true);
  });

  it("a device with data from before logging in uploads all of it on first sync", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    phone.data.set("lists", [row("l1", "Trabalho", "2026-11-01T10:00:00Z")]);
    phone.data.set("checkins", [row("h1:2026-12-01", "x", "2026-12-01T20:00:00Z")]);
    phone.engine.markAllDirty();
    await phone.engine.sync();
    expect([...server.rows.keys()].sort()).toEqual(["checkins:h1:2026-12-01", "lists:l1"]);
  });

  it("pulls in pages and only fetches what changed since the cursor", async () => {
    const server = new FakeServer();
    const phone = new Device(server);
    const desk = new Device(server);
    for (let i = 0; i < 1203; i++) phone.write("tasks", row(`t${i}`, `tarefa ${i}`, "2026-12-02T10:00:00Z"));
    await phone.engine.sync();
    expect(await desk.engine.pull()).toBe(1203);
    expect(desk.rows("tasks")).toHaveLength(1203);
    // Nothing new: the next pull only re-reads the small overlap window, not everything.
    expect(await desk.engine.pull()).toBeLessThan(1203);
  });
});
