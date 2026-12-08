import { describe, expect, it } from 'vitest';
import { buildThisWeek, firstOpenNight } from './thisWeek';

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
  { id: 'p3', itemId: 'salmon', addedAt: 9 }, // no slot (older versions of the app)
  { id: 'p4', itemId: 'yogurt', addedAt: 3 },
  { id: 'p5', itemId: 'trail', addedAt: 1 },
  { id: 'p6', itemId: 'wraps', addedAt: 4 },
];
const notes = [{ id: 'n1', night: 5, text: 'Birthday dinner out' }];

describe('buildThisWeek', () => {
  const view = buildThisWeek({ categories, items, picks, notes });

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

describe('buildThisWeek, empty', () => {
  it('has seven open nights and no groups', () => {
    const view = buildThisWeek({ categories, items, picks: [], notes: [] });
    expect(view.dinner!.nights.every((n) => n.kind === 'open')).toBe(true);
    expect(view.groups).toEqual([]);
    expect(view.total).toBe(0);
  });
});

describe('firstOpenNight', () => {
  it('skips slots with a dinner or a note', () => {
    expect(firstOpenNight([{ night: 0 }, { night: 2 }, {}], [{ night: 1 }])).toBe(3);
  });
  it('is undefined when all 7 are taken', () => {
    expect(firstOpenNight([0, 1, 2, 3, 4].map((night) => ({ night })), [{ night: 5 }, { night: 6 }])).toBeUndefined();
  });
});
