import { prepNeeds, rollStock } from '../domain/prepList';
import { dayBefore, isResetDue, shiftNight } from '../domain/reset';
import { currentWeekKey, weekStartDate, weekKey } from '../domain/week';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/**
 * Weekly reset (SPEC 6.1): runs when the app opens, comes back to the screen, and every minute while open.
 * Deletes picks and notes from earlier weeks and clears checks (they live on the picks). Items are never
 * deleted: one-offs stay out of the Meal Plan and live in Meal History. Returns true when it reset.
 */
export async function runResetIfDue(now = new Date()): Promise<boolean> {
  const s = await getSettings();
  if (!isResetDue(now, new Date(s.lastResetAt), s.resetWeekday, s.resetTime)) return false;
  const week = currentWeekKey(now, s.resetWeekday, s.resetTime);
  await db.transaction('rw', [db.picks, db.nightNotes, db.items, db.settings, db.household], async () => {
    // Prep List: what the ending week used comes off what's on hand, and what was made goes on (SPEC 5.7.1).
    const ending = await db.picks.where('weekStart').notEqual(week).toArray();
    const items = await db.items.bulkGet([...new Set(ending.map((p) => p.itemId))]);
    const needs = prepNeeds(ending, new Map(items.filter((i) => !!i).map((i) => [i!.id, i!])));
    const made = s.prepWeek && s.prepWeek.weekStart !== week ? s.prepWeek.made : {};
    if (needs.length || Object.keys(made).length) await updateSettings({ prepStock: rollStock(s.prepStock, needs, made) });
    await db.picks.where('weekStart').notEqual(week).delete();
    await db.nightNotes.where('weekStart').notEqual(week).delete();
    await updateSettings({ lastResetAt: now.getTime() });
  });
  return true;
}

/**
 * Changing the reset day or time (SPEC 6.1): no reset by itself. This week's plan moves to the new week
 * and dinners stay on the same dates (a date outside the new week keeps its dinner, without a night).
 * The reminder follows when it was on its default (the day before the reset day).
 */
export async function changeResetSchedule(resetWeekday: number, resetTime: string, now = new Date()): Promise<void> {
  const s = await getSettings();
  const oldStart = weekStartDate(now, s.resetWeekday, s.resetTime);
  const newStart = weekStartDate(now, resetWeekday, resetTime);
  const oldKey = weekKey(oldStart);
  const newKey = weekKey(newStart);
  await db.transaction('rw', [db.picks, db.nightNotes, db.settings, db.household], async () => {
    if (oldKey !== newKey) {
      const picks = await db.picks.where('weekStart').equals(oldKey).toArray();
      for (const p of picks) {
        const night = p.night === undefined ? undefined : shiftNight(oldStart, newStart, p.night);
        await db.picks.put({ ...p, weekStart: newKey, night });
      }
      const notes = await db.nightNotes.where('weekStart').equals(oldKey).toArray();
      for (const n of notes) {
        const night = shiftNight(oldStart, newStart, n.night);
        if (night === undefined) await db.nightNotes.delete(n.id);
        else await db.nightNotes.put({ ...n, weekStart: newKey, night });
      }
    }
    const followReminder = s.reminderWeekday === dayBefore(s.resetWeekday);
    await updateSettings({
      resetWeekday,
      resetTime,
      // The week we're in now counts as reset, so the change doesn't trigger one.
      lastResetAt: Math.max(s.lastResetAt, newStart.getTime()),
      ...(followReminder ? { reminderWeekday: dayBefore(resetWeekday) } : {}),
    });
  });
}

