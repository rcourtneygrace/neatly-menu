import { describe, expect, it } from 'vitest';
import { recipeDomain, recipeHref } from './recipe';

describe('recipe links', () => {
  it('adds https to bare links', () => {
    expect(recipeHref('budgetbytes.com/chicken-tacos')).toBe('https://budgetbytes.com/chicken-tacos');
    expect(recipeHref('http://example.com')).toBe('http://example.com');
  });
  it('shows the domain without www', () => {
    expect(recipeDomain('https://www.budgetbytes.com/chicken-tacos/')).toBe('budgetbytes.com');
    expect(recipeDomain('budgetbytes.com/chicken-tacos')).toBe('budgetbytes.com');
  });
});
