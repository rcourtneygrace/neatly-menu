import { beforeEach, describe, expect, it } from 'vitest';
import { checkInvariants } from '../domain/invariants';
import { createCategory, deleteCategory, listCategories, reorderCategories, updateCategory } from './categories';
import { db } from './db';
import { createItem, deleteItem, getIngredients, updateItem } from './items';
import { ensureSeeded } from './seed';
import { resetDb, snapshot } from './testUtils';
import { restoreSnapshot, takeSnapshot } from './undo';
import { addPick, setNight } from './week';

const W = '2026-11-29T00:00';
let dinnerId = '';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
  dinnerId = (await db.categories.filter((c) => c.isDinner).first())!.id;
});

describe('items', () => {
  it('trims names, drops blank ingredients and empty recipe links', async () => {
    const item = await createItem({ name: ' Tacos ', categoryId: dinnerId, recipeUrl: '  ', ingredients: ['Limes', ' ', 'Cotija'] });
    expect(item.name).toBe('Tacos');
    expect(item.recipeUrl).toBeUndefined();
    expect((await getIngredients(item.id)).map((i) => i.text)).toEqual(['Limes', 'Cotija']);
  });

  it('editing keeps ingredient ids and drops checks for removed ingredients', async () => {
    const item = await createItem({ name: 'Tacos', categoryId: dinnerId, ingredients: ['Limes', 'Cotija', 'Tortillas'] });
    const [limes, cotija, tortillas] = await getIngredients(item.id);
    const pick = await addPick(W, item.id);
    await db.picks.update(pick.id, { checkedIngredientIds: [limes.id, cotija.id] });

    await updateItem(item.id, {
      name: 'Chicken Tacos',
      categoryId: dinnerId,
      ingredients: [{ id: tortillas.id, text: 'Street taco tortillas' }, { id: limes.id, text: 'Limes' }, { text: 'Salsa verde' }],
    });

    const after = await getIngredients(item.id);
    expect(after.map((i) => i.text)).toEqual(['Street taco tortillas', 'Limes', 'Salsa verde']);
    expect(after[0].id).toBe(tortillas.id);
    expect((await db.picks.get(pick.id))!.checkedIngredientIds).toEqual([limes.id]);
    expect((await db.items.get(item.id))!.name).toBe('Chicken Tacos');
  });

  it('delete and undo puts the item, ingredients and night back exactly', async () => {
    const item = await createItem({ name: 'Tacos', categoryId: dinnerId, ingredients: ['Limes'] });
    await setNight(W, 2, item.id);
    const before = await snapshot();
    const undo = await takeSnapshot();
    await deleteItem(item.id);
    expect(await db.items.count()).toBe(0);
    await restoreSnapshot(undo);
    expect(await snapshot()).toEqual(before);
    expect((await getIngredients(item.id)).map((i) => i.text)).toEqual(['Limes']);
  });
});

describe('categories', () => {
  it('renames and recolors', async () => {
    await updateCategory(dinnerId, { name: ' Suppers ', colorKey: 'teal' });
    expect(await db.categories.get(dinnerId)).toMatchObject({ name: 'Suppers', colorKey: 'teal', isDinner: true });
  });

  it('reorder is saved', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    const snacks = await createCategory('Snacks', 'mint');
    await reorderCategories([dinnerId, snacks.id, lunch.id]);
    expect((await listCategories()).map((c) => c.name)).toEqual(['Dinner', 'Snacks', 'Lunch']);
  });

  it('delete can move its items (keeping their picks)', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    const snacks = await createCategory('Snacks', 'mint');
    const wraps = await createItem({ name: 'Wraps', categoryId: lunch.id });
    await addPick(W, wraps.id);
    await deleteCategory(lunch.id, { moveTo: snacks.id });
    expect((await db.items.get(wraps.id))!.categoryId).toBe(snacks.id);
    expect(await db.picks.count()).toBe(1);
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('delete can delete its items with their ingredients and picks', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    const wraps = await createItem({ name: 'Wraps', categoryId: lunch.id, ingredients: ['Turkey'] });
    await addPick(W, wraps.id);
    await deleteCategory(lunch.id, {});
    expect(await db.items.count()).toBe(0);
    expect(await db.ingredients.count()).toBe(0);
    expect(await db.picks.count()).toBe(0);
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('delete and undo restores the category and its items', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    await createItem({ name: 'Wraps', categoryId: lunch.id, ingredients: ['Turkey'] });
    const before = await snapshot();
    const undo = await takeSnapshot();
    await deleteCategory(lunch.id, {});
    await restoreSnapshot(undo);
    expect(await snapshot()).toEqual(before);
  });

  it('will not move items into the category being deleted or a missing one', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    await expect(deleteCategory(lunch.id, { moveTo: lunch.id })).rejects.toThrow();
    await expect(deleteCategory(lunch.id, { moveTo: 'nope' })).rejects.toThrow();
  });
});
