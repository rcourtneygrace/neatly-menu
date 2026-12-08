import { describe, expect, it } from 'vitest';
import { arrangeRecipeBox } from './recipeBox';

const dish = (id: string, name: string, createdAt: number, tags?: string[]) => ({ item: { id, name, createdAt, tags } });
const entries = [
  dish('chili', 'Chili', 3, ['Fall', 'Game day']),
  dish('salad', 'apple salad', 1, ['Fall']),
  dish('soup', 'Soup', 2),
  dish('tacos', 'Tacos', 4, ['Old tag']), // its tag was deleted from the list
];
const ingredients: Record<string, number> = { chili: 9, salad: 3, soup: 5, tacos: 0 };
const names = (s: { entries: { item: { id: string } }[] }) => s.entries.map((e) => e.item.id);

describe('arrangeRecipeBox', () => {
  it('by tag: a section per tag that has dishes, A–Z inside, then Other', () => {
    const out = arrangeRecipeBox(entries, 'tag', ['Fall', 'Game day', 'Spring'], (id) => ingredients[id]);
    expect(out.map((s) => s.title)).toEqual(['Fall', 'Game day', 'Other']);
    expect(names(out[0])).toEqual(['salad', 'chili']);
    expect(names(out[2])).toEqual(['soup', 'tacos']);
  });

  it('A–Z, newest first, and fewest ingredients are one list', () => {
    const count = (id: string) => ingredients[id];
    expect(names(arrangeRecipeBox(entries, 'az', [], count)[0])).toEqual(['salad', 'chili', 'soup', 'tacos']);
    expect(names(arrangeRecipeBox(entries, 'newest', [], count)[0])).toEqual(['tacos', 'chili', 'soup', 'salad']);
    expect(names(arrangeRecipeBox(entries, 'easy', [], count)[0])).toEqual(['tacos', 'salad', 'soup', 'chili']);
  });

  it('with no tags, by tag is just Other', () => {
    expect(arrangeRecipeBox(entries, 'tag', [], () => 0).map((s) => s.title)).toEqual(['Other']);
  });
});
