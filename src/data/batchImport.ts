import type { ImportDish } from '../domain/batchImport';
import { ingredientName } from '../domain/ingredientName';
import { mergeSpices } from '../domain/spices';
import { db, newId } from './db';
import { getSettings, updateSettings } from './settings';
import type { Ingredient, Item } from './types';

/**
 * Batch import (SPEC 5.8.2): saves the dishes into one category in one go. New tags and spices join the
 * household's lists. With Settings › Add recipe amounts off, ingredients keep just the names, as in Paste a list.
 */
export async function importDishes(categoryId: string, dishes: ImportDish[], opts: { isOneOff: boolean }): Promise<number> {
  await db.transaction('rw', [db.items, db.ingredients, db.settings, db.household], async () => {
    const s = await getSettings();
    const now = Date.now();
    const items: Item[] = [];
    const ingredients: Ingredient[] = [];
    dishes.forEach((d, i) => {
      const item: Item = {
        id: newId(),
        name: d.name.trim(),
        categoryId,
        isOneOff: opts.isOneOff,
        // Keeps the paste's order on "Newest first".
        createdAt: now + i,
        ...(d.recipeUrl && { recipeUrl: d.recipeUrl }),
        ...(d.notes && { notes: d.notes }),
        ...(d.tags.length && { tags: d.tags }),
        ...(d.spices.length && { spices: d.spices }),
      };
      items.push(item);
      const lines = s.recipeAmounts ? d.ingredients : d.ingredients.map(ingredientName);
      lines
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((text, sortOrder) => ingredients.push({ id: newId(), itemId: item.id, text, sortOrder }));
    });
    await db.items.bulkAdd(items);
    await db.ingredients.bulkAdd(ingredients);
    const tags = mergeSpices(s.tags, dishes.flatMap((d) => d.tags), false);
    const spices = mergeSpices(s.spices, dishes.flatMap((d) => d.spices));
    if (tags.length !== s.tags.length || spices.length !== s.spices.length) await updateSettings({ tags, spices });
  });
  return dishes.length;
}
