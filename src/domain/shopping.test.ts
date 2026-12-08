import { describe, expect, it } from 'vitest';
import { buildShoppingList, dishState, makeDish, toggleDish, toggleIngredient } from './shopping';

const categories = [
  { id: 'lunch', name: 'Lunch', colorKey: 'amber', sortOrder: 1, isDinner: false },
  { id: 'dinner', name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true },
];
const items = [
  { id: 'tacos', name: 'Chicken Tacos', categoryId: 'dinner', isOneOff: false },
  { id: 'salmon', name: 'Sheet-Pan Salmon', categoryId: 'dinner', isOneOff: false },
  { id: 'burger', name: 'Burger Night', categoryId: 'dinner', isOneOff: false },
  { id: 'wraps', name: 'Turkey Wraps', categoryId: 'lunch', isOneOff: false },
];
const pick = (id: string, itemId: string, extra: object = {}) => ({
  id,
  itemId,
  addedAt: 0,
  checkedIngredientIds: [] as string[],
  dishChecked: false,
  ...extra,
});
const ingredientsByItem = new Map([
  ['tacos', [{ id: 't1', text: 'Tortillas' }, { id: 't2', text: 'Limes' }, { id: 't3', text: 'Cotija' }, { id: 't4', text: 'Salsa' }]],
  ['salmon', [{ id: 's1', text: 'Salmon' }, { id: 's2', text: 'Lemons' }]],
  ['wraps', [{ id: 'w1', text: 'Limes' }]],
]);
const picks = [
  pick('p1', 'tacos', { night: 6, checkedIngredientIds: ['t1', 't2'] }),
  pick('p2', 'salmon', { night: 1 }),
  pick('p3', 'burger', { addedAt: 5 }), // no night
  pick('p4', 'wraps', { checkedIngredientIds: ['w1'] }),
];

describe('buildShoppingList', () => {
  const list = buildShoppingList({ categories, items, picks, ingredientsByItem });

  it('puts Dinner first in slot order, then dinners without a night, then other categories', () => {
    expect(list.groups.map((g) => g.category.id)).toEqual(['dinner', 'lunch']);
    expect(list.groups[0].dishes.map((d) => d.item.id)).toEqual(['salmon', 'tacos', 'burger']);
  });

  it('keeps each dish’s own ingredients (Limes is not merged)', () => {
    const limes = list.groups.flatMap((g) => g.dishes).flatMap((d) => d.ingredients).filter((i) => i.text === 'Limes');
    expect(limes).toHaveLength(2);
  });

  it('counts checked out of total; a dish with no ingredients counts as one', () => {
    expect(list.total).toBe(4 + 2 + 1 + 1);
    expect(list.done).toBe(2 + 0 + 0 + 1);
  });
});

describe('dish state and toggling', () => {
  const ings = ingredientsByItem.get('tacos')!;

  it('None / Partial / All', () => {
    expect(dishState(0, 4)).toBe('none');
    expect(dishState(2, 4)).toBe('partial');
    expect(dishState(4, 4)).toBe('all');
  });

  it('the circle checks everything unless everything is checked, then unchecks all', () => {
    const partial = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t2'] }), ings);
    expect(partial.state).toBe('partial');
    expect(toggleDish(partial).checkedIngredientIds).toEqual(['t1', 't2', 't3', 't4']);
    const all = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t1', 't2', 't3', 't4'] }), ings);
    expect(toggleDish(all).checkedIngredientIds).toEqual([]);
  });

  it('a dish with no ingredients toggles dishChecked', () => {
    const d = makeDish(items[2], pick('p', 'burger'), []);
    expect(d.state).toBe('none');
    expect(toggleDish(d)).toEqual({ checkedIngredientIds: [], haveIngredientIds: [], dishChecked: true });
    const done = makeDish(items[2], pick('p', 'burger', { dishChecked: true }), []);
    expect(done.state).toBe('all');
    expect(toggleDish(done).dishChecked).toBe(false);
  });

  it('toggles one ingredient, keeping ingredient order', () => {
    const d = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t3'] }), ings);
    expect(toggleIngredient(d, 't1').checkedIngredientIds).toEqual(['t1', 't3']);
    expect(toggleIngredient(d, 't3').checkedIngredientIds).toEqual([]);
  });

  it('"Have it" counts as done, is separate from bought, and tapping clears it', () => {
    const d = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t1'], haveIngredientIds: ['t2'] }), ings);
    expect([...d.bought]).toEqual(['t1']);
    expect([...d.have]).toEqual(['t2']);
    expect(d.done).toBe(2);
    // In "have" mode a tap marks have; in either mode tapping a done one clears it.
    expect(toggleIngredient(d, 't3', 'have')).toEqual({ checkedIngredientIds: ['t1'], haveIngredientIds: ['t2', 't3'] });
    expect(toggleIngredient(d, 't3', 'buy')).toEqual({ checkedIngredientIds: ['t1', 't3'], haveIngredientIds: ['t2'] });
    expect(toggleIngredient(d, 't2', 'buy')).toEqual({ checkedIngredientIds: ['t1'], haveIngredientIds: [] });
    expect(toggleIngredient(d, 't1', 'have')).toEqual({ checkedIngredientIds: [], haveIngredientIds: ['t2'] });
  });

  it('the circle marks the rest with the mode and keeps what is done; when all done it clears both', () => {
    const d = makeDish(items[0], pick('p', 'tacos', { haveIngredientIds: ['t2'] }), ings);
    expect(toggleDish(d)).toMatchObject({ checkedIngredientIds: ['t1', 't3', 't4'], haveIngredientIds: ['t2'] });
    const b = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t1'] }), ings);
    expect(toggleDish(b, 'have')).toMatchObject({ checkedIngredientIds: ['t1'], haveIngredientIds: ['t2', 't3', 't4'] });
    const all = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['t1', 't3', 't4'], haveIngredientIds: ['t2'] }), ings);
    expect(all.state).toBe('all');
    expect(toggleDish(all)).toMatchObject({ checkedIngredientIds: [], haveIngredientIds: [] });
  });

  it('ignores checks for ingredients that were removed by an edit', () => {
    const d = makeDish(items[0], pick('p', 'tacos', { checkedIngredientIds: ['gone', 't1'] }), ings);
    expect(d.done).toBe(1);
    expect(d.state).toBe('partial');
  });
});
