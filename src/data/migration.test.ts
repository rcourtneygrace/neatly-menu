import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { MenuDB } from './db';

describe('database upgrade v1 → v2', () => {
  it('keeps everything and moves the planner and reset schedule into the shared household', async () => {
    const name = 'migration-test';
    const v1 = new Dexie(name);
    v1.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
    await v1.table('categories').add({ id: 'd', name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true });
    await v1.table('items').add({ id: 'tacos', name: 'Tacos', categoryId: 'd', isOneOff: false, createdAt: 1 });
    await v1.table('settings').put({
      id: 'app',
      appearance: 'dark',
      weeklyDinnerPlanner: false,
      resetWeekday: 3,
      resetTime: '06:00',
      lastResetAt: 5,
      reminderEnabled: true,
      reminderWeekday: 2,
      reminderTime: '09:00',
      showNotesOnThisWeek: true,
      hideCheckedOnShoppingList: true,
    });
    v1.close();

    const v2 = new MenuDB(name);
    await v2.open();
    expect(await v2.items.get('tacos')).toMatchObject({ name: 'Tacos' });
    expect(await v2.household.get('household')).toEqual({
      id: 'household',
      name: 'My household',
      weeklyDinnerPlanner: false,
      resetWeekday: 3,
      resetTime: '06:00',
    });
    expect(await v2.settings.get('app')).toEqual({
      id: 'app',
      appearance: 'dark',
      lastResetAt: 5,
      reminderEnabled: true,
      reminderWeekday: 2,
      reminderTime: '09:00',
      hideCheckedOnShoppingList: true,
    });
    expect(await v2.syncOutbox.count()).toBe(0); // the upgrade itself isn't sent anywhere
    v2.close();
    await Dexie.delete(name);
  });
});
