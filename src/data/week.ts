/**
 * This Week operations. They keep the SPEC 4 invariants:
 * - one pick per item per week (also a unique index),
 * - at most one thing per night: one Dinner pick or one note (SPEC 6.3: setting a night replaces what was there).
 */
import { db, newId } from './db';
import type { NightNote, WeeklyPick } from './types';

function assertNight(night: number) {
  if (!Number.isInteger(night) || night < 0 || night > 6) throw new RangeError(`night must be 0–6, got ${night}`);
}

export async function getPick(weekStart: string, itemId: string): Promise<WeeklyPick | undefined> {
  return db.picks.where('[weekStart+itemId]').equals([weekStart, itemId]).first();
}

/** Removes whatever is on a night (a dinner pick or a note). */
async function emptyNight(weekStart: string, night: number, keepItemId?: string): Promise<void> {
  const onNight = await db.picks.where('weekStart').equals(weekStart).filter((p) => p.night === night).toArray();
  await db.picks.bulkDelete(onNight.filter((p) => p.itemId !== keepItemId).map((p) => p.id));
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

export async function removePick(weekStart: string, itemId: string): Promise<void> {
  await db.picks.where('[weekStart+itemId]').equals([weekStart, itemId]).delete();
}

/**
 * Clear Now (SPEC 5.1.4): removes the week's picks and notes (and with them the Shopping List checks),
 * and deletes one-offs that were never saved to the Meal Plan.
 */
export async function clearWeek(weekStart: string): Promise<void> {
  await db.transaction('rw', [db.picks, db.nightNotes, db.items, db.ingredients], async () => {
    const picks = await db.picks.where('weekStart').equals(weekStart).toArray();
    const oneOffIds = (await db.items.bulkGet(picks.map((p) => p.itemId)))
      .filter((i) => i?.isOneOff)
      .map((i) => i!.id);
    await db.picks.bulkDelete(picks.map((p) => p.id));
    await db.nightNotes.where('weekStart').equals(weekStart).delete();
    await db.ingredients.where('itemId').anyOf(oneOffIds).delete();
    await db.items.bulkDelete(oneOffIds);
  });
}

/** "Save to my Meal Plan": a one-off becomes a normal item. */
export async function saveToMealPlan(itemId: string): Promise<void> {
  await db.items.update(itemId, { isOneOff: false });
}
