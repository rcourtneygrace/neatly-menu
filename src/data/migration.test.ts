import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { planFromNames } from '../domain/prepPlan';
import { DEFAULT_PREP } from '../domain/spices';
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
      // v5 gives every household a Prep plan.
      prepPlan: planFromNames(DEFAULT_PREP),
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

describe('database upgrade v2 → v3', () => {
  async function v2With(name: string, tags: string[], itemTags?: string[]) {
    const v2 = new Dexie(name);
    v2.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
    v2.version(2).stores({ household: 'id', syncOutbox: 'key', syncMeta: 'key' });
    await v2.table('household').put({ id: 'household', name: 'Home', tags });
    await v2.table('items').add({ id: 'chili', name: 'Chili', categoryId: 'd', isOneOff: false, createdAt: 1, tags: itemTags });
    v2.close();
    const db = new MenuDB(name);
    await db.open();
    const out = (await db.household.get('household'))!.tags;
    db.close();
    return out;
  }

  it('drops the four default seasons nobody used', async () => {
    expect(await v2With('m3a', ['Fall', 'Spring', 'Summer', 'Winter'])).toEqual([]);
  });
  it('keeps them when a dish uses one, and keeps tags someone made', async () => {
    expect(await v2With('m3b', ['Fall', 'Spring', 'Summer', 'Winter'], ['Fall'])).toEqual(['Fall', 'Spring', 'Summer', 'Winter']);
    expect(await v2With('m3c', ['Fall', 'Game day', 'Spring', 'Summer', 'Winter'])).toHaveLength(5);
  });
});
