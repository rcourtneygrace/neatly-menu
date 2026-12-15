import type { CategoryColorKey } from '../domain/categoryColors';
import { deletePicksOfItems } from './week';
import { db, newId } from './db';
import type { Category } from './types';

export async function listCategories(): Promise<Category[]> {
  return db.categories.orderBy('sortOrder').toArray();
}

/** New categories go last and are never the Dinner category. */
export async function createCategory(name: string, colorKey: CategoryColorKey): Promise<Category> {
  const last = await db.categories.orderBy('sortOrder').last();
  const category: Category = {
    id: newId(),
    name: name.trim(),
    colorKey,
    sortOrder: (last?.sortOrder ?? -1) + 1,
    isDinner: false,
  };
  await db.categories.add(category);
  return category;
}

export async function updateCategory(id: string, changes: { name?: string; colorKey?: CategoryColorKey }): Promise<void> {
  const next = { ...changes };
  if (next.name !== undefined) next.name = next.name.trim();
  await db.categories.update(id, next);
}

/** The Dinner category can never be deleted (owner decision, SPEC 4). */
export function canDeleteCategory(category: Category): boolean {
  return !category.isDinner;
}

/** Saves a new order. `ids` lists every category in its new order. */
export async function reorderCategories(ids: string[]): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    for (const [i, id] of ids.entries()) await db.categories.update(id, { sortOrder: i });
  });
}

/**
 * Deletes a category. Its items either move to `moveTo` (they keep their This Week picks)
 * or are deleted with their ingredients and picks.
 */
export async function deleteCategory(id: string, options: { moveTo?: string }): Promise<void> {
  await db.transaction('rw', [db.categories, db.items, db.ingredients, db.picks], async () => {
    const category = await db.categories.get(id);
    if (!category) return;
    if (!canDeleteCategory(category)) throw new Error('The Dinner category can’t be deleted.');
    const items = await db.items.where('categoryId').equals(id).toArray();
    if (options.moveTo) {
      if (options.moveTo === id || !(await db.categories.get(options.moveTo))) throw new Error('Pick another category.');
      await db.items.where('categoryId').equals(id).modify({ categoryId: options.moveTo });
    } else {
      const itemIds = items.map((i) => i.id);
      await db.ingredients.where('itemId').anyOf(itemIds).delete();
      await deletePicksOfItems(itemIds);
      await db.items.bulkDelete(itemIds);
    }
    await db.categories.delete(id);
  });
}
