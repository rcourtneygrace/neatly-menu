import { db } from './db';

/** Empties every table (tests only). */
export async function resetDb(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
}

export async function snapshot() {
  return {
    categories: await db.categories.toArray(),
    items: await db.items.toArray(),
    picks: await db.picks.toArray(),
    nightNotes: await db.nightNotes.toArray(),
  };
}
