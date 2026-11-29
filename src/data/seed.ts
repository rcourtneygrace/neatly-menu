import { db, newId } from './db';
import { defaultDeviceSettings, defaultHousehold } from './settings';

/** First launch (SPEC 4): the Dinner category, the household and this phone's settings. Safe to call on every launch. */
export async function ensureSeeded(): Promise<void> {
  await db.transaction('rw', db.categories, db.settings, db.household, async () => {
    if (!(await db.settings.get('app'))) await db.settings.put(defaultDeviceSettings());
    if (!(await db.household.get('household'))) await db.household.put(defaultHousehold());
    const hasDinner = (await db.categories.filter((c) => c.isDinner).count()) > 0;
    if (!hasDinner) {
      await db.categories.add({ id: newId(), name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true });
    }
  });
}
