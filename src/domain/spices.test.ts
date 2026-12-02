import { describe, expect, it } from 'vitest';
import { DEFAULT_SPICES, matchSpice, mergeSpices, spiceLine } from './spices';

describe('spices', () => {
  it('starts with 30 different spices, alphabetical', () => {
    expect(DEFAULT_SPICES).toHaveLength(30);
    expect(mergeSpices(DEFAULT_SPICES, [])).toEqual(DEFAULT_SPICES);
  });

  it('adds a new spice in order, and never repeats one', () => {
    expect(mergeSpices(['Cumin', 'Salt'], ['  Za’atar ', 'cumin', ''])).toEqual(['Cumin', 'Salt', 'Za’atar']);
  });

  it('typing a spice that is already listed uses the listed spelling', () => {
    expect(matchSpice(['Black pepper'], ' black  PEPPER ')).toBe('Black pepper');
    expect(matchSpice(['Salt'], ' Sumac ')).toBe('Sumac');
  });

  it('shows as a list with commas', () => {
    expect(spiceLine(['Salt', 'Cumin'])).toBe('Cumin, Salt');
    expect(spiceLine(undefined)).toBe('');
  });
});
