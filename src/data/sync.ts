/**
 * Household sharing (same design as Neatly Household). Phones that share a household send their
 * changes to the Neatly Menu server and fetch everyone else's. The invite key "<id>.<secret>" is the
 * only credential; whoever has it is part of the household.
 *
 * Every change carries the time it was made on the phone; the newest change to a row wins. Two phones
 * planning the same night (or adding the same meal) at once are settled by domain/syncConflicts.ts.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { resolveIncoming } from '../domain/syncConflicts';
import { deletePicks } from './week';
import { db } from './db';
import { markRemote, setLocalChangeListener, SYNCED_TABLES, type OutboxEntry, type SyncedTable } from './outbox';
import { ensureSeeded } from './seed';
import type { NightNote, WeeklyPick } from './types';

export const SYNC_URL: string = import.meta.env.VITE_SYNC_URL || 'https://neatly-menu-sync.neatly-household.workers.dev';
/** Where the app lives; invite links and the "try Neatly Menu" link point here. */
export const APP_URL = 'https://rcourtneygrace.github.io/neatly-menu/';

const KEY_RE = /([0-9a-f]{32}\.[0-9a-f]{64})/;

export interface SyncState {
  key: string | null;
  cursor: number;
  lastSyncedAt: string | null;
  error: string | null;
}

const EMPTY: SyncState = { key: null, cursor: 0, lastSyncedAt: null, error: null };

export async function getSyncState(): Promise<SyncState> {
  const row = await db.syncMeta.get('state');
  return { ...EMPTY, ...(row?.value as Partial<SyncState> | undefined) };
}

async function setState(changes: Partial<SyncState>): Promise<void> {
  const next = { ...(await getSyncState()), ...changes };
  await db.syncMeta.put({ key: 'state', value: next });
}

export function useSyncState(): SyncState | undefined {
  return useLiveQuery(getSyncState);
}

/** The link to send someone so they join this household. */
export function inviteLink(key: string): string {
  return `${APP_URL}#/join/${key}`;
}

/** Find an invite key in a pasted link or code. */
export function parseInvite(text: string): string | null {
  return KEY_RE.exec(text.trim().toLowerCase())?.[1] ?? null;
}

interface WireChange {
  tbl: SyncedTable;
  id: string;
  at: string;
  deleted: boolean;
  data: Record<string, unknown> | null;
}

async function post<T>(path: string, body: unknown, key?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${SYNC_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('offline');
  }
  if (res.status === 401) throw new Error('not allowed');
  if (!res.ok) throw new Error(`server ${res.status}`);
  return res.json() as Promise<T>;
}

/* ---------- Applying the server's changes ---------- */

/** Apply changes from the server. A newer change made on this phone and not yet sent wins. */
export async function applyRemote(changes: WireChange[]): Promise<void> {
  if (!changes.length) return;
  const tables = [...new Set([...changes.map((c) => c.tbl), 'picks', 'nightNotes'])].map((t) => db.table(t));
  await db.transaction('rw', [...tables, db.syncOutbox], async (tx) => {
    markRemote(tx);
    for (const c of changes) {
      const pending = await db.syncOutbox.get(`${c.tbl}|${c.id}`);
      if (pending && pending.at >= c.at) continue;
      if (pending) await db.syncOutbox.delete(pending.key);
      const table = db.table(c.tbl);
      if (c.deleted || !c.data) {
        await table.delete(c.id);
        continue;
      }
      if (c.tbl === 'picks' || c.tbl === 'nightNotes') {
        const week = (c.data as { weekStart: string }).weekStart;
        const [picks, notes] = await Promise.all([
          db.picks.where('weekStart').equals(week).toArray(),
          db.nightNotes.where('weekStart').equals(week).toArray(),
        ]);
        const r = resolveIncoming(
          c.tbl === 'picks' ? { kind: 'pick', row: c.data as unknown as WeeklyPick } : { kind: 'note', row: c.data as unknown as NightNote },
          picks,
          notes,
        );
        if (r.skip) continue;
        // A dinner that loses takes its extras with it.
        await deletePicks(r.removePicks);
        await db.nightNotes.bulkDelete(r.removeNotes);
      }
      await table.put(c.data);
    }
  });
}

/* ---------- The sync loop ---------- */

let running: Promise<void> | null = null;
let again = false;

/** Send what changed here and fetch what changed elsewhere. Safe to call often. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce(): Promise<void> {
  const state = await getSyncState();
  if (!state.key) return;
  try {
    const outbox = await db.syncOutbox.toArray();
    const sent = new Map<string, string>();
    const changes: WireChange[] = [];
    for (const e of outbox) {
      const row = (await db.table(e.tbl).get(e.id)) as Record<string, unknown> | undefined;
      changes.push({ tbl: e.tbl, id: e.id, at: e.at, deleted: !row, data: row ?? null });
      sent.set(e.key, e.at);
    }

    type Pull = { changes: (WireChange & { seq: number })[]; cursor: number; more: boolean };
    let cursor = state.cursor;
    let first = true;
    for (let i = 0; first || i < changes.length; i += 200) {
      const chunk = changes.slice(i, i + 200);
      let res = await post<Pull>('/sync', { changes: chunk, since: cursor }, state.key);
      await clearSent(chunk, sent);
      await applyRemote(res.changes.filter((c) => sent.get(`${c.tbl}|${c.id}`) !== c.at));
      cursor = res.cursor;
      while (res.more) {
        res = await post<Pull>('/sync', { changes: [], since: cursor }, state.key);
        await applyRemote(res.changes.filter((c) => sent.get(`${c.tbl}|${c.id}`) !== c.at));
        cursor = res.cursor;
      }
      await setState({ cursor });
      first = false;
    }
    await setState({ lastSyncedAt: new Date().toISOString(), error: null });
  } catch (err) {
    const msg = (err as Error).message;
    await setState({ error: msg === 'offline' ? 'offline' : msg === 'not allowed' ? 'not allowed' : 'failed' });
  }
}

/** Forget outbox entries that were sent, unless the row changed again meanwhile. */
async function clearSent(chunk: WireChange[], sent: Map<string, string>): Promise<void> {
  if (!chunk.length) return;
  await db.transaction('rw', db.syncOutbox, async () => {
    for (const c of chunk) {
      const key = `${c.tbl}|${c.id}`;
      const e = await db.syncOutbox.get(key);
      if (e && e.at === sent.get(key)) await db.syncOutbox.delete(key);
    }
  });
}

/* ---------- Sharing, joining and leaving ---------- */

/** Start sharing this phone's household: make an invite key and send everything up. */
export async function startSharing(): Promise<string> {
  const { key } = await post<{ key: string }>('/households', {});
  const at = new Date().toISOString();
  await db.transaction('rw', [db.syncOutbox, ...SYNCED_TABLES.map((t) => db.table(t))], async () => {
    await db.syncOutbox.clear();
    for (const tbl of SYNCED_TABLES) {
      const ids = (await db.table(tbl).toCollection().primaryKeys()) as string[];
      await db.syncOutbox.bulkPut(ids.map((id): OutboxEntry => ({ key: `${tbl}|${id}`, tbl, id, at })));
    }
  });
  await setState({ key, cursor: 0, lastSyncedAt: null, error: null });
  await syncNow();
  const s = await getSyncState();
  if (s.error) throw new Error(s.error);
  return key;
}

/** Join a shared household: the meals and plan on this phone are replaced by the household's. */
export async function joinHousehold(key: string): Promise<void> {
  // Check the key before wiping anything
  const res = await post<{ changes: WireChange[] }>('/sync', { changes: [], since: 0 }, key);
  if (!res.changes.length) throw new Error('empty');
  await db.transaction('rw', [db.syncOutbox, db.syncMeta, ...SYNCED_TABLES.map((t) => db.table(t))], async (tx) => {
    markRemote(tx);
    for (const t of SYNCED_TABLES) await db.table(t).clear();
    await db.syncOutbox.clear();
    await db.syncMeta.put({ key: 'state', value: { ...EMPTY, key } satisfies SyncState });
  });
  await syncNow();
  const s = await getSyncState();
  if (s.error) throw new Error(s.error);
  await ensureSeeded();
}

/** Stop syncing. This phone keeps its copy of the household. */
export async function leaveHousehold(): Promise<void> {
  await db.transaction('rw', db.syncMeta, db.syncOutbox, async () => {
    await db.syncMeta.put({ key: 'state', value: EMPTY });
    await db.syncOutbox.clear();
  });
}

/** Keep in step: on start, when the app comes back, when online, every 30 s, and shortly after edits. */
export function startSyncLoop(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 1500);
  };
  setLocalChangeListener(soon);
  const visible = () => document.visibilityState === 'visible';
  document.addEventListener('visibilitychange', () => visible() && void syncNow());
  window.addEventListener('online', () => void syncNow());
  setInterval(() => visible() && void syncNow(), 30_000);
  void syncNow();
}

/** What to tell people when sharing goes wrong. */
export const SYNC_ERRORS: Record<string, string> = {
  offline: "You're offline. Changes will sync when you're back online.",
  'not allowed': 'This invite no longer works. Ask for a new one.',
  failed: "Couldn't sync just now. Menu will try again shortly.",
  empty: "That invite didn't lead to a household. Check the link and try again.",
};
