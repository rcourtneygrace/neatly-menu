import { describe, expect, it } from 'vitest';
import { buildThisWeek } from './thisWeek';

const categories = [
  { id: 'snacks', name: 'Snacks', colorKey: 'mint', sortOrder: 2, isDinner: false },
  { id: 'dinner', name: 'Dinner', colorKey: 'pink', sortOrder: 0, isDinner: true },
  { id: 'lunch', name: 'Lunch', colorKey: 'amber', sortOrder: 1, isDinner: false },
  { id: 'drinks', name: 'Drinks', colorKey: 'sky', sortOrder: 3, isDinner: false },
];
const items = [
  { id: 'tacos', name: 'Chicken Tacos', categoryId: 'dinner', isOneOff: false },
  { id: 'salmon', name: 'Sheet-Pan Salmon', categoryId: 'dinner', isOneOff: false },
  { id: 'lasagna', name: 'Spinach Lasagna', categoryId: 'dinner', isOneOff: true },
  { id: 'wraps', name: 'Turkey Wraps', categoryId: 'lunch', isOneOff: false },
  { id: 'trail', name: 'Trail Mix', categoryId: 'snacks', isOneOff: false },
  { id: 'yogurt', name: 'Yogurt', categoryId: 'snacks', isOneOff: false },
];
const picks = [
  { id: 'p1', itemId: 'tacos', night: 0, addedAt: 5 },
  { id: 'p2', itemId: 'lasagna', night: 4, addedAt: 2 },
  { id: 'p3', itemId: 'salmon', addedAt: 9 }, // added while the planner was off
  { id: 'p4', itemId: 'yogurt', addedAt: 3 },
  { id: 'p5', itemId: 'trail', addedAt: 1 },
  { id: 'p6', itemId: 'wraps', addedAt: 4 },
];
const notes = [{ id: 'n1', night: 5, text: 'Birthday dinner out' }];

describe('buildThisWeek, planner on', () => {
  const view = buildThisWeek({ categories, items, picks, notes, planner: true });

  it('fills the seven nights with dishes, notes and open nights', () => {
    expect(view.dinner!.nights.map((n) => n.kind)).toEqual(['dish', 'open', 'open', 'open', 'dish', 'note', 'open']);
    expect(view.dinner!.planned).toBe(3);
  });

  it('lists dinners without a night separately', () => {
    expect(view.dinner!.noNight.map((r) => r.item.id)).toEqual(['salmon']);
  });

  it('shows other categories with picks, in category order, rows in the order added', () => {
    expect(view.groups.map((g) => g.category.id)).toEqual(['lunch', 'snacks']);
    expect(view.groups[1].rows.map((r) => r.item.id)).toEqual(['trail', 'yogurt']);
  });

  it('counts every pick', () => {
    expect(view.total).toBe(6);
  });
});

describe('buildThisWeek, planner off', () => {
  const view = buildThisWeek({ categories, items, picks, notes, planner: false });

  it('has no Dinner card; Dinner is a normal group in its place and notes are hidden', () => {
    expect(view.dinner).toBeNull();
    expect(view.groups.map((g) => g.category.id)).toEqual(['dinner', 'lunch', 'snacks']);
    expect(view.groups[0].rows.map((r) => r.item.id)).toEqual(['lasagna', 'tacos', 'salmon']);
  });
});

describe('buildThisWeek, empty', () => {
  it('has seven open nights and no groups', () => {
    const view = buildThisWeek({ categories, items, picks: [], notes: [], planner: true });
    expect(view.dinner!.nights.every((n) => n.kind === 'open')).toBe(true);
    expect(view.groups).toEqual([]);
    expect(view.total).toBe(0);
  });
});
