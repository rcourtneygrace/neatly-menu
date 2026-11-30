import { describe, expect, it } from 'vitest';
import { mealHistory } from './mealHistory';

const item = (id: string, name: string, createdAt: number, isOneOff = true, categoryId = 'dinner', removedAt?: number) => ({
  id,
  name,
  categoryId,
  isOneOff,
  createdAt,
  removedAt,
});

describe('mealHistory', () => {
  it('lists dishes not on the Meal Plan, newest first, by when they went into history', () => {
    const items = [item('a', 'Lasagna', 1), item('b', 'Pho', 3), item('c', 'Tacos', 2, false), item('e', 'Chili', 0, true, 'dinner', 4)];
    expect(mealHistory(items).map((x) => x.item.name)).toEqual(['Chili', 'Pho', 'Lasagna']);
  });

  it('hides a dish when hide() is true for any copy', () => {
    const items = [item('a', 'Lasagna', 1), item('b', 'Lasagna', 5), item('c', 'Pho', 2)];
    expect(mealHistory(items, (i) => i.id === 'a').map((x) => x.item.name)).toEqual(['Pho']);
  });

  it('shows a dish written in twice once, keeping the newest', () => {
    const items = [item('a', 'Lasagna', 1), item('b', ' lasagna ', 5), item('c', 'Lasagna', 3, true, 'lunch')];
    expect(mealHistory(items)).toEqual([
      { item: items[1], olderIds: ['a'] },
      { item: items[2], olderIds: [] },
    ]);
  });

  it('leaves out a dish already on the Meal Plan', () => {
    const items = [item('c', 'Pho', 2), item('d', 'Pho', 1, false)];
    expect(mealHistory(items)).toEqual([]);
  });
});
