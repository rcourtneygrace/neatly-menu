import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SPICES } from '../domain/spices';
import { db } from './db';
import { createItem, updateItem } from './items';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { addName, addSpice, deleteName, deleteSpice, moveName, renameNames, renameSpices, reorderNames } from './spices';
import { resetDb } from './testUtils';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
});

describe('spices', () => {
  it('a household from before spices gets the 30, and keeps its name when one is added', async () => {
    await updateSettings({ householdName: 'Raphael household' });
    await db.household.update('household', { spices: undefined });
    expect((await getSettings()).spices).toEqual(DEFAULT_SPICES);
    await addSpice('Sumac');
    const s = await getSettings();
    expect(s.spices).toHaveLength(31);
    expect(s.spices).toContain('Sumac');
    expect(s.householdName).toBe('Raphael household');
  });

  it('renaming and deleting reach the list and every dish', async () => {
    const categoryId = (await db.categories.toArray())[0].id;
    const item = await createItem({ name: 'Tacos', categoryId, spices: ['Cumin', 'Salt'] });
    await renameSpices(new Map([['Salt', 'Sea salt']]));
    expect((await db.items.get(item.id))!.spices).toEqual(['Cumin', 'Sea salt']);
    expect((await getSettings()).spices).toContain('Sea salt');
    expect((await getSettings()).spices).not.toContain('Salt');

    await deleteSpice('Cumin');
    expect((await db.items.get(item.id))!.spices).toEqual(['Sea salt']);
    expect((await getSettings()).spices).not.toContain('Cumin');
  });

  it('a dish keeps its spices and can change them', async () => {
    const categoryId = (await db.categories.toArray())[0].id;
    const item = await createItem({ name: 'Tacos', categoryId, spices: ['Cumin'] });
    expect((await db.items.get(item.id))!.spices).toEqual(['Cumin']);
    await updateItem(item.id, { name: 'Tacos', categoryId, ingredients: [], spices: ['Salt'] });
    expect((await db.items.get(item.id))!.spices).toEqual(['Salt']);
  });
});

describe('tags', () => {
  it('start empty; adding, renaming and deleting reach every dish', async () => {
    expect((await getSettings()).tags).toEqual([]);
    for (const t of ['Fall', 'Spring', 'Summer', 'Winter']) await addName('tags', t);
    const categoryId = (await db.categories.toArray())[0].id;
    const item = await createItem({ name: 'Chili', categoryId, tags: ['Fall', 'Winter'] });
    await addName('tags', 'Game day');
    expect((await getSettings()).tags).toContain('Game day');
    await renameNames('tags', new Map([['Fall', 'Autumn']]));
    expect((await db.items.get(item.id))!.tags).toEqual(['Autumn', 'Winter']);
    await deleteName('tags', 'Winter');
    expect((await db.items.get(item.id))!.tags).toEqual(['Autumn']);
    expect((await getSettings()).tags).toEqual(['Autumn', 'Spring', 'Summer', 'Game day']);
  });

  it('editing a dish without tags leaves its tags alone', async () => {
    const categoryId = (await db.categories.toArray())[0].id;
    const item = await createItem({ name: 'Soup', categoryId, tags: ['Winter'] });
    await updateItem(item.id, { name: 'Soup', categoryId, ingredients: [] });
    expect((await db.items.get(item.id))!.tags).toEqual(['Winter']);
  });
});

describe('tag order', () => {
  it('new tags go last, renames keep their place, and tags can be moved', async () => {
    for (const t of ['Spring', 'Summer', 'Fall']) await addName('tags', t);
    expect((await getSettings()).tags).toEqual(['Spring', 'Summer', 'Fall']);
    await renameNames('tags', new Map([['Summer', 'BBQ']]));
    expect((await getSettings()).tags).toEqual(['Spring', 'BBQ', 'Fall']);
    await moveName('tags', 'Fall', -1);
    await moveName('tags', 'Spring', -1); // already first
    expect((await getSettings()).tags).toEqual(['Spring', 'Fall', 'BBQ']);
    await reorderNames('tags', ['BBQ', 'Spring']); // Fall was left out: it stays, at the end
    expect((await getSettings()).tags).toEqual(['BBQ', 'Spring', 'Fall']);
  });
});
