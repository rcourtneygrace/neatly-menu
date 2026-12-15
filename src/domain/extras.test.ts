import { describe, expect, it } from 'vitest';
import { checkInvariants } from './invariants';
import { buildShoppingList } from './shopping';
import { resolveIncoming } from './syncConflicts';
import { buildThisWeek } from './thisWeek';

/** Extras on a dinner: sides, snacks, drinks… (owner request 2026-12-14). */

const W = '2026-11-29T00:00';
const categories = [
  { id: 'dinner', name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true },
  { id: 'snacks', name: 'Snacks', colorKey: 'mint', sortOrder: 2, isDinner: false },
  { id: 'sides', name: 'Sides', colorKey: 'orange', sortOrder: 1, isDinner: false },
];
const items = [
  { id: 'fajitas', name: 'Chicken Fajitas', categoryId: 'dinner', isOneOff: false },
  { id: 'pasta', name: 'Pasta Night', categoryId: 'dinner', isOneOff: false },
  { id: 'rice', name: 'Mexican rice', categoryId: 'sides', isOneOff: false },
  { id: 'chips', name: 'Chips & guac', categoryId: 'snacks', isOneOff: false },
  { id: 'bread', name: 'Garlic bread', categoryId: 'sides', isOneOff: false },
];
const pick = (p: { id: string; itemId: string; night?: number; withPickId?: string; addedAt: number }) => ({
  weekStart: W,
  checkedIngredientIds: [] as string[],
  dishChecked: false,
  ...p,
});
const picks = [
  pick({ id: 'tue', itemId: 'fajitas', night: 2, addedAt: 1 }),
  pick({ id: 'sat', itemId: 'pasta', night: 6, addedAt: 2 }),
  pick({ id: 'x1', itemId: 'chips', withPickId: 'tue', addedAt: 3 }),
  pick({ id: 'x2', itemId: 'rice', withPickId: 'tue', addedAt: 4 }),
  pick({ id: 'x3', itemId: 'bread', withPickId: 'sat', addedAt: 5 }),
  pick({ id: 'x4', itemId: 'bread', withPickId: 'tue', addedAt: 6 }),
  pick({ id: 'own', itemId: 'chips', addedAt: 7 }), // also on This Week by itself
  pick({ id: 'orphan', itemId: 'rice', withPickId: 'gone', addedAt: 8 }),
];

describe('extras on This Week', () => {
  const view = buildThisWeek({ categories, items, picks, notes: [] });
  const tue = view.dinner!.nights[2];

  it('lists a dinner’s extras with it, in category order, then the order they were added', () => {
    expect(tue.kind === 'dish' && tue.extras.map((e) => e.pick.id)).toEqual(['x2', 'x4', 'x1']);
  });

  it('keeps extras out of the category groups and the count; an item can still be picked by itself', () => {
    expect(view.groups.map((g) => [g.category.id, g.rows.map((r) => r.pick.id)])).toEqual([['snacks', ['own']]]);
    expect(view.total).toBe(3);
  });

  it('the same item can go with two dinners', () => {
    const sat = view.dinner!.nights[6];
    expect(sat.kind === 'dish' && sat.extras.map((e) => e.item.id)).toEqual(['bread']);
  });
});

describe('extras on the Shopping List', () => {
  it('come right after their dinner, each with its own checks, and say which dinner', () => {
    const list = buildShoppingList({ categories, items, picks, ingredientsByItem: new Map() });
    const dinner = list.groups[0];
    expect(dinner.dishes.map((d) => [d.pick.id, d.withDish?.id])).toEqual([
      ['tue', undefined],
      ['x2', 'fajitas'],
      ['x4', 'fajitas'],
      ['x1', 'fajitas'],
      ['sat', undefined],
      ['x3', 'pasta'],
    ]);
    expect(list.groups[1].dishes.map((d) => d.pick.id)).toEqual(['own']);
  });
});

describe('extras and the data rules', () => {
  const snap = (p: typeof picks) => ({
    categories,
    items,
    picks: p.filter((x) => x.id !== 'orphan'),
    nightNotes: [],
  });
  it('allows the same item on two dinners and by itself', () => {
    expect(checkInvariants(snap(picks))).toEqual([]);
  });
  it('flags an extra with no dinner, or twice on one dinner', () => {
    expect(checkInvariants({ ...snap(picks), picks: picks })).toContain('extra rice has no dinner');
    expect(checkInvariants(snap([...picks, pick({ id: 'dup', itemId: 'rice', withPickId: 'tue', addedAt: 9 })]))).toContain(
      'item rice is on dinner tue twice',
    );
  });
});

describe('extras between two phones', () => {
  it('an extra never clashes with the item’s own pick or with extras on other dinners', () => {
    const local = [
      { id: 'own', itemId: 'bread', weekStart: W, changedAt: 900 },
      { id: 'x3', itemId: 'bread', weekStart: W, withPickId: 'sat', changedAt: 900 },
    ];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'x4', itemId: 'bread', weekStart: W, withPickId: 'tue', changedAt: 1 } }, local, []);
    expect(r).toEqual({ skip: false, removePicks: [], removeNotes: [] });
  });
  it('the same extra added to one dinner on two phones keeps one', () => {
    const local = [{ id: 'a', itemId: 'bread', weekStart: W, withPickId: 'tue', changedAt: 100 }];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'b', itemId: 'bread', weekStart: W, withPickId: 'tue', changedAt: 200 } }, local, []);
    expect(r.removePicks).toEqual(['a']);
  });
  it('a dinner pick ignores extras of the same item', () => {
    const local = [{ id: 'x', itemId: 'bread', weekStart: W, withPickId: 'tue', changedAt: 900 }];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'own', itemId: 'bread', weekStart: W, changedAt: 1 } }, local, []);
    expect(r.skip).toBe(false);
    expect(r.removePicks).toEqual([]);
  });
});
