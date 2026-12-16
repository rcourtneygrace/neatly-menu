import { mergeSpices, moveInList, renameInList } from '../domain/spices';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/** The household lists of names that dishes pick from. */
export type NameList = 'spices' | 'tags' | 'prep';

/** Spices and prep stay alphabetical; tags keep the household's own order (it's the order of Recipe Box sections). */
export const isAlphabetical = (list: NameList) => list !== 'tags';

/** Adds a name to the household's list. */
export async function addName(list: NameList, name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    await updateSettings({ [list]: mergeSpices((await getSettings())[list], [name], isAlphabetical(list)) });
  });
}

/** Renames (old name → new name) on the household's list and on every dish that uses them. */
export async function renameNames(list: NameList, renames: Map<string, string>): Promise<void> {
  if (!renames.size) return;
  await db.transaction('rw', db.settings, db.household, db.items, async () => {
    await updateSettings({ [list]: renameInList((await getSettings())[list], renames, isAlphabetical(list)) });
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

/** Moves a name up (-1) or down (+1) in the household's list (tags). */
export async function moveName(list: NameList, name: string, delta: -1 | 1): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    await updateSettings({ [list]: moveInList((await getSettings())[list], name, delta) });
  });
}

/** Saves a new order for the household's list (tags, after a drag). Names not in it keep their place at the end. */
export async function reorderNames(list: NameList, order: string[]): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    const current = (await getSettings())[list];
    const kept = order.filter((n) => current.includes(n));
    await updateSettings({ [list]: [...kept, ...current.filter((n) => !kept.includes(n))] });
  });
}

export const addSpice = (name: string) => addName('spices', name);
export const renameSpices = (renames: Map<string, string>) => renameNames('spices', renames);
export const deleteSpice = (name: string) => deleteName('spices', name);
