import { deletePicksOfItems } from './week';
import { db, newId } from './db';
import type { Item, RichText } from './types';

export interface NewItem {
  name: string;
  categoryId: string;
  recipeUrl?: string;
  notes?: RichText;
  isOneOff?: boolean;
  ingredients?: string[];
  spices?: string[];
  tags?: string[];
  prep?: string[];
}

function cleanUrl(url?: string): string | undefined {
  const trimmed = url?.trim();
  return trimmed ? trimmed : undefined;
}

export async function createItem(input: NewItem): Promise<Item> {
  const item: Item = {
    id: newId(),
    name: input.name.trim(),
    categoryId: input.categoryId,
    recipeUrl: cleanUrl(input.recipeUrl),
    notes: input.notes,
    spices: input.spices,
    tags: input.tags,
    prep: input.prep,
    isOneOff: input.isOneOff ?? false,
    createdAt: Date.now(),
  };
  await db.transaction('rw', db.items, db.ingredients, async () => {
    await db.items.add(item);
    await db.ingredients.bulkAdd(
      (input.ingredients ?? [])
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text, i) => ({ id: newId(), itemId: item.id, text, sortOrder: i })),
    );
  });
  return item;
}

export interface ItemEdit {
  name: string;
  categoryId: string;
  recipeUrl?: string;
  notes?: RichText;
  /** The full list in order. Rows with an id keep it (so Shopping List checks survive). */
  ingredients: { id?: string; text: string }[];
  spices?: string[];
  /** Left as is when not given. */
  tags?: string[];
  /** Left as is when not given. */
  prep?: string[];
}

/** Saves an edited item. Removed ingredients also lose their Shopping List checks (SPEC 5.7). */
export async function updateItem(id: string, edit: ItemEdit): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, async () => {
    await db.items.update(id, {
      name: edit.name.trim(),
      categoryId: edit.categoryId,
      recipeUrl: cleanUrl(edit.recipeUrl),
      notes: edit.notes,
      spices: edit.spices,
      ...(edit.tags !== undefined && { tags: edit.tags }),
      ...(edit.prep !== undefined && { prep: edit.prep }),
    });
    const rows = edit.ingredients
      .map((r) => ({ ...r, text: r.text.trim() }))
      .filter((r) => r.text)
      .map((r, i) => ({ id: r.id ?? newId(), itemId: id, text: r.text, sortOrder: i }));
    const keep = new Set(rows.map((r) => r.id));
    const old = await db.ingredients.where('itemId').equals(id).toArray();
    await db.ingredients.bulkDelete(old.filter((o) => !keep.has(o.id)).map((o) => o.id));
    await db.ingredients.bulkPut(rows);
    await db.picks
      .where('itemId')
      .equals(id)
      .modify((p) => {
        p.checkedIngredientIds = p.checkedIngredientIds.filter((c) => keep.has(c));
        if (p.haveIngredientIds) p.haveIngredientIds = p.haveIngredientIds.filter((c) => keep.has(c));
      });
  });
}

export async function getIngredients(itemId: string) {
  return db.ingredients.where('[itemId+sortOrder]').between([itemId, -Infinity], [itemId, Infinity]).toArray();
}

/** Deletes the item with its ingredients and any This Week picks. */
export async function deleteItem(itemId: string): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, async () => {
    await db.ingredients.where('itemId').equals(itemId).delete();
    await deletePicksOfItems([itemId]);
    await db.items.delete(itemId);
  });
}
