import { beforeEach, describe, expect, it } from 'vitest';
import { parseImport } from '../domain/batchImport';
import { importDishes } from './batchImport';
import { createCategory } from './categories';
import { db } from './db';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { resetDb } from './testUtils';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
});

const TEXT = `# Chicken Tacos
Tags: Quick
Spices: Cumin, Sumac
Ingredients:
- 1 lb chicken thighs
- 2 cups shredded cabbage
# Soup`;

describe('importDishes', () => {
  it('saves every dish into the one category and adds new tags and spices', async () => {
    const lunch = await createCategory('Lunch', 'amber');
    await updateSettings({ tags: ['Kids'], recipeAmounts: true });
    await importDishes(lunch.id, parseImport(TEXT).dishes, { isOneOff: false });
    const items = await db.items.where('categoryId').equals(lunch.id).sortBy('createdAt');
    expect(items.map((i) => i.name)).toEqual(['Chicken Tacos', 'Soup']);
    expect(items[0].isOneOff).toBe(false);
    const ingredients = await db.ingredients.where('itemId').equals(items[0].id).sortBy('sortOrder');
    expect(ingredients.map((i) => i.text)).toEqual(['1 lb chicken thighs', '2 cups shredded cabbage']);
    const s = await getSettings();
    expect(s.tags).toEqual(['Kids', 'Quick']);
    expect(s.spices).toContain('Sumac');
  });

  it('keeps just the ingredient names with recipe amounts off, and can go to the Recipe Box', async () => {
    const dinner = (await db.categories.toArray()).find((c) => c.isDinner)!;
    await updateSettings({ recipeAmounts: false });
    await importDishes(dinner.id, parseImport(TEXT).dishes.slice(0, 1), { isOneOff: true });
    const item = (await db.items.toArray()).find((i) => i.name === 'Chicken Tacos')!;
    expect(item.isOneOff).toBe(true);
    const texts = (await db.ingredients.where('itemId').equals(item.id).toArray()).map((i) => i.text);
    expect(texts.some((t) => /\d/.test(t))).toBe(false);
  });
});
