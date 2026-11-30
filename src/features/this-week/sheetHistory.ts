import type { Catalog } from '../../data/hooks';
import type { Item } from '../../data/types';
import { mealHistory } from '../../domain/mealHistory';
import { matchesSearch } from '../../domain/search';
import { parseWeekKey } from '../../domain/week';

/** How many history dishes an add sheet shows before "Show all". */
export const HISTORY_PREVIEW = 5;

/**
 * "From your history" in the add sheets: a category's Meal History, newest first, matching the search.
 * One-offs written this week are left out (they belong to this week, not history); older dishes put back
 * on This Week stay, with their check, so they can be unpicked.
 */
export function sheetHistory(catalog: Catalog, categoryId: string, query: string): Item[] {
  const weekStart = parseWeekKey(catalog.week).getTime();
  return mealHistory(
    [...catalog.itemsById.values()].filter((i) => i.categoryId === categoryId),
    (i) => catalog.picksByItem.has(i.id) && (i.removedAt ?? i.createdAt) >= weekStart,
  )
    .map((e) => e.item)
    .filter((i) => matchesSearch(i.name, query));
}
