import { describe, expect, it } from 'vitest';
import { importPrompt, importSummary, MAX_IMPORT, parseImport, reviewImport } from './batchImport';

const SAMPLE = `Sure! Here's your list:

\`\`\`
# Chicken Tacos
Recipe: https://example.com/tacos
Tags: Quick, kids
Spices: Cumin, Chili powder
Ingredients:
- 1 lb chicken thighs
- Corn tortillas
Notes:
Warm the tortillas in a dry pan.
- Top with lime

## **Turkey Chili**
**Ingredients:**
1. Ground turkey
2. Beans
\`\`\`
Enjoy!`;

describe('parseImport', () => {
  it('reads dishes and skips chatter and code fences', () => {
    const { dishes, tooMany } = parseImport(SAMPLE);
    expect(tooMany).toBe(false);
    expect(dishes.map((d) => d.name)).toEqual(['Chicken Tacos', 'Turkey Chili']);
    const [tacos, chili] = dishes;
    expect(tacos.recipeUrl).toBe('https://example.com/tacos');
    expect(tacos.tags).toEqual(['Quick', 'kids']);
    expect(tacos.spices).toEqual(['Cumin', 'Chili powder']);
    expect(tacos.ingredients).toEqual(['1 lb chicken thighs', 'Corn tortillas']);
    expect(tacos.notes?.blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'Warm the tortillas in a dry pan.' }] },
      { type: 'bullet', spans: [{ text: 'Top with lime' }] },
    ]);
    // "Enjoy!" after the closing fence is left out.
    expect(chili.ingredients).toEqual(['Ground turkey', 'Beans']);
  });

  it('keeps a dish with only a name, drops bad links and "None"', () => {
    const { dishes } = parseImport('# Toast\n# Soup\nRecipe: javascript:alert(1)\nTags: None\nSpices: n/a');
    expect(dishes).toEqual([
      { name: 'Toast', tags: [], spices: [], ingredients: [] },
      { name: 'Soup', tags: [], spices: [], ingredients: [] },
    ]);
  });

  it('caps a paste', () => {
    const text = Array.from({ length: MAX_IMPORT + 5 }, (_, i) => `# Dish ${i}`).join('\n');
    const { dishes, tooMany } = parseImport(text);
    expect(dishes).toHaveLength(MAX_IMPORT);
    expect(tooMany).toBe(true);
  });

  it('finds nothing in text without "# " names', () => {
    expect(parseImport('Chicken tacos, turkey chili').dishes).toEqual([]);
  });
});

describe('reviewImport', () => {
  it('flags names already in the category or repeated, and new tags and spices', () => {
    const { dishes } = parseImport('# chicken  tacos\nTags: quick, Spicy\nSpices: cumin, Sumac\n# Soup\n# SOUP');
    const rows = reviewImport(dishes, ['Chicken Tacos'], ['Quick'], ['Cumin']);
    expect(rows.map((r) => r.duplicate)).toEqual([true, false, true]);
    expect(rows[0].dish.tags).toEqual(['Quick', 'Spicy']);
    expect(rows[0].newTags).toEqual(['Spicy']);
    expect(rows[0].dish.spices).toEqual(['Cumin', 'Sumac']);
    expect(rows[0].newSpices).toEqual(['Sumac']);
  });
});

describe('summary and prompt', () => {
  it('summarizes a dish', () => {
    expect(importSummary(parseImport(SAMPLE).dishes[0])).toBe('2 ingredients · 2 spices · 2 tags · recipe link · notes');
    expect(importSummary({ name: 'Toast', tags: [], spices: [], ingredients: [] })).toBe('Just the name');
  });

  it("names the category and the household's tags and spices", () => {
    const p = importPrompt('Lunch', ['Quick'], ['Cumin', 'Paprika']);
    expect(p).toContain('list of Lunch ideas');
    expect(p).toContain('Tags I use: Quick');
    expect(p).toContain('Spices I have: Cumin, Paprika');
    expect(importPrompt('Lunch', [], [])).toContain('Tags I use: (none yet)');
  });

  it('its own example parses', () => {
    const p = importPrompt('Lunch', [], []);
    const example = p.slice(p.indexOf('# Dish name'), p.indexOf('\n\nRules:'));
    const [dish] = parseImport(example).dishes;
    expect(dish.name).toBe('Dish name');
    expect(dish.ingredients).toEqual(['First ingredient', 'Second ingredient']);
  });
});
