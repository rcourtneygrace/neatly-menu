import { describe, expect, it } from 'vitest';
import { checkInvariants } from './invariants';

const base = {
  categories: [
    { id: 'd', isDinner: true },
    { id: 'l', isDinner: false },
  ],
  items: [
    { id: 'tacos', categoryId: 'd' },
    { id: 'salmon', categoryId: 'd' },
    { id: 'wraps', categoryId: 'l' },
  ],
  picks: [
    { itemId: 'tacos', weekStart: 'w', night: 0 },
    { itemId: 'wraps', weekStart: 'w' },
  ],
  nightNotes: [{ weekStart: 'w', night: 5 }],
};

describe('checkInvariants', () => {
  it('passes good data', () => {
    expect(checkInvariants(base)).toEqual([]);
  });

  it('needs exactly one Dinner category', () => {
    expect(checkInvariants({ ...base, categories: [{ id: 'd', isDinner: false }, { id: 'l', isDinner: false }] })).toContain(
      'expected exactly one Dinner category, found 0',
    );
    expect(checkInvariants({ ...base, categories: [{ id: 'd', isDinner: true }, { id: 'l', isDinner: true }] })).toContain(
      'expected exactly one Dinner category, found 2',
    );
  });

  it('allows one thing per night', () => {
    const twoDinners = { ...base, picks: [...base.picks, { itemId: 'salmon', weekStart: 'w', night: 0 }] };
    expect(checkInvariants(twoDinners)).toContain('night w|0 holds 2 things');
    const noteAndDinner = { ...base, nightNotes: [{ weekStart: 'w', night: 0 }] };
    expect(checkInvariants(noteAndDinner)).toContain('night w|0 holds 2 things');
  });

  it('allows an item only once per week', () => {
    const dup = { ...base, picks: [...base.picks, { itemId: 'wraps', weekStart: 'w' }] };
    expect(checkInvariants(dup)).toContain('item wraps is picked twice in week w');
    const nextWeek = { ...base, picks: [...base.picks, { itemId: 'wraps', weekStart: 'w2' }] };
    expect(checkInvariants(nextWeek)).toEqual([]);
  });
});
