/**
 * This Week operations. They keep the SPEC 4 invariants:
 * - one pick per item per week (extras aside),
 * - at most one thing per night: one Dinner pick or one note (SPEC 6.3: setting a night replaces what was there).
 * Extras (picks with `withPickId`) follow their dinner: deleting a pick deletes its extras.
 */
import { db, newId } from './db';
import type { NightNote, WeeklyPick } from './types';

function assertNight(night: number) {
  if (!Number.isInteger(night) || night < 0 || night > 6) throw new RangeError(`night must be 0–6, got ${night}`);
}

/** The item's own pick this week (not an extra on a dinner). */
export async function getPick(weekStart: string, itemId: string): Promise<WeeklyPick | undefined> {
  return db.picks
    .where('[weekStart+itemId]')
    .equals([weekStart, itemId])
    .filter((p) => !p.withPickId)
    .first();
}

/** Deletes picks and the extras on them. Call inside a transaction that includes db.picks. */
export async function deletePicks(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const extras = await db.picks.where('withPickId').anyOf(ids).primaryKeys();
  await db.picks.bulkDelete([...ids, ...extras]);
}

/** Deletes every pick of these items (own picks and extras), with the extras on them. */
export async function deletePicksOfItems(itemIds: string[]): Promise<void> {
  if (!itemIds.length) return;
  const ids = await db.picks.where('itemId').anyOf(itemIds).primaryKeys();
  const extras = ids.length ? await db.picks.where('withPickId').anyOf(ids).primaryKeys() : [];
  await db.picks.bulkDelete([...ids, ...extras]);
}

/** Removes whatever is on a night (a dinner pick with its extras, or a note). */
async function emptyNight(weekStart: string, night: number, keepItemId?: string): Promise<void> {
  const onNight = await db.picks.where('weekStart').equals(weekStart).filter((p) => p.night === night).toArray();
  await deletePicks(onNight.filter((p) => p.itemId !== keepItemId).map((p) => p.id));
  await db.nightNotes.where('[weekStart+night]').equals([weekStart, night]).delete();
}

/** Puts an item on This Week (no night). Does nothing if it is already there. */
export async function addPick(weekStart: string, itemId: string): Promise<WeeklyPick> {
  return db.transaction('rw', db.picks, async () => {
    const existing = await getPick(weekStart, itemId);
    if (existing) return existing;
    const pick: WeeklyPick = {
      id: newId(),
      itemId,
      weekStart,
      addedAt: Date.now(),
      checkedIngredientIds: [],
      dishChecked: false,
      changedAt: Date.now(),
    };
    await db.picks.add(pick);
    return pick;
  });
}

/** Sets a dinner for a night: replaces what was on that night and moves the item off any other night. */
export async function setNight(weekStart: string, night: number, itemId: string): Promise<WeeklyPick> {
  assertNight(night);
  return db.transaction('rw', db.picks, db.nightNotes, async () => {
    await emptyNight(weekStart, night, itemId);
    const existing = await getPick(weekStart, itemId);
    if (existing) {
      const changedAt = Date.now();
      await db.picks.update(existing.id, { night, changedAt });
      return { ...existing, night, changedAt };
    }
    const pick: WeeklyPick = {
      id: newId(),
      itemId,
      weekStart,
      night,
      addedAt: Date.now(),
      checkedIngredientIds: [],
      dishChecked: false,
      changedAt: Date.now(),
    };
    await db.picks.add(pick);
    return pick;
  });
}

/** Writes a note on a night, replacing what was there. */
export async function setNightNote(weekStart: string, night: number, text: string): Promise<NightNote> {
  assertNight(night);
  const trimmed = text.trim().slice(0, 60);
  if (!trimmed) throw new Error('A note needs some text.');
  return db.transaction('rw', db.picks, db.nightNotes, async () => {
    await emptyNight(weekStart, night);
    const note: NightNote = { id: newId(), weekStart, night, text: trimmed, changedAt: Date.now() };
    await db.nightNotes.add(note);
    return note;
  });
}

/** Empties a night: removes its dinner from This Week, or deletes its note. */
export async function clearNight(weekStart: string, night: number): Promise<void> {
  assertNight(night);
  await db.transaction('rw', db.picks, db.nightNotes, () => emptyNight(weekStart, night));
}

/** Takes an item off This Week (its own pick, with any extras on it). Extras of it on dinners stay. */
export async function removePick(weekStart: string, itemId: string): Promise<void> {
  await db.transaction('rw', db.picks, async () => {
    const own = await db.picks
      .where('[weekStart+itemId]')
      .equals([weekStart, itemId])
      .filter((p) => !p.withPickId)
      .primaryKeys();
    await deletePicks(own);
  });
}

/** Adds an item to a dinner as an extra (a side, snack, drink…), or takes it off. */
export async function setExtra(dinnerPickId: string, itemId: string, on: boolean): Promise<void> {
  await db.transaction('rw', db.picks, async () => {
    const dinner = await db.picks.get(dinnerPickId);
    if (!dinner || dinner.withPickId) return;
    const existing = await db.picks
      .where('withPickId')
      .equals(dinnerPickId)
      .filter((p) => p.itemId === itemId)
      .primaryKeys();
    if (!on) {
      await db.picks.bulkDelete(existing);
      return;
    }
    if (existing.length) return;
    const now = Date.now();
    await db.picks.add({
      id: newId(),
      itemId,
      weekStart: dinner.weekStart,
      withPickId: dinnerPickId,
      addedAt: now,
      checkedIngredientIds: [],
      dishChecked: false,
      changedAt: now,
    });
  });
}

/**
 * Clear Now (SPEC 5.1.4): removes the week's picks and notes (and with them the Shopping List checks).
 * One-offs are kept; they live in Meal History.
 */
export async function clearWeek(weekStart: string): Promise<void> {
  await db.transaction('rw', db.picks, db.nightNotes, async () => {
    await db.picks.where('weekStart').equals(weekStart).delete();
    await db.nightNotes.where('weekStart').equals(weekStart).delete();
  });
}

/** "Save to my Meal Plan": a one-off becomes a normal item. */
export async function saveToMealPlan(itemId: string): Promise<void> {
  await db.items.update(itemId, { isOneOff: false });
}
