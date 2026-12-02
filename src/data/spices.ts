import { mergeSpices, renameInList } from '../domain/spices';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/** Adds a spice to the household's list. */
export async function addSpice(name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    await updateSettings({ spices: mergeSpices((await getSettings()).spices, [name]) });
  });
}

/** Renames spices (old name → new name) on the household's list and on every dish that uses them. */
export async function renameSpices(renames: Map<string, string>): Promise<void> {
  if (!renames.size) return;
  await db.transaction('rw', db.settings, db.household, db.items, async () => {
    await updateSettings({ spices: renameInList((await getSettings()).spices, renames) });
    await db.items
      .filter((i) => !!i.spices?.some((s) => renames.has(s)))
      .modify((i) => {
        i.spices = renameInList(i.spices!, renames);
      });
  });
}

/** Deletes a spice from the household's list and from every dish that uses it. */
export async function deleteSpice(name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, db.items, async () => {
    await updateSettings({ spices: (await getSettings()).spices.filter((s) => s !== name) });
    await db.items
      .filter((i) => !!i.spices?.includes(name))
      .modify((i) => {
        i.spices = i.spices!.filter((s) => s !== name);
      });
  });
}
