import { db, newId } from './db';
import type { Item } from './types';

export interface NewItem {
  name: string;
  categoryId: string;
  recipeUrl?: string;
  isOneOff?: boolean;
  ingredients?: string[];
}

export async function createItem(input: NewItem): Promise<Item> {
  const item: Item = {
    id: newId(),
    name: input.name.trim(),
    categoryId: input.categoryId,
    recipeUrl: input.recipeUrl,
    isOneOff: input.isOneOff ?? false,
    createdAt: Date.now(),
  };
  await db.transaction('rw', db.items, db.ingredients, async () => {
    await db.items.add(item);
    await db.ingredients.bulkAdd(
      (input.ingredients ?? []).map((text, i) => ({ id: newId(), itemId: item.id, text, sortOrder: i })),
    );
  });
  return item;
}

/** Deletes the item with its ingredients and any This Week picks. */
export async function deleteItem(itemId: string): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, async () => {
    await db.ingredients.where('itemId').equals(itemId).delete();
    await db.picks.where('itemId').equals(itemId).delete();
    await db.items.delete(itemId);
  });
}
