import { describe, expect, it } from 'vitest';
import { currentWeekKey, nightDate, weekKey, weekStartDate } from './week';

describe('weekStartDate', () => {
  it('is the most recent Sunday at midnight by default', () => {
    // Wednesday Dec 2, 2026, 3pm
    expect(weekKey(weekStartDate(new Date(2026, 11, 2, 15), 0, '00:00'))).toBe('2026-11-29T00:00');
  });

  it('is today when today is the reset day and the time has passed', () => {
    expect(currentWeekKey(new Date(2026, 10, 29, 0, 0), 0, '00:00')).toBe('2026-11-29T00:00');
  });

  it('is last week when today is the reset day but the time has not come', () => {
    expect(currentWeekKey(new Date(2026, 10, 29, 8, 59), 0, '09:00')).toBe('2026-11-22T09:00');
  });

  it('follows another reset weekday', () => {
    // Reset Saturday 6pm; now Friday Dec 4
    expect(currentWeekKey(new Date(2026, 11, 4, 12), 6, '18:00')).toBe('2026-11-28T18:00');
  });
});

describe('nightDate', () => {
  it('counts nights from the week start', () => {
    const d = nightDate('2026-11-29T00:00', 2);
    expect([d.getMonth(), d.getDate()]).toEqual([11, 1]); // Tuesday, Dec 1
  });
});
