/**
 * Undo (SPEC 6.8): before an undoable action we copy the tables it can touch; undo puts them back exactly.
 * The catalog is small (a few hundred rows), so a whole-table copy is simple and always exact.
 * Restoring writes only the rows that differ, and deletes by id, so a shared household hears about it.
 */
import { db } from './db';

const TABLES = ['categories', 'items', 'ingredients', 'picks', 'nightNotes', 'settings', 'household'] as const;
type TableName = (typeof TABLES)[number];
type Row = { id: string } & Record<string, unknown>;

export type Snapshot = Record<TableName, Row[]>;

export async function takeSnapshot(): Promise<Snapshot> {
  return db.transaction('r', TABLES.map((t) => db[t]), async () => {
    const entries = await Promise.all(TABLES.map(async (t) => [t, (await db[t].toArray()) as unknown as Row[]] as const));
    return Object.fromEntries(entries) as Snapshot;
  });
}

export async function restoreSnapshot(snapshot: Snapshot): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) {
      const table = db[t] as unknown as {
        toArray(): Promise<Row[]>;
        bulkDelete(ids: string[]): Promise<void>;
        bulkPut(rows: Row[]): Promise<unknown>;
      };
      const want = new Map(snapshot[t].map((r) => [r.id, r]));
      const now = await table.toArray();
      const gone = now.filter((r) => !want.has(r.id)).map((r) => r.id);
      const nowById = new Map(now.map((r) => [r.id, JSON.stringify(r)]));
      const changed = snapshot[t].filter((r) => nowById.get(r.id) !== JSON.stringify(r));
      if (gone.length) await table.bulkDelete(gone);
      if (changed.length) await table.bulkPut(changed);
    }
  });
}
