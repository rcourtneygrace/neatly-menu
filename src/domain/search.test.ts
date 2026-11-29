import { describe, expect, it } from 'vitest';
import { matchesSearch } from './search';

describe('matchesSearch', () => {
  it('ignores case and accents', () => {
    expect(matchesSearch('Crème Brûlée', 'creme brulee')).toBe(true);
    expect(matchesSearch('Chicken Tacos', 'TACO')).toBe(true);
    expect(matchesSearch('Chicken Tacos', 'salmon')).toBe(false);
    expect(matchesSearch('Anything', '  ')).toBe(true);
  });
});
