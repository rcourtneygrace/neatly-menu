import { db } from './db';

/** Past one-offs (see domain/pastOneOffs.ts). */

/** Saves a past one-off to the Meal Plan; older copies of the same dish are deleted. */
export async function saveOneOff(itemId: string, olderIds: string[] = []): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, async () => {
    await db.items.update(itemId, { isOneOff: false });
    await removeItems(olderIds);
  });
}

/** Deletes a past one-off and its older copies. */
export async function deleteOneOff(itemId: string, olderIds: string[] = []): Promise<void> {
  await db.transaction('rw', db.items, db.ingredients, db.picks, () => removeItems([itemId, ...olderIds]));
}

async function removeItems(ids: string[]) {
  if (!ids.length) return;
  await db.ingredients.where('itemId').anyOf(ids).delete();
  await db.picks.where('itemId').anyOf(ids).delete();
  await db.items.bulkDelete(ids);
}
