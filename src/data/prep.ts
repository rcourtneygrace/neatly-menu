import { useLiveQuery } from 'dexie-react-hooks';
import { buildPrepList, prepNeeds, weekState, type PrepWeek } from '../domain/prepList';
import { currentWeekKey } from '../domain/week';
import { db } from './db';
import { getSettings, updateSettings } from './settings';
import type { Item } from './types';

/** Prep List tab (SPEC 5.7.1): this week's combined list, live. */
export function usePrepData() {
  return useLiveQuery(async () => {
    const settings = await getSettings();
    const week = currentWeekKey(new Date(), settings.resetWeekday, settings.resetTime);
    // Plan order: nights first, then the rest as they were added.
    const picks = (await db.picks.where('weekStart').equals(week).toArray()).sort(
      (a, b) => (a.night ?? 99) - (b.night ?? 99) || a.addedAt - b.addedAt,
    );
    const items = (await db.items.bulkGet([...new Set(picks.map((p) => p.itemId))])).filter((i): i is Item => !!i);
    const needs = prepNeeds(picks, new Map(items.map((i) => [i.id, i])));
    const state = weekState(settings.prepWeek, week);
    return { settings, week, needs, list: buildPrepList(needs, settings.prepStock, state) };
  });
}

/** Changes this week's prep state (read and written in one go so quick taps don't lose each other). */
async function changeWeek(week: string, change: (state: PrepWeek) => PrepWeek): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const s = await getSettings();
    await updateSettings({ prepWeek: change(weekState(s.prepWeek, week)) });
  });
}

/** – / + on a to-do. */
export const setPrepAmount = (week: string, name: string, amount: number) =>
  changeWeek(week, (st) => ({ ...st, amounts: { ...st.amounts, [name]: Math.max(0, amount) } }));

/** One tap of – (−1) or + (+1), counted from what's saved, so quick taps all count. `start` = what's missing. */
export const stepPrepAmount = (week: string, name: string, delta: number, start: number) =>
  changeWeek(week, (st) => ({ ...st, amounts: { ...st.amounts, [name]: Math.max(0, (st.amounts[name] ?? start) + delta) } }));

/** Checked off: how many were made. */
export const checkOffPrep = (week: string, name: string, made: number) =>
  changeWeek(week, (st) => ({ ...st, made: { ...st.made, [name]: Math.max(0, made) } }));

export const uncheckPrep = (week: string, name: string) =>
  changeWeek(week, (st) => {
    const made = { ...st.made };
    delete made[name];
    return { ...st, made };
  });

export const uncheckAllPrep = (week: string) => changeWeek(week, (st) => ({ ...st, made: {} }));

/** Fix the count on hand ("Ran out" = 0). */
export async function setOnHand(name: string, count: number): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const stock = { ...(await getSettings()).prepStock };
    if (count > 0) stock[name] = count;
    else delete stock[name];
    await updateSettings({ prepStock: stock });
  });
}
