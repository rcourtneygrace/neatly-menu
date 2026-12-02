import { mergeSpices } from '../domain/spices';
import { db } from './db';
import { getSettings, updateSettings } from './settings';

/** Adds a spice to the household's list. */
export async function addSpice(name: string): Promise<void> {
  await db.transaction('rw', db.settings, db.household, async () => {
    await updateSettings({ spices: mergeSpices((await getSettings()).spices, [name]) });
  });
}
