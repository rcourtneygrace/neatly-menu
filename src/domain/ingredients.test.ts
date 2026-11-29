import { describe, expect, it } from 'vitest';
import { parseIngredientLines } from './ingredients';

describe('parseIngredientLines (SPEC 6.5)', () => {
  it('spec example 1', () => {
    expect(
      parseIngredientLines(
        'INGREDIENTS\n1. 2 lb chicken thighs\n• 3 limes, juiced\n- 1 cup crumbled cotija\n\n* 12 street taco tortillas\nSalsa verde (mild)',
      ),
    ).toEqual(['2 lb chicken thighs', '3 limes, juiced', '1 cup crumbled cotija', '12 street taco tortillas', 'Salsa verde (mild)']);
  });

  it('spec example 2', () => {
    expect(parseIngredientLines('For the sauce:\n(1) 2 tbsp soy sauce')).toEqual(['2 tbsp soy sauce']);
  });

  it('spec example 3', () => {
    expect(parseIngredientLines('   \n\n')).toEqual([]);
  });

  it('removes every listed marker, once', () => {
    expect(
      parseIngredientLines(
        '· a\n– b\n— c\n▪ d\n◦ e\n[ ] f\n[x] g\n☐ h\n✓ i\n1) j\na. k\n- - l',
      ),
    ).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', '- l']);
  });

  it('keeps lines word for word, including numbers that are amounts', () => {
    expect(parseIngredientLines('2 lb chicken\n1/2 cup rice\n10 oz. spinach')).toEqual(['2 lb chicken', '1/2 cup rice', '10 oz. spinach']);
  });

  it('handles Windows line endings and "Ingredients:"', () => {
    expect(parseIngredientLines('Ingredients:\r\n- salt\r\npepper')).toEqual(['salt', 'pepper']);
  });

  it('keeps long lines that end with a colon', () => {
    const long = 'Optional garnishes you can add right before serving:';
    expect(parseIngredientLines(long)).toEqual([long]);
  });
});
