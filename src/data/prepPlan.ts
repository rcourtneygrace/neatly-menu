import { useLiveQuery } from 'dexie-react-hooks';
import {
  entriesFor,
  prepRows,
  prepWeekKey,
  setPicked,
  sortPlan,
  toggleEntry,
  type PrepEntry,
  type PrepPlanItem,
} from '../domain/prepPlan';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/** Prep List tab (SPEC 5.7.1): the Prep plan and this week's rows, live. */
export function usePrep() {
  return useLiveQuery(async () => {
    const settings = await getSettings();
    const week = prepWeekKey(new Date(), settings.prepResetWeekday);
    const plan = sortPlan(settings.prepPlan);
    const entries = entriesFor(settings.prepThisWeek, week);
    return { settings, week, plan, entries, rows: prepRows(plan, entries) };
  });
}

/** Changes this week's list (read and written together so quick taps don't lose each other). */
async function changeEntries(change: (entries: PrepEntry[], plan: PrepPlanItem[]) => PrepEntry[]): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const s = await getSettings();
    const week = prepWeekKey(new Date(), s.prepResetWeekday);
    await updateSettings({ prepThisWeek: { week, entries: change(entriesFor(s.prepThisWeek, week), s.prepPlan) } });
  });
}

/** Tap a row: checked ↔ unchecked. */
export const togglePrep = (id: string) => changeEntries((entries) => toggleEntry(entries, id));

/** Add picker → Add: this week's list becomes exactly what's picked. */
export const setThisWeekPrep = (picked: string[]) => changeEntries((entries, plan) => setPicked(entries, picked, plan));

/** Edit Prep plan → Done. Items removed from the plan leave this week's list too. */
export async function savePrepPlan(plan: PrepPlanItem[]): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const s = await getSettings();
    const ids = new Set(plan.map((p) => p.id));
    const thisWeek = s.prepThisWeek && { ...s.prepThisWeek, entries: s.prepThisWeek.entries.filter((e) => ids.has(e.id)) };
    await updateSettings({ prepPlan: sortPlan(plan), ...(thisWeek && { prepThisWeek: thisWeek }) });
  });
}

/** Settings › Prep reset day. This week's list moves to the new schedule instead of clearing early. */
export async function setPrepResetDay(weekday: number): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const s = await getSettings();
    const entries = entriesFor(s.prepThisWeek, prepWeekKey(new Date(), s.prepResetWeekday));
    await updateSettings({ prepResetWeekday: weekday, prepThisWeek: { week: prepWeekKey(new Date(), weekday), entries } });
  });
}
