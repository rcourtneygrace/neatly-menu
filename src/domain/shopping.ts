/**
 * Shopping List (SPEC 5.7), as plain data, derived from This Week.
 * Same grouping and order as This Week: Dinner first in slot order (then dinners with no slot),
 * then the other categories in category order. Notes are left out.
 * Identical ingredients are never merged: each dish keeps its own list.
 * A dinner's extras (sides, snacks…) are tucked inside its dish (owner request 2026-12-14): each keeps its own
 * checks, and the dinner's circle and progress count the dinner and its extras together (`meal`).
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
  /** A dinner's extras (sides, snacks…), in This Week order. Empty for everything else. */
  extras: ShopDish<I, P>[];
  /** The dish and its extras together: what the dish circle and progress line show. */
  meal: { done: number; total: number; state: DishState };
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
  const state = dishState(done, total);
  return { item, pick, ingredients, checked, bought, have, done, total, state, extras: [], meal: { done, total, state } };
}

/** Puts a dinner's extras inside it and counts them into its `meal`. */
export function withExtras<I extends WeekItem, P extends ShopPick>(dish: ShopDish<I, P>, extras: ShopDish<I, P>[]): ShopDish<I, P> {
  const all = [dish, ...extras];
  const done = all.reduce((n, d) => n + d.done, 0);
  const total = all.reduce((n, d) => n + d.total, 0);
  return { ...dish, extras, meal: { done, total, state: dishState(done, total) } };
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
    const meal = (item: I, pick: P, extras: { item: I; pick: P }[] = []) =>
      withExtras(
        dish(item, pick),
        extras.map((e) => dish(e.item, e.pick)),
      );
    const dishes = [
      ...view.dinner.nights.flatMap((n) => (n.kind === 'dish' ? [meal(n.item, n.pick, n.extras)] : [])),
      ...view.dinner.noNight.map((r) => meal(r.item, r.pick, r.extras)),
    ];
    if (dishes.length) groups.push({ category: view.dinner.category, dishes });
  }
  for (const g of view.groups) groups.push({ category: g.category, dishes: g.rows.map((r) => dish(r.item, r.pick)) });
  const all = groups.flatMap((g) => g.dishes);
  return { groups, done: all.reduce((n, d) => n + d.meal.done, 0), total: all.reduce((n, d) => n + d.meal.total, 0) };
}

type DishChecks = { ingredients: ShopIngredient[]; bought: Set<string>; have: Set<string> };

const inOrder = (d: { ingredients: ShopIngredient[] }, ids: Set<string>) => d.ingredients.filter((i) => ids.has(i.id)).map((i) => i.id);

/** What a tap marks, from the switch at the top of the Shopping List. */
export type CheckMode = 'buy' | 'have';

/**
 * Tapping the dish circle: if not everything is done, mark the rest with the current mode (ones already
 * done keep their kind); otherwise clear everything.
 */
export function toggleDish(d: DishChecks & { state: DishState }, mode: CheckMode = 'buy'): ShopChecks & { dishChecked: boolean } {
  const checkAll = d.state !== 'all';
  const bought = new Set(d.bought);
  const have = new Set(d.have);
  if (checkAll) for (const i of d.ingredients) if (!bought.has(i.id) && !have.has(i.id)) (mode === 'have' ? have : bought).add(i.id);
  return {
    checkedIngredientIds: checkAll ? inOrder(d, bought) : [],
    haveIngredientIds: checkAll ? inOrder(d, have) : [],
    dishChecked: d.ingredients.length === 0 ? checkAll : false,
  };
}

/**
 * Tapping one ingredient: marks it with the current mode (bought or have); tapping a done one (either kind)
 * clears it. Ids stay in ingredient order.
 */
export function toggleIngredient(d: DishChecks, ingredientId: string, mode: CheckMode = 'buy'): ShopChecks {
  const bought = new Set(d.bought);
  const have = new Set(d.have);
  const wasDone = bought.delete(ingredientId) || have.delete(ingredientId);
  if (!wasDone) (mode === 'have' ? have : bought).add(ingredientId);
  return { checkedIngredientIds: inOrder(d, bought), haveIngredientIds: inOrder(d, have) };
}

/**
 * Tapping the circle of a dish with extras: if anything in the meal isn't done, mark the rest of the dinner and
 * every extra with the current mode; otherwise clear them all. Returns what to write to each pick.
 */
export function toggleMeal<I extends WeekItem, P extends ShopPick>(
  d: ShopDish<I, P>,
  mode: CheckMode = 'buy',
): { pickId: string; changes: ShopChecks & { dishChecked: boolean } }[] {
  const checkAll = d.meal.state !== 'all';
  return [d, ...d.extras]
    .filter((x) => (checkAll ? x.state !== 'all' : x.state !== 'none'))
    .map((x) => ({ pickId: x.pick.id, changes: toggleDish(x, mode) }));
}
