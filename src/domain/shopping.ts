/**
 * Shopping List (SPEC 5.7), as plain data, derived from This Week.
 * Same grouping and order as This Week: Dinner first in night order when the planner is on
 * (then dinners with no night), otherwise category order. Notes are left out.
 * Identical ingredients are never merged: each dish keeps its own list.
 */
import { buildThisWeek, type WeekCategory, type WeekItem, type WeekNote, type WeekPick } from './thisWeek';

export interface ShopIngredient {
  id: string;
  text: string;
}
export interface ShopPick extends WeekPick {
  checkedIngredientIds: string[];
  dishChecked: boolean;
}

export type DishState = 'none' | 'partial' | 'all';

export interface ShopDish<I extends WeekItem, P extends ShopPick> {
  item: I;
  pick: P;
  ingredients: ShopIngredient[];
  checked: Set<string>;
  /** Checked ingredients (or 1/0 for a dish with no ingredients). */
  done: number;
  /** Ingredients to get (or 1 for a dish with no ingredients). */
  total: number;
  state: DishState;
}

export interface ShopGroup<C extends WeekCategory, I extends WeekItem, P extends ShopPick> {
  category: C;
  dishes: ShopDish<I, P>[];
}

export function dishState(done: number, total: number): DishState {
  if (done === 0) return 'none';
  return done >= total ? 'all' : 'partial';
}

export function makeDish<I extends WeekItem, P extends ShopPick>(item: I, pick: P, ingredients: ShopIngredient[]): ShopDish<I, P> {
  // Checks for ingredients that no longer exist don't count.
  const checked = new Set(pick.checkedIngredientIds.filter((id) => ingredients.some((i) => i.id === id)));
  const total = ingredients.length || 1;
  const done = ingredients.length ? checked.size : pick.dishChecked ? 1 : 0;
  return { item, pick, ingredients, checked, done, total, state: dishState(done, total) };
}

export function buildShoppingList<C extends WeekCategory, I extends WeekItem, P extends ShopPick>(input: {
  categories: C[];
  items: I[];
  picks: P[];
  ingredientsByItem: Map<string, ShopIngredient[]>;
  planner: boolean;
}): { groups: ShopGroup<C, I, P>[]; done: number; total: number } {
  const view = buildThisWeek<C, I, P, WeekNote>({ ...input, notes: [] });
  const dish = (item: I, pick: P) => makeDish(item, pick, input.ingredientsByItem.get(item.id) ?? []);
  const groups: ShopGroup<C, I, P>[] = [];
  if (view.dinner) {
    const dishes = [
      ...view.dinner.nights.flatMap((n) => (n.kind === 'dish' ? [dish(n.item, n.pick)] : [])),
      ...view.dinner.noNight.map((r) => dish(r.item, r.pick)),
    ];
    if (dishes.length) groups.push({ category: view.dinner.category, dishes });
  }
  for (const g of view.groups) groups.push({ category: g.category, dishes: g.rows.map((r) => dish(r.item, r.pick)) });
  const all = groups.flatMap((g) => g.dishes);
  return { groups, done: all.reduce((n, d) => n + d.done, 0), total: all.reduce((n, d) => n + d.total, 0) };
}

/** Tapping the dish circle: if not everything is checked, check all; otherwise uncheck all. */
export function toggleDish(d: { ingredients: ShopIngredient[]; state: DishState }): { checkedIngredientIds: string[]; dishChecked: boolean } {
  const checkAll = d.state !== 'all';
  return {
    checkedIngredientIds: checkAll ? d.ingredients.map((i) => i.id) : [],
    dishChecked: d.ingredients.length === 0 ? checkAll : false,
  };
}

/** Tapping one ingredient. Keeps the checked ids in ingredient order. */
export function toggleIngredient(d: { ingredients: ShopIngredient[]; checked: Set<string> }, ingredientId: string): string[] {
  const next = new Set(d.checked);
  if (next.has(ingredientId)) next.delete(ingredientId);
  else next.add(ingredientId);
  return d.ingredients.filter((i) => next.has(i.id)).map((i) => i.id);
}
