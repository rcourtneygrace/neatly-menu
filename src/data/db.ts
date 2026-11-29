import Dexie, { type EntityTable } from 'dexie';
import type { Category, Ingredient, Item, NightNote, Settings, WeeklyPick } from './types';

export class MenuDB extends Dexie {
  categories!: EntityTable<Category, 'id'>;
  items!: EntityTable<Item, 'id'>;
  ingredients!: EntityTable<Ingredient, 'id'>;
  picks!: EntityTable<WeeklyPick, 'id'>;
  nightNotes!: EntityTable<NightNote, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'neatly-menu') {
    super(name);
    // Only indexed fields are listed. Add new versions below; never edit a shipped one.
    this.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
  }
}

export const db = new MenuDB();

export function newId(): string {
  return crypto.randomUUID();
}
