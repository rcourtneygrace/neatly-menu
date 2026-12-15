import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { checkInvariants } from '../domain/invariants';
import { createCategory } from './categories';
import { db, MenuDB } from './db';
import { createItem, deleteItem } from './items';
import { ensureSeeded } from './seed';
import { resetDb, snapshot } from './testUtils';
import { addPick, clearNight, removePick, setExtra, setNight, setNightNote } from './week';

/** Extras on a dinner (owner request 2026-12-14): they follow the dish. */

const W = '2026-11-29T00:00';

let fajitas: string, pasta: string, rice: string, bread: string;

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
  const dinner = (await db.categories.filter((c) => c.isDinner).first())!.id;
  const sides = (await createCategory('Sides', 'orange')).id;
  fajitas = (await createItem({ name: 'Chicken Fajitas', categoryId: dinner })).id;
  pasta = (await createItem({ name: 'Pasta Night', categoryId: dinner })).id;
  rice = (await createItem({ name: 'Mexican rice', categoryId: sides })).id;
  bread = (await createItem({ name: 'Garlic bread', categoryId: sides })).id;
});

const extrasOf = async (pickId: string) => (await db.picks.where('withPickId').equals(pickId).toArray()).map((p) => p.itemId).sort();

describe('extras on a dinner', () => {
  it('adds and removes, once per dinner, and can repeat across dinners and by itself', async () => {
    const tue = await setNight(W, 2, fajitas);
    const sat = await setNight(W, 6, pasta);
    await setExtra(tue.id, rice, true);
    await setExtra(tue.id, rice, true); // twice is safe
    await setExtra(tue.id, bread, true);
    await setExtra(sat.id, bread, true);
    await addPick(W, bread);
    expect(await extrasOf(tue.id)).toEqual([bread, rice].sort());
    expect(await extrasOf(sat.id)).toEqual([bread]);
    expect(checkInvariants(await snapshot())).toEqual([]);

    await setExtra(tue.id, bread, false);
    expect(await extrasOf(tue.id)).toEqual([rice]);
    expect(await extrasOf(sat.id)).toEqual([bread]);
  });

  it('removing the item’s own pick leaves it on dinners; adding it by itself is not blocked by extras', async () => {
    const tue = await setNight(W, 2, fajitas);
    await setExtra(tue.id, bread, true);
    const own = await addPick(W, bread);
    expect(own.withPickId).toBeUndefined();
    await removePick(W, bread);
    expect(await extrasOf(tue.id)).toEqual([bread]);
  });

  it('go with the dinner when it moves to another night', async () => {
    const tue = await setNight(W, 2, fajitas);
    await setExtra(tue.id, rice, true);
    const moved = await setNight(W, 4, fajitas);
    expect(moved.id).toBe(tue.id);
    expect(await extrasOf(tue.id)).toEqual([rice]);
  });

  it('are removed by Clear night, by Change (another dinner), by a note, and with the dinner item', async () => {
    let tue = await setNight(W, 2, fajitas);
    await setExtra(tue.id, rice, true);
    await clearNight(W, 2);
    expect(await db.picks.count()).toBe(0);

    tue = await setNight(W, 2, fajitas);
    await setExtra(tue.id, rice, true);
    await setNight(W, 2, pasta);
    expect(await extrasOf(tue.id)).toEqual([]);

    const sat = await setNight(W, 6, fajitas);
    await setExtra(sat.id, rice, true);
    await setNightNote(W, 6, 'Eating out');
    expect(await extrasOf(sat.id)).toEqual([]);

    const sun = await setNight(W, 0, fajitas);
    await setExtra(sun.id, rice, true);
    await deleteItem(fajitas);
    expect((await db.picks.toArray()).map((p) => p.itemId)).toEqual([pasta]); // Tuesday's pasta from Change
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('deleting an extra’s item takes it off every dinner', async () => {
    const tue = await setNight(W, 2, fajitas);
    await setExtra(tue.id, rice, true);
    await deleteItem(rice);
    expect(await extrasOf(tue.id)).toEqual([]);
  });
});

describe('database upgrade v3 → v4', () => {
  it('keeps picks and lets the same item be picked again as an extra', async () => {
    const name = 'm4';
    const v3 = new Dexie(name);
    v3.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
    v3.version(2).stores({ household: 'id', syncOutbox: 'key', syncMeta: 'key' });
    v3.version(3).stores({});
    await v3.table('picks').add({ id: 'p', itemId: 'tacos', weekStart: W, night: 1, addedAt: 1, checkedIngredientIds: [], dishChecked: false });
    v3.close();
    const v4 = new MenuDB(name);
    await v4.open();
    await v4.picks.add({ id: 'x', itemId: 'tacos', weekStart: W, withPickId: 'p', addedAt: 2, checkedIngredientIds: [], dishChecked: false });
    expect(await v4.picks.where('[weekStart+itemId]').equals([W, 'tacos']).count()).toBe(2);
    expect(await v4.picks.where('withPickId').equals('p').count()).toBe(1);
    v4.close();
    await Dexie.delete(name);
  });
});
