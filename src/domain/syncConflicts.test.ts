import { describe, expect, it } from 'vitest';
import { resolveIncoming } from './syncConflicts';

const W = '2026-11-29T00:00';

describe('resolveIncoming', () => {
  it('a newer dinner on a taken night replaces the older one', () => {
    const local = [{ id: 'a', itemId: 'tacos', weekStart: W, night: 2, changedAt: 100 }];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'b', itemId: 'salmon', weekStart: W, night: 2, changedAt: 200 } }, local, []);
    expect(r).toEqual({ skip: false, removePicks: ['a'], removeNotes: [] });
  });

  it('an older dinner for a taken night is ignored, so both phones agree', () => {
    const local = [{ id: 'b', itemId: 'salmon', weekStart: W, night: 2, changedAt: 200 }];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'a', itemId: 'tacos', weekStart: W, night: 2, changedAt: 100 } }, local, []);
    expect(r.skip).toBe(true);
  });

  it('the same meal added on two phones keeps one pick', () => {
    const local = [{ id: 'a', itemId: 'wraps', weekStart: W, changedAt: 100 }];
    const r = resolveIncoming({ kind: 'pick', row: { id: 'b', itemId: 'wraps', weekStart: W, changedAt: 150 } }, local, []);
    expect(r.removePicks).toEqual(['a']);
  });

  it('a note and a dinner on the same night: newest wins either way', () => {
    const notes = [{ id: 'n', weekStart: W, night: 5, changedAt: 300 }];
    expect(resolveIncoming({ kind: 'pick', row: { id: 'p', itemId: 'x', weekStart: W, night: 5, changedAt: 200 } }, [], notes).skip).toBe(true);
    const picks = [{ id: 'p', itemId: 'x', weekStart: W, night: 5, changedAt: 200 }];
    expect(resolveIncoming({ kind: 'note', row: { id: 'n', weekStart: W, night: 5, changedAt: 300 } }, picks, [])).toEqual({
      skip: false,
      removePicks: ['p'],
      removeNotes: [],
    });
  });

  it('ties are broken by id the same way on every phone', () => {
    const a = { id: 'a', itemId: 'x', weekStart: W, night: 1, changedAt: 100 };
    const b = { id: 'b', itemId: 'y', weekStart: W, night: 1, changedAt: 100 };
    expect(resolveIncoming({ kind: 'pick', row: b }, [a], []).skip).toBe(false);
    expect(resolveIncoming({ kind: 'pick', row: a }, [b], []).skip).toBe(true);
  });

  it('the same row coming back, other weeks and other nights are not clashes', () => {
    const local = [
      { id: 'same', itemId: 'x', weekStart: W, night: 1, changedAt: 900 },
      { id: 'other-week', itemId: 'y', weekStart: '2026-12-06T00:00', night: 1, changedAt: 900 },
      { id: 'no-night', itemId: 'z', weekStart: W, changedAt: 900 },
    ];
    expect(resolveIncoming({ kind: 'pick', row: { id: 'same', itemId: 'x', weekStart: W, night: 1, changedAt: 100 } }, local, [])).toEqual({
      skip: false,
      removePicks: [],
      removeNotes: [],
    });
  });
});
