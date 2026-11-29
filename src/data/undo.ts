/**
 * Undo (SPEC 6.8): before an undoable action we copy the tables it can touch; undo puts them back exactly.
 * The catalog is small (a few hundred rows), so a whole-table copy is simple and always exact.
 */
import { db } from './db';

const TABLES = ['categories', 'items', 'ingredients', 'picks', 'nightNotes', 'settings'] as const;
type TableName = (typeof TABLES)[number];

export type Snapshot = Record<TableName, unknown[]>;

export async function takeSnapshot(): Promise<Snapshot> {
  return db.transaction('r', TABLES.map((t) => db[t]), async () => {
    const entries = await Promise.all(TABLES.map(async (t) => [t, await db[t].toArray()] as const));
    return Object.fromEntries(entries) as Snapshot;
  });
}

export async function restoreSnapshot(snapshot: Snapshot): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) {
      await db[t].clear();
      await (db[t] as unknown as { bulkPut(rows: unknown[]): Promise<unknown> }).bulkPut(snapshot[t]);
    }
  });
}
