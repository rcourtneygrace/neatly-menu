/**
 * Shopping List (SPEC 5.7), as plain data, derived from This Week.
 * Same grouping and order as This Week: Dinner first in slot order (then dinners with no slot),
 * then the other categories in category order. Notes are left out.
 * Identical ingredients are never merged: each dish keeps its own list.
 */
import { buildThisWeek, type WeekCategory, type WeekItem, type WeekNote, type WeekPick } from './thisWeek';

export interface ShopIngredient {
  id: string;
  text: string;
}
export interface ShopPick extends WeekPick {
  /** Ingredients bought. */
  checkedIngredientIds: string[];
  /** Ingredients already at home ("Have it"). Never also in checkedIngredientIds. */
  haveIngredientIds?: string[];
  dishChecked: boolean;
}

/** What tapping or swiping writes back to the pick. */
export interface ShopChecks {
  checkedIngredientIds: string[];
  haveIngredientIds: string[];
}

export type DishState = 'none' | 'partial' | 'all';

export interface ShopDish<I extends WeekItem, P extends ShopPick> {
  item: I;
  pick: P;
  ingredients: ShopIngredient[];
  /** Done ingredients: bought or already have. */
  checked: Set<string>;
  bought: Set<string>;
  have: Set<string>;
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
  const exists = (id: string) => ingredients.some((i) => i.id === id);
  const bought = new Set(pick.checkedIngredientIds.filter(exists));
  const have = new Set((pick.haveIngredientIds ?? []).filter((id) => exists(id) && !bought.has(id)));
  const checked = new Set([...bought, ...have]);
  const total = ingredients.length || 1;
  const done = ingredients.length ? checked.size : pick.dishChecked ? 1 : 0;
  return { item, pick, ingredients, checked, bought, have, done, total, state: dishState(done, total) };
}

export function buildShoppingList<C extends WeekCategory, I extends WeekItem, P extends ShopPick>(input: {
  categories: C[];
  items: I[];
  picks: P[];
  ingredientsByItem: Map<string, ShopIngredient[]>;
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

type DishChecks = { ingredients: ShopIngredient[]; bought: Set<string>; have: Set<string> };

const inOrder = (d: { ingredients: ShopIngredient[] }, ids: Set<string>) => d.ingredients.filter((i) => ids.has(i.id)).map((i) => i.id);

/**
 * Tapping the dish circle: if not everything is done, mark the rest bought (ones you have stay "have");
 * otherwise clear everything.
 */
export function toggleDish(d: DishChecks & { state: DishState }): ShopChecks & { dishChecked: boolean } {
  const checkAll = d.state !== 'all';
  return {
    checkedIngredientIds: checkAll ? d.ingredients.filter((i) => !d.have.has(i.id)).map((i) => i.id) : [],
    haveIngredientIds: checkAll ? inOrder(d, d.have) : [],
    dishChecked: d.ingredients.length === 0 ? checkAll : false,
  };
}

/** Swiping "Have it" on one ingredient: marks it as already at home, or back to not done. */
export function toggleHave(d: DishChecks, ingredientId: string): ShopChecks {
  const bought = new Set(d.bought);
  const have = new Set(d.have);
  bought.delete(ingredientId);
  if (!have.delete(ingredientId)) have.add(ingredientId);
  return { checkedIngredientIds: inOrder(d, bought), haveIngredientIds: inOrder(d, have) };
}

/** Tapping one ingredient: bought, or (if it was bought or "have") back to not done. Ids stay in ingredient order. */
export function toggleIngredient(d: DishChecks, ingredientId: string): ShopChecks {
  const bought = new Set(d.bought);
  const have = new Set(d.have);
  const wasDone = bought.delete(ingredientId) || have.delete(ingredientId);
  if (!wasDone) bought.add(ingredientId);
  return { checkedIngredientIds: inOrder(d, bought), haveIngredientIds: inOrder(d, have) };
}
