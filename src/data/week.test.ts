import { beforeEach, describe, expect, it } from 'vitest';
import { checkInvariants } from '../domain/invariants';
import { canDeleteCategory, createCategory, deleteCategory } from './categories';
import { db } from './db';
import { createItem, deleteItem } from './items';
import { loadSampleData } from './sampleData';
import { ensureSeeded } from './seed';
import { getCurrentWeek, getSettings, updateSettings } from './settings';
import { resetDb, snapshot } from './testUtils';
import { addPick, clearNight, clearWeek, removePick, saveToMealPlan, setNight, setNightNote } from './week';

const W = '2026-11-29T00:00';

async function dinnerId() {
  return (await db.categories.filter((c) => c.isDinner).first())!.id;
}

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
});

describe('first launch', () => {
  it('creates one Dinner category (pink, first) and settings', async () => {
    await ensureSeeded(); // twice is safe
    const cats = await db.categories.toArray();
    expect(cats).toHaveLength(1);
    expect(cats[0]).toMatchObject({ name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true });
    expect(await getSettings()).toMatchObject({ weeklyDinnerPlanner: true, resetWeekday: 0, resetTime: '00:00', householdName: 'My household' });
  });

  it('new categories are never Dinner and go last', async () => {
    const lunch = await createCategory('  Lunch ', 'amber');
    expect(lunch).toMatchObject({ name: 'Lunch', isDinner: false, sortOrder: 1 });
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('never lets Dinner be deleted', async () => {
    const dinner = (await db.categories.filter((c) => c.isDinner).first())!;
    expect(canDeleteCategory(dinner)).toBe(false);
    await updateSettings({ weeklyDinnerPlanner: false });
    expect(canDeleteCategory(dinner)).toBe(false);
    await expect(deleteCategory(dinner.id, {})).rejects.toThrow();
  });
});

describe('This Week', () => {
  it('never picks an item twice in a week', async () => {
    const wraps = await createItem({ name: 'Turkey Wraps', categoryId: await dinnerId() });
    const a = await addPick(W, wraps.id);
    const b = await addPick(W, wraps.id);
    expect(b.id).toBe(a.id);
    expect(await db.picks.count()).toBe(1);
    // Extras on dinners can repeat an item, so the index no longer backs this up; the data rules still flag it.
    await db.picks.add({ ...a, id: 'other' });
    expect(checkInvariants(await snapshot())).toContain(`item ${wraps.id} is picked twice in week ${W}`);
  });

  it('setting a taken night replaces its dinner', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId() });
    const salmon = await createItem({ name: 'Sheet-Pan Salmon', categoryId: await dinnerId() });
    await setNight(W, 0, tacos.id);
    await setNight(W, 0, salmon.id);
    const picks = await db.picks.toArray();
    expect(picks.map((p) => [p.itemId, p.night])).toEqual([[salmon.id, 0]]);
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('moving a dinner to another night clears the old night', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId() });
    await setNight(W, 0, tacos.id);
    await setNight(W, 3, tacos.id);
    const picks = await db.picks.toArray();
    expect(picks).toHaveLength(1);
    expect(picks[0].night).toBe(3);
  });

  it('a note replaces a dinner, and a dinner replaces a note', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId() });
    await setNight(W, 5, tacos.id);
    await setNightNote(W, 5, 'Birthday dinner out');
    expect(await db.picks.count()).toBe(0);
    expect((await db.nightNotes.toArray()).map((n) => n.text)).toEqual(['Birthday dinner out']);
    await setNight(W, 5, tacos.id);
    expect(await db.nightNotes.count()).toBe(0);
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('notes are trimmed, 60 characters at most, and never empty', async () => {
    const note = await setNightNote(W, 1, `  ${'x'.repeat(80)}  `);
    expect(note.text).toHaveLength(60);
    await expect(setNightNote(W, 1, '   ')).rejects.toThrow();
  });

  it('rejects nights outside 0–6', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId() });
    await expect(setNight(W, 7, tacos.id)).rejects.toThrow(RangeError);
    await expect(setNightNote(W, -1, 'Takeout')).rejects.toThrow(RangeError);
  });

  it('clearing a night removes its dinner or note', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId() });
    await setNight(W, 0, tacos.id);
    await setNightNote(W, 1, 'Takeout');
    await clearNight(W, 0);
    await clearNight(W, 1);
    expect(await db.picks.count()).toBe(0);
    expect(await db.nightNotes.count()).toBe(0);
  });

  it('removing a pick and deleting an item', async () => {
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: await dinnerId(), ingredients: ['Limes', 'Cotija'] });
    await addPick(W, tacos.id);
    await removePick(W, tacos.id);
    expect(await db.picks.count()).toBe(0);
    await addPick(W, tacos.id);
    await deleteItem(tacos.id);
    expect(await db.picks.count()).toBe(0);
    expect(await db.ingredients.count()).toBe(0);
  });
});

describe('sample data', () => {
  it('matches the Figma This Week and keeps every rule', async () => {
    await loadSampleData();
    expect(checkInvariants(await snapshot())).toEqual([]);
    const cats = await db.categories.orderBy('sortOrder').toArray();
    expect(cats.map((c) => `${c.name}:${c.colorKey}`)).toEqual([
      'Dinner:pink',
      'Lunch:amber',
      'Snacks:mint',
      'Breakfast:lavender',
      'Drinks:sky',
      'Sides:orange',
    ]);
    const week = await getCurrentWeek();
    const picks = await db.picks.where('weekStart').equals(week).toArray();
    const names = new Map((await db.items.toArray()).map((i) => [i.id, i]));
    const byNight = picks.filter((p) => p.night !== undefined).sort((a, b) => a.night! - b.night!);
    expect(byNight.map((p) => `${p.night}:${names.get(p.itemId)!.name}`)).toEqual([
      '0:Chicken Tacos',
      '1:Sheet-Pan Salmon',
      '3:Lemon Garlic Chicken',
      '4:Spinach Lasagna',
      '6:Pasta Night',
    ]);
    expect((await db.nightNotes.toArray()).map((n) => `${n.night}:${n.text}`)).toEqual(['5:Birthday dinner out']);
    expect(picks.filter((p) => p.night === undefined)).toHaveLength(5);
    expect([...names.values()].filter((i) => i.isOneOff).map((i) => i.name)).toEqual(['Spinach Lasagna']);
  });
});

describe('Clear Now and one-offs', () => {
  it('clears picks and notes; keeps every item (one-offs too) and other weeks', async () => {
    const dinner = (await db.categories.filter((c) => c.isDinner).first())!.id;
    const tacos = await createItem({ name: 'Chicken Tacos', categoryId: dinner });
    const lasagna = await createItem({ name: 'Spinach Lasagna', categoryId: dinner, isOneOff: true, ingredients: ['Ricotta'] });
    await setNight(W, 0, tacos.id);
    await setNight(W, 4, lasagna.id);
    await setNightNote(W, 5, 'Birthday dinner out');
    await addPick('2026-12-06T00:00', tacos.id);

    await clearWeek(W);

    expect(await db.picks.where('weekStart').equals(W).count()).toBe(0);
    expect(await db.nightNotes.count()).toBe(0);
    expect((await db.items.get(lasagna.id))!.isOneOff).toBe(true);
    expect(await db.ingredients.where('itemId').equals(lasagna.id).count()).toBe(1);
    expect(await db.items.get(tacos.id)).toBeDefined();
    expect(await db.picks.count()).toBe(1); // next week's pick stays
  });

  it('a one-off saved to the Meal Plan survives Clear Now', async () => {
    const dinner = (await db.categories.filter((c) => c.isDinner).first())!.id;
    const lasagna = await createItem({ name: 'Spinach Lasagna', categoryId: dinner, isOneOff: true });
    await setNight(W, 4, lasagna.id);
    await saveToMealPlan(lasagna.id);
    await clearWeek(W);
    expect((await db.items.get(lasagna.id))!.isOneOff).toBe(false);
  });
});

describe('clear all (developer)', () => {
  it('leaves just the Dinner category and keeps settings', async () => {
    const { clearAllData } = await import('./sampleData');
    await loadSampleData();
    await updateSettings({ resetWeekday: 3 });
    await clearAllData();
    expect((await db.categories.toArray()).map((c) => [c.name, c.isDinner])).toEqual([['Dinner', true]]);
    expect(await db.items.count()).toBe(0);
    expect(await db.picks.count()).toBe(0);
    expect(await db.nightNotes.count()).toBe(0);
    expect((await getSettings()).resetWeekday).toBe(3);
  });
});
