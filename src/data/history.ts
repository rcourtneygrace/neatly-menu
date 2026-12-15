import { deletePicksOfItems } from './week';
import { db } from './db';

/** Meal History (see domain/mealHistory.ts). */

/**
 * Removing a meal (Edit Item → Remove): it leaves the Meal Plan and This Week but is kept in Meal History,
 * with its ingredients and notes.
 */
export async function moveToHistory(itemId: string): Promise<void> {
  await db.transaction('rw', db.items, db.picks, async () => {
    await deletePicksOfItems([itemId]);
    await db.items.update(itemId, { isOneOff: true, removedAt: Date.now() });
  });
}

/** Puts a dish from Meal History back on the Meal Plan; older copies of it are deleted. */
export async function saveFromHistory(itemId: string, olderIds: string[] = []): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, async () => {
    await db.items.update(itemId, { isOneOff: false, removedAt: undefined });
    await removeItems(olderIds);
  });
}

/** Deletes a dish from Meal History for good (with its older copies). */
export async function deleteFromHistory(itemId: string, olderIds: string[] = []): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, () => removeItems([itemId, ...olderIds]));
}

async function removeItems(ids: string[]) {
  if (!ids.length) return;
  await db.ingredients.where('itemId').anyOf(ids).delete();
  await deletePicksOfItems(ids);
  await db.items.bulkDelete(ids);
}
