/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORY_COLOR_KEYS, CATEGORY_COLORS, isCategoryColorKey } from './categoryColors';

// Vitest blanks CSS imports, so read the file from disk (tests run from the project root).
const tokens = readFileSync('src/styles/tokens.css', 'utf8');

describe('category colors', () => {
  it('has the 20 palette keys in picker order', () => {
    expect(CATEGORY_COLOR_KEYS).toHaveLength(20);
    expect(new Set(CATEGORY_COLOR_KEYS).size).toBe(20);
    expect(CATEGORY_COLOR_KEYS[0]).toBe('red');
    expect(CATEGORY_COLOR_KEYS[19]).toBe('slate');
  });

  it('tokens.css defines every key with the same values as the table', () => {
    for (const key of CATEGORY_COLOR_KEYS) {
      const c = CATEGORY_COLORS[key];
      expect(c.key).toBe(key);
      const rule = tokens.match(new RegExp(`\\.cat--${key} \\{([^}]*)\\}`))?.[1];
      expect(rule, key).toBeDefined();
      expect(rule).toContain(`--cat-swatch: ${c.swatch};`);
      expect(rule).toContain(`--cat-tint: ${c.tint};`);
      expect(rule).toContain(`--cat-accent-light: ${c.accent};`);
      expect(rule).toContain(`--cat-dark-text: ${c.darkText};`);
    }
  });

  it('recognises keys', () => {
    expect(isCategoryColorKey('pink')).toBe(true);
    expect(isCategoryColorKey('#DB2777')).toBe(false);
  });
});
