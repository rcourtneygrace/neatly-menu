import { describe, expect, it } from 'vitest';
import { pastOneOffs } from './pastOneOffs';

const item = (id: string, name: string, createdAt: number, isOneOff = true, categoryId = 'dinner') => ({
  id,
  name,
  categoryId,
  isOneOff,
  createdAt,
});

describe('pastOneOffs', () => {
  it('lists one-offs not on This Week, newest first', () => {
    const items = [item('a', 'Lasagna', 1), item('b', 'Pho', 3), item('c', 'Tacos', 2, false), item('d', 'Curry', 2)];
    const list = pastOneOffs(items, (id) => id === 'd');
    expect(list.map((x) => x.item.name)).toEqual(['Pho', 'Lasagna']);
  });

  it('shows a dish written in twice once, keeping the newest', () => {
    const items = [item('a', 'Lasagna', 1), item('b', ' lasagna ', 5), item('c', 'Lasagna', 3, true, 'lunch')];
    const list = pastOneOffs(items, () => false);
    expect(list).toEqual([
      { item: items[1], olderIds: ['a'] },
      { item: items[2], olderIds: [] },
    ]);
  });

  it('leaves out a dish that is on This Week, or already on the Meal Plan', () => {
    const items = [item('a', 'Lasagna', 1), item('b', 'Lasagna', 5), item('c', 'Pho', 2), item('d', 'Pho', 1, false)];
    expect(pastOneOffs(items, (id) => id === 'a')).toEqual([]);
  });
});
