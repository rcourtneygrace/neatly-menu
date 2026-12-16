import { describe, expect, it } from 'vitest';
import { detailLabel, detailSummary } from './itemDetails';

const empty = { recipeUrl: '', ingredients: [], spices: [], tags: [] };

describe('detail card summaries', () => {
  it('is empty when nothing is added', () => {
    for (const key of ['recipe', 'ingredients', 'prep', 'notes', 'tags'] as const) expect(detailSummary(key, empty)).toBe('');
  });

  it('shows the recipe domain', () => {
    expect(detailSummary('recipe', { ...empty, recipeUrl: 'https://www.budgetbytes.com/chicken-tacos/' })).toBe('budgetbytes.com');
    expect(detailSummary('recipe', { ...empty, recipeUrl: 'budgetbytes.com/x' })).toBe('budgetbytes.com');
  });

  it('counts ingredients and spices, skipping blank rows', () => {
    const d = { ...empty, ingredients: ['Tortillas', ' ', 'Cotija', 'Limes', 'Salsa'], spices: ['Cumin', 'Chili powder', 'Paprika', 'Garlic'] };
    expect(detailSummary('ingredients', d)).toBe('4 ingredients · 4 spices');
    expect(detailSummary('ingredients', { ...empty, ingredients: ['Limes'] })).toBe('1 ingredient');
    expect(detailSummary('ingredients', { ...empty, spices: ['Cumin'] })).toBe('1 spice');
  });

  it('says Added for notes with text', () => {
    expect(detailSummary('notes', { ...empty, notes: { blocks: [{ type: 'paragraph', spans: [{ text: 'Grab limes' }] }] } })).toBe('Added');
    expect(detailSummary('notes', { ...empty, notes: { blocks: [{ type: 'paragraph', spans: [{ text: '  ' }] }] } })).toBe('');
  });

  it('lists what is made ahead', () => {
    expect(detailSummary('prep', { ...empty, prep: ['Shredded chicken'] })).toBe('Shredded chicken');
    expect(detailSummary('prep', { ...empty, prep: ['Shredded chicken', 'Cooked rice'] })).toBe('Shredded chicken, Cooked rice');
  });

  it('joins tag names with commas', () => {
    expect(detailSummary('tags', { ...empty, tags: ['Kids', 'Fall'] })).toBe('Kids, Fall');
  });

  it('reads each card as its title and state', () => {
    expect(detailLabel('Ingredients', '4 ingredients · 4 spices')).toBe('Ingredients, 4 ingredients · 4 spices');
    expect(detailLabel('Notes', '')).toBe('Notes, empty');
  });
});
