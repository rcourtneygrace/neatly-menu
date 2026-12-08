import { mergeSpices, renameInList } from '../domain/spices';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/** The household lists of names that dishes pick from. */
export type NameList = 'spices' | 'tags';

/** Adds a name to the household's list. */
export async function addName(list: NameList, name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    await updateSettings({ [list]: mergeSpices((await getSettings())[list], [name]) });
  });
}

/** Renames (old name → new name) on the household's list and on every dish that uses them. */
export async function renameNames(list: NameList, renames: Map<string, string>): Promise<void> {
  if (!renames.size) return;
  await db.transaction('rw', db.settings, db.household, db.items, async () => {
    await updateSettings({ [list]: renameInList((await getSettings())[list], renames) });
    await db.items
      .filter((i) => !!i[list]?.some((s) => renames.has(s)))
      .modify((i) => {
        i[list] = renameInList(i[list]!, renames);
      });
  });
}

/** Deletes a name from the household's list and from every dish that uses it. */
export async function deleteName(list: NameList, name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, db.items, async () => {
    await updateSettings({ [list]: (await getSettings())[list].filter((s) => s !== name) });
    await db.items
      .filter((i) => !!i[list]?.includes(name))
      .modify((i) => {
        i[list] = i[list]!.filter((s) => s !== name);
      });
  });
}

export const addSpice = (name: string) => addName('spices', name);
export const renameSpices = (renames: Map<string, string>) => renameNames('spices', renames);
export const deleteSpice = (name: string) => deleteName('spices', name);
