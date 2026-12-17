import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { prepIdFor, prepWeekKey } from '../domain/prepPlan';
import { DEFAULT_PREP } from '../domain/spices';
import { MenuDB } from './db';
import { savePrepPlan, setThisWeekPrep, togglePrep } from './prepPlan';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { resetDb } from './testUtils';

const id = prepIdFor;

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
});

describe('Prep List data', () => {
  it('starts off, resetting Sunday, with the starter Prep plan', async () => {
    const s = await getSettings();
    expect(s.prepEnabled).toBe(false);
    expect(s.prepResetWeekday).toBe(0);
    expect(s.prepPlan.map((p) => p.name)).toEqual([...DEFAULT_PREP].sort((a, b) => a.localeCompare(b)));
  });

  it('builds the week from the picker, checks off, and follows Prep plan edits', async () => {
    await setThisWeekPrep([id('Salad bags'), id('Cooked rice'), id('Quinoa')]);
    await togglePrep(id('Cooked rice'));
    let s = await getSettings();
    expect(s.prepThisWeek?.week).toBe(prepWeekKey(new Date(), 0));
    expect(s.prepThisWeek?.entries).toEqual([
      { id: id('Cooked rice'), checked: true },
      { id: id('Quinoa'), checked: false },
      { id: id('Salad bags'), checked: false },
    ]);
    // Rename Quinoa, remove Salad bags.
    await savePrepPlan(s.prepPlan.filter((p) => p.name !== 'Salad bags').map((p) => (p.name === 'Quinoa' ? { ...p, name: 'Red quinoa' } : p)));
    s = await getSettings();
    expect(s.prepThisWeek?.entries.map((e) => e.id)).toEqual([id('Cooked rice'), id('Quinoa')]);
    expect(s.prepPlan.find((p) => p.id === id('Quinoa'))?.name).toBe('Red quinoa');
  });

  it("a list from an earlier prep week doesn't carry over", async () => {
    await updateSettings({ prepThisWeek: { week: '2026-01-04T00:00', entries: [{ id: id('Quinoa'), checked: true }] } });
    await togglePrep(id('Quinoa'));
    expect((await getSettings()).prepThisWeek?.entries).toEqual([]);
  });
});

describe('database upgrade v4 → v5', () => {
  it('moves every stored prep name into the Prep plan and removes item-level prep', async () => {
    const name = 'm5';
    const old = new Dexie(name);
    old.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
    old.version(2).stores({ household: 'id', syncOutbox: 'key', syncMeta: 'key' });
    old.version(3).stores({});
    old.version(4).stores({ picks: 'id, itemId, weekStart, [weekStart+itemId], withPickId' });
    await old.table('household').put({ id: 'household', name: 'Home', tags: [], prep: ['Salad bags', 'Taco meat'], prepStock: { 'Salad bags': 3 }, prepWeek: { weekStart: 'x', made: {}, amounts: {} } });
    await old.table('items').bulkAdd([
      { id: 'tacos', name: 'Tacos', categoryId: 'd', isOneOff: false, createdAt: 1, prep: ['Shredded chicken', 'taco  MEAT'] },
      { id: 'soup', name: 'Soup', categoryId: 'd', isOneOff: false, createdAt: 1 },
    ]);
    await old.table('settings').put({ id: 'app', hideDoneOnPrepList: true, appearance: 'system' });
    old.close();

    const db5 = new MenuDB(name);
    await db5.open();
    const h = (await db5.household.get('household')) as unknown as Record<string, unknown>;
    expect((h.prepPlan as { name: string }[]).map((p) => p.name)).toEqual(['Salad bags', 'Shredded chicken', 'Taco meat']);
    expect('prep' in h || 'prepStock' in h || 'prepWeek' in h).toBe(false);
    expect(h.name).toBe('Home');
    expect((await db5.items.toArray()).some((i) => 'prep' in i)).toBe(false);
    expect('hideDoneOnPrepList' in ((await db5.settings.get('app')) as object)).toBe(false);
    expect(await db5.syncOutbox.count()).toBe(0);
    db5.close();
    await Dexie.delete(name);
  });
});
