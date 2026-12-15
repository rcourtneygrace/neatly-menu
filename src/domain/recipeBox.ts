/**
 * Recipe Box order (SPEC 6.4.1). "By tag" makes a section per tag (alphabetical, like the tag list),
 * then "Other" for dishes with no tag; a dish with two tags shows in both. The rest are one list.
 */
import { historyTime } from './mealHistory';

export type RecipeSort = 'tag' | 'az' | 'newest' | 'easy';

export const RECIPE_SORTS: { value: RecipeSort; label: string }[] = [
  { value: 'tag', label: 'By tag' },
  { value: 'az', label: 'A–Z' },
  { value: 'newest', label: 'Newest first' },
  { value: 'easy', label: 'Fewest ingredients' },
];

export const sortName = (sort: RecipeSort) => RECIPE_SORTS.find((o) => o.value === sort)?.label ?? '';

/** Section for dishes with none of the household's tags. */
export const OTHER_SECTION = 'Other';

interface Dish {
  id: string;
  name: string;
  tags?: string[];
  createdAt: number;
  removedAt?: number;
}

export interface RecipeSection<E> {
  /** Tag name, OTHER_SECTION, or null for the single list of the other sorts. */
  title: string | null;
  entries: E[];
}

const byName = (a: Dish, b: Dish) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function arrangeRecipeBox<E extends { item: Dish }>(
  entries: E[],
  sort: RecipeSort,
  tags: string[],
  ingredientCount: (itemId: string) => number,
): RecipeSection<E>[] {
  const az = [...entries].sort((a, b) => byName(a.item, b.item));
  if (sort === 'az') return [{ title: null, entries: az }];
  if (sort === 'newest') return [{ title: null, entries: [...entries].sort((a, b) => historyTime(b.item) - historyTime(a.item)) }];
  if (sort === 'easy') {
    const n = (e: E) => ingredientCount(e.item.id);
    return [{ title: null, entries: az.sort((a, b) => n(a) - n(b)) }];
  }
  const sections: RecipeSection<E>[] = tags.map((t) => ({ title: t, entries: az.filter((e) => e.item.tags?.includes(t)) }));
  sections.push({ title: OTHER_SECTION, entries: az.filter((e) => !e.item.tags?.some((t) => tags.includes(t))) });
  return sections.filter((s) => s.entries.length > 0);
}
