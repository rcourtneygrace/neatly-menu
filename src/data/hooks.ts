import { useLiveQuery } from 'dexie-react-hooks';
import { currentWeekKey } from '../domain/week';
import { db } from './db';
import { getSettings } from './settings';
import type { Category, Ingredient, Item, NightNote, WeeklyPick } from './types';

/** Key of the current week, following the reset day and time in Settings. */
export function useCurrentWeek(): string | undefined {
  return useLiveQuery(async () => {
    const s = await getSettings();
    return currentWeekKey(new Date(), s.resetWeekday, s.resetTime);
  });
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(() => db.categories.orderBy('sortOrder').toArray());
}

export function useCategory(id: string | undefined): Category | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.categories.get(id)) ?? null) : null), [id]);
}

export interface Catalog {
  categories: Category[];
  /** Meal Plan items (one-offs left out), by category id, sorted by name. */
  itemsByCategory: Map<string, Item[]>;
  /** This week's picks by item id (extras on dinners left out). */
  picksByItem: Map<string, WeeklyPick>;
  /** This week's picks per category (one-offs included, extras on dinners left out). */
  pickedByCategory: Map<string, WeeklyPick[]>;
  /** Extras (sides, snacks…) on each dinner, by the dinner's pick id. */
  extrasByPick: Map<string, WeeklyPick[]>;
  /** Every item by id, one-offs included. */
  itemsById: Map<string, Item>;
  notes: NightNote[];
  week: string;
}

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/** Everything Meal Plan needs, live. */
export function useCatalog(): Catalog | undefined {
  return useLiveQuery(async () => {
    const s = await getSettings();
    const week = currentWeekKey(new Date(), s.resetWeekday, s.resetTime);
    const [categories, items, weekPicks, notes] = await Promise.all([
      db.categories.orderBy('sortOrder').toArray(),
      db.items.toArray(),
      db.picks.where('weekStart').equals(week).toArray(),
      db.nightNotes.where('weekStart').equals(week).toArray(),
    ]);
    const itemsByCategory = new Map<string, Item[]>(categories.map((c) => [c.id, []]));
    for (const item of items) if (!item.isOneOff) itemsByCategory.get(item.categoryId)?.push(item);
    for (const list of itemsByCategory.values()) list.sort(byName);
    const itemsById = new Map(items.map((i) => [i.id, i]));
    const picks = weekPicks.filter((p) => !p.withPickId);
    const extrasByPick = new Map<string, WeeklyPick[]>();
    for (const p of weekPicks) {
      if (!p.withPickId) continue;
      const list = extrasByPick.get(p.withPickId) ?? [];
      list.push(p);
      extrasByPick.set(p.withPickId, list);
    }
    const pickedByCategory = new Map<string, WeeklyPick[]>(categories.map((c) => [c.id, []]));
    for (const p of picks) {
      const item = itemsById.get(p.itemId);
      if (item) pickedByCategory.get(item.categoryId)?.push(p);
    }
    return {
      categories,
      itemsByCategory,
      picksByItem: new Map(picks.map((p) => [p.itemId, p])),
      pickedByCategory,
      extrasByPick,
      itemsById,
      notes,
      week,
    };
  });
}

export function useItem(id: string | undefined): { item: Item; ingredients: Ingredient[]; category?: Category } | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null;
    const item = await db.items.get(id);
    if (!item) return null;
    const [ingredients, category] = await Promise.all([
      db.ingredients.where('[itemId+sortOrder]').between([id, -Infinity], [id, Infinity]).toArray(),
      db.categories.get(item.categoryId),
    ]);
    return { item, ingredients, category };
  }, [id]);
}

/** Everything This Week needs, live. */
export function useWeekData() {
  return useLiveQuery(async () => {
    const settings = await getSettings();
    const week = currentWeekKey(new Date(), settings.resetWeekday, settings.resetTime);
    const [categories, picks, notes] = await Promise.all([
      db.categories.orderBy('sortOrder').toArray(),
      db.picks.where('weekStart').equals(week).toArray(),
      db.nightNotes.where('weekStart').equals(week).toArray(),
    ]);
    const items = (await db.items.bulkGet(picks.map((p) => p.itemId))).filter((i): i is Item => !!i);
    return { settings, week, categories, picks, notes, items };
  });
}

/** This Week plus every picked item's ingredients, for the Shopping List. */
export function useShoppingData() {
  return useLiveQuery(async () => {
    const settings = await getSettings();
    const week = currentWeekKey(new Date(), settings.resetWeekday, settings.resetTime);
    const [categories, picks] = await Promise.all([
      db.categories.orderBy('sortOrder').toArray(),
      db.picks.where('weekStart').equals(week).toArray(),
    ]);
    const itemIds = picks.map((p) => p.itemId);
    const items = (await db.items.bulkGet(itemIds)).filter((i): i is Item => !!i);
    const ingredients = await db.ingredients.where('itemId').anyOf(itemIds).sortBy('sortOrder');
    const ingredientsByItem = new Map<string, Ingredient[]>();
    for (const ing of ingredients) {
      const list = ingredientsByItem.get(ing.itemId) ?? [];
      list.push(ing);
      ingredientsByItem.set(ing.itemId, list);
    }
    return { settings, week, categories, picks, items, ingredientsByItem };
  });
}

/** Ingredient counts by item id, live, for "Fewest ingredients" (SPEC 6.4.1). */
export function useIngredientCounts(): (itemId: string) => number {
  const counts = useLiveQuery(async () => {
    const map = new Map<string, number>();
    await db.ingredients.each((i) => map.set(i.itemId, (map.get(i.itemId) ?? 0) + 1));
    return map;
  });
  return (itemId) => counts?.get(itemId) ?? 0;
}
