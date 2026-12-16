import { describe, expect, it } from 'vitest';
import { buildPrepList, madeSummary, prepNeeds, prepRowNote, rollStock, weekState } from './prepList';

const items = new Map(
  [
    { id: 'tacos', name: 'Chicken Tacos', prep: ['Shredded chicken', 'Chopped onions'] },
    { id: 'fajitas', name: 'Chicken Fajitas', prep: ['Shredded chicken', 'Chopped onions', 'Cooked rice'] },
    { id: 'pasta', name: 'Pasta Night', prep: ['Chopped onions'] },
    { id: 'salad', name: 'Courtney Lunch', prep: ['Salad bags'] },
    { id: 'plain', name: 'Burger Night' },
  ].map((i) => [i.id, i]),
);
const W = '2026-12-21T00:00';

describe('prep needs', () => {
  it('merges duplicates and counts each planned meal once per item', () => {
    const needs = prepNeeds([{ itemId: 'tacos' }, { itemId: 'fajitas' }, { itemId: 'pasta' }, { itemId: 'plain' }], items);
    expect(needs.map((n) => [n.name, n.count, n.sources.join(', ')])).toEqual([
      ['Chopped onions', 3, 'Chicken Tacos, Chicken Fajitas, Pasta Night'],
      ['Cooked rice', 1, 'Chicken Fajitas'],
      ['Shredded chicken', 2, 'Chicken Tacos, Chicken Fajitas'],
    ]);
  });

  it('counts the same meal planned twice (two lunches) twice, listing it once', () => {
    const [need] = prepNeeds([{ itemId: 'salad' }, { itemId: 'salad' }], items);
    expect(need).toEqual({ name: 'Salad bags', count: 2, sources: ['Courtney Lunch'] });
  });

  it('is empty when nothing planned needs prep', () => {
    expect(prepNeeds([{ itemId: 'plain' }], items)).toEqual([]);
  });
});

describe('the list', () => {
  const needs = prepNeeds([{ itemId: 'tacos' }, { itemId: 'fajitas' }, { itemId: 'pasta' }], items);

  it('starts each to-do at what this week needs', () => {
    const list = buildPrepList(needs, {}, weekState(undefined, W));
    expect(list.todo.map((r) => [r.name, r.amount])).toEqual([
      ['Chopped onions', 3],
      ['Cooked rice', 1],
      ['Shredded chicken', 2],
    ]);
    expect(list.stocked).toEqual([]);
    expect(prepRowNote(list.todo[2])).toEqual({ text: 'for Chicken Tacos, Chicken Fajitas', short: false });
  });

  it('skips what is stocked and asks only for the difference when short', () => {
    const list = buildPrepList(needs, { 'Cooked rice': 2, 'Shredded chicken': 1 }, weekState(undefined, W));
    expect(list.stocked.map((r) => [r.name, r.have, r.count])).toEqual([['Cooked rice', 2, 1]]);
    const chicken = list.todo.find((r) => r.name === 'Shredded chicken')!;
    expect(chicken.amount).toBe(1);
    expect(prepRowNote(chicken)).toEqual({ text: 'need 2 · you have 1 left', short: true });
  });

  it('uses the – / + amount, and puts checked-off rows last', () => {
    const state = { weekStart: W, made: { 'Chopped onions': 4 }, amounts: { 'Shredded chicken': 5 } };
    const list = buildPrepList(needs, {}, state);
    expect(list.todo.map((r) => [r.name, r.amount, r.made])).toEqual([
      ['Cooked rice', 1, undefined],
      ['Shredded chicken', 5, undefined],
      ['Chopped onions', 4, 4],
    ]);
  });

  it("ignores another week's check-offs", () => {
    const list = buildPrepList(needs, {}, weekState({ weekStart: 'old', made: { 'Cooked rice': 1 }, amounts: {} }, W));
    expect(list.todo.every((r) => r.made === undefined)).toBe(true);
  });

  it('says how many are saved for later', () => {
    expect(madeSummary({ count: 2, have: 0 }, 8)).toBe('This week uses 2 · 6 saved for later');
    expect(madeSummary({ count: 2, have: 1 }, 1)).toBe('This week uses 2');
  });
});

describe('weekly reset', () => {
  it('keeps the extra made, uses up stock, and leaves unused names alone', () => {
    const needs = prepNeeds([{ itemId: 'tacos' }, { itemId: 'fajitas' }], items);
    const next = rollStock({ 'Cooked rice': 3, 'Salad bags': 2, 'Chopped onions': 1 }, needs, { 'Shredded chicken': 8, 'Chopped onions': 1 });
    expect(next).toEqual({ 'Shredded chicken': 6, 'Cooked rice': 2, 'Salad bags': 2 });
  });
});
