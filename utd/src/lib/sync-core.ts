/**
 * Offline-first sync, independent of Supabase so it can be tested with a fake server.
 *
 * - Every local write marks the row dirty (an "outbox" of kind:id keys).
 * - push(): sends dirty rows; the server keeps whichever edit has the later `updatedAt`.
 * - pull(): fetches rows the server stored after the last cursor and merges them locally.
 * - Merge rule (both sides): the later `updatedAt` wins; a dirty local row that is newer than
 *   the remote one is kept and pushed again.
 */

export const SYNC_KINDS = ["lists", "tasks", "events", "habits", "checkins"] as const;
export type SyncKind = (typeof SYNC_KINDS)[number];

export interface SyncRow {
  id: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface RemoteRecord {
  kind: SyncKind;
  id: string;
  data: SyncRow;
  /** Server write time, ISO string; the pull cursor. */
  serverUpdatedAt: string;
}

export interface RemoteStore {
  upsert(rows: { kind: SyncKind; row: SyncRow }[]): Promise<void>;
  /** Rows the server stored strictly after `since` (null = everything), oldest first, at most `limit`. */
  pullSince(since: string | null, limit: number): Promise<RemoteRecord[]>;
}

export interface LocalStore {
  rows(kind: SyncKind): readonly SyncRow[];
  /** Replace/insert rows coming from the server, without marking them dirty. */
  applyRemote(kind: SyncKind, rows: SyncRow[]): void;
}

export function outboxKey(kind: SyncKind, id: string): string {
  return `${kind}:${id}`;
}

/** Whether a remote copy should replace the local one. */
export function remoteWins(local: SyncRow | undefined, remote: SyncRow, localDirty: boolean): boolean {
  if (!local) return true;
  if (remote.updatedAt > local.updatedAt) return true;
  if (remote.updatedAt < local.updatedAt) return false;
  // Same edit time: the server copy is authoritative unless ours still has to be sent.
  return !localDirty;
}

export const PULL_PAGE = 1000;
/**
 * The pull cursor is moved back a little: rows from transactions that committed late can carry a
 * server time slightly before the cursor. Fetching them twice is harmless (the merge is idempotent).
 */
export const CURSOR_OVERLAP_MS = 10_000;

export interface SyncStateStore {
  getOutbox(): Set<string>;
  setOutbox(keys: Set<string>): void;
  getCursor(): string | null;
  setCursor(cursor: string | null): void;
}

export class SyncEngine {
  constructor(
    private readonly local: LocalStore,
    private readonly remote: RemoteStore,
    private readonly state: SyncStateStore,
  ) {}

  markDirty(kind: SyncKind, ids: Iterable<string>) {
    const outbox = this.state.getOutbox();
    for (const id of ids) outbox.add(outboxKey(kind, id));
    this.state.setOutbox(outbox);
  }

  /** Marks every local row dirty, e.g. on the first sync of a device that already has data. */
  markAllDirty() {
    for (const kind of SYNC_KINDS) this.markDirty(kind, this.local.rows(kind).map((r) => r.id));
  }

  pendingCount(): number {
    return this.state.getOutbox().size;
  }

  async push(): Promise<number> {
    const outbox = this.state.getOutbox();
    if (outbox.size === 0) return 0;
    const batch: { kind: SyncKind; row: SyncRow }[] = [];
    for (const kind of SYNC_KINDS) {
      for (const row of this.local.rows(kind)) {
        if (outbox.has(outboxKey(kind, row.id))) batch.push({ kind, row });
      }
    }
    for (let i = 0; i < batch.length; i += 500) await this.remote.upsert(batch.slice(i, i + 500));

    // Clear only what was sent unchanged; a row edited during the upload stays dirty.
    const after = this.state.getOutbox();
    for (const { kind, row } of batch) {
      const current = this.local.rows(kind).find((r) => r.id === row.id);
      if (!current || current.updatedAt === row.updatedAt) after.delete(outboxKey(kind, row.id));
    }
    // Keys whose rows no longer exist locally cannot be sent; drop them.
    for (const key of [...after]) {
      const [kind, ...rest] = key.split(":");
      const id = rest.join(":");
      if (!SYNC_KINDS.includes(kind as SyncKind) || !this.local.rows(kind as SyncKind).some((r) => r.id === id)) after.delete(key);
    }
    this.state.setOutbox(after);
    return batch.length;
  }

  /** Merges one batch of remote records into the local store. */
  applyRecords(records: RemoteRecord[]) {
    const outbox = this.state.getOutbox();
    const byKind = new Map<SyncKind, SyncRow[]>();
    for (const record of records) {
      const local = this.local.rows(record.kind).find((r) => r.id === record.id);
      if (!remoteWins(local, record.data, outbox.has(outboxKey(record.kind, record.id)))) continue;
      const list = byKind.get(record.kind) ?? [];
      list.push(record.data);
      byKind.set(record.kind, list);
    }
    for (const [kind, rows] of byKind) this.local.applyRemote(kind, rows);
  }

  async pull(): Promise<number> {
    const stored = this.state.getCursor();
    const since = stored ? new Date(new Date(stored).getTime() - CURSOR_OVERLAP_MS).toISOString() : null;
    let cursor = since;
    let newest = stored;
    let total = 0;
    for (;;) {
      const page = await this.remote.pullSince(cursor, PULL_PAGE);
      if (page.length === 0) break;
      this.applyRecords(page);
      total += page.length;
      const last = page.at(-1)?.serverUpdatedAt ?? cursor;
      cursor = last;
      if (last && (!newest || last > newest)) newest = last;
      if (page.length < PULL_PAGE) break;
    }
    if (newest !== stored) this.state.setCursor(newest);
    return total;
  }

  /** Push first (so our edits are on the server), then pull everything newer. */
  async sync(): Promise<{ pushed: number; pulled: number }> {
    const pushed = await this.push();
    const pulled = await this.pull();
    return { pushed, pulled };
  }
}
