import { beforeEach, describe, expect, it } from 'vitest';
import { checkInvariants } from '../domain/invariants';
import { db } from './db';
import { createItem } from './items';
import { changeResetSchedule, runResetIfDue } from './reset';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { resetDb, snapshot } from './testUtils';
import { addPick, setNight, setNightNote } from './week';

const LAST_WEEK = '2026-11-29T00:00';
const THIS_WEEK = '2026-12-06T00:00';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
  await updateSettings({ lastResetAt: new Date(2026, 10, 29, 0, 0).getTime(), resetWeekday: 0, resetTime: '00:00' });
});

async function dinner() {
  return (await db.categories.filter((c) => c.isDinner).first())!.id;
}

describe('runResetIfDue', () => {
  it('does nothing before the reset time', async () => {
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner() });
    await setNight(LAST_WEEK, 0, tacos.id);
    expect(await runResetIfDue(new Date(2026, 11, 5, 23, 59))).toBe(false);
    expect(await db.picks.count()).toBe(1);
  });

  it('clears last week and keeps every item, one-offs included', async () => {
    const d = await dinner();
    const tacos = await createItem({ name: 'Tacos', categoryId: d, ingredients: ['Limes'] });
    const lasagna = await createItem({ name: 'Lasagna', categoryId: d, isOneOff: true, ingredients: ['Ricotta'] });
    const saved = await createItem({ name: 'Curry', categoryId: d, isOneOff: false });
    await setNight(LAST_WEEK, 0, tacos.id);
    await setNight(LAST_WEEK, 3, lasagna.id);
    await setNight(LAST_WEEK, 4, saved.id);
    await setNightNote(LAST_WEEK, 5, 'Takeout');
    const pick = await addPick(LAST_WEEK, tacos.id);
    await db.picks.update(pick.id, { checkedIngredientIds: ['x'] });

    const now = new Date(2026, 11, 6, 7, 30);
    expect(await runResetIfDue(now)).toBe(true);

    expect(await db.picks.count()).toBe(0);
    expect(await db.nightNotes.count()).toBe(0);
    expect((await db.items.toArray()).map((i) => i.name).sort()).toEqual(['Curry', 'Lasagna', 'Tacos']);
    expect((await db.items.get(lasagna.id))!.isOneOff).toBe(true);
    expect(await db.ingredients.count()).toBe(2);
    expect((await getSettings()).lastResetAt).toBe(now.getTime());
    expect(await runResetIfDue(new Date(2026, 11, 6, 8, 0))).toBe(false); // only once
  });

  it('keeps a one-off that is already on the new week', async () => {
    const lasagna = await createItem({ name: 'Lasagna', categoryId: await dinner(), isOneOff: true });
    await addPick(THIS_WEEK, lasagna.id);
    await runResetIfDue(new Date(2026, 11, 6, 9, 0));
    expect(await db.items.get(lasagna.id)).toBeDefined();
    expect(checkInvariants(await snapshot())).toEqual([]);
  });
});

describe('changeResetSchedule', () => {
  it('moves this week to the new week, dinners stay on their dates, and no reset happens', async () => {
    const d = await dinner();
    const tacos = await createItem({ name: 'Tacos', categoryId: d });
    const salmon = await createItem({ name: 'Salmon', categoryId: d });
    await setNight(LAST_WEEK, 2, tacos.id); // Tuesday Dec 1
    await setNight(LAST_WEEK, 0, salmon.id); // Sunday Nov 29
    await setNightNote(LAST_WEEK, 4, 'Leftovers'); // Thursday Dec 3

    const now = new Date(2026, 11, 2, 12); // Wednesday
    await changeResetSchedule(1, '00:00', now); // weeks now start Monday

    const newWeek = '2026-11-30T00:00';
    const picks = await db.picks.where('weekStart').equals(newWeek).toArray();
    expect(picks.find((p) => p.itemId === tacos.id)!.night).toBe(1); // still Tuesday
    expect(picks.find((p) => p.itemId === salmon.id)!.night).toBeUndefined(); // Sunday is before Monday: no night
    expect((await db.nightNotes.toArray()).map((n) => [n.weekStart, n.night])).toEqual([[newWeek, 3]]);
    expect(await runResetIfDue(now)).toBe(false);
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('moves the reminder with the reset day when it was on the default', async () => {
    await changeResetSchedule(3, '00:00', new Date(2026, 11, 2, 12));
    expect((await getSettings()).reminderWeekday).toBe(2);
    await updateSettings({ reminderWeekday: 5 });
    await changeResetSchedule(1, '00:00', new Date(2026, 11, 2, 12));
    expect((await getSettings()).reminderWeekday).toBe(5);
  });
});

describe('undo a reset-day change', () => {
  it('puts the schedule and the plan back exactly', async () => {
    const { takeSnapshot, restoreSnapshot } = await import('./undo');
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner() });
    await setNight(LAST_WEEK, 3, tacos.id);
    await setNightNote(LAST_WEEK, 5, 'Takeout');
    const before = { ...(await snapshot()), settings: await getSettings() };
    const undo = await takeSnapshot();
    await changeResetSchedule(1, '00:00', new Date(2026, 10, 29, 12));
    await restoreSnapshot(undo);
    expect({ ...(await snapshot()), settings: await getSettings() }).toEqual(before);
  });
});
