/// <reference types="node" />
import { afterEach, describe, expect, it } from 'vitest';
import { dayBefore, isReminderDue, isResetDue, nextReset, shiftNight } from './reset';
import { currentWeekKey, weekKey, weekStartDate } from './week';

const originalTZ = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTZ;
});

function inZone<T>(tz: string, fn: () => T): T {
  process.env.TZ = tz;
  return fn();
}

describe('nextReset / weekStart across reset days', () => {
  it.each([
    [0, '00:00', '2026-12-06T00:00'], // Sunday midnight
    [1, '00:00', '2026-11-30T00:00'], // Monday
    [3, '18:30', '2026-12-02T18:30'], // Wednesday evening
    [6, '23:59', '2026-12-05T23:59'], // Saturday late
  ])('reset day %i at %s', (day, time, expected) => {
    inZone('America/New_York', () => {
      const now = new Date(2026, 10, 29, 12, 0); // Sunday Nov 29, noon
      expect(weekKey(nextReset(now, day, time))).toBe(expected);
    });
  });

  it('a reset is due once its moment passes, and not again until the next', () => {
    inZone('America/Chicago', () => {
      const last = new Date(2026, 10, 29, 0, 0); // reset at Sunday midnight
      expect(isResetDue(new Date(2026, 11, 5, 23, 59), last, 0, '00:00')).toBe(false);
      expect(isResetDue(new Date(2026, 11, 6, 0, 0), last, 0, '00:00')).toBe(true);
      expect(isResetDue(new Date(2026, 11, 20, 9, 0), last, 0, '00:00')).toBe(true); // app not opened for weeks
    });
  });

  it('first launch mid-week does not reset', () => {
    inZone('Europe/London', () => {
      const firstLaunch = new Date(2026, 11, 2, 15, 0);
      expect(isResetDue(new Date(2026, 11, 3, 9, 0), firstLaunch, 0, '00:00')).toBe(false);
    });
  });
});

describe('time zones and DST', () => {
  it('spring forward: the reset still lands on local Sunday', () => {
    inZone('America/New_York', () => {
      // DST starts Sunday March 8, 2026 at 2:00 AM; reset Sunday 2:30 AM does not exist that day.
      const start = weekStartDate(new Date(2026, 2, 10, 12), 0, '02:30');
      expect(start.getDay()).toBe(0);
      expect(start.getDate()).toBe(8);
    });
  });

  it('fall back: midnight reset is exactly once', () => {
    inZone('America/New_York', () => {
      // DST ends Sunday Nov 1, 2026.
      const last = new Date(2026, 9, 25, 0, 0);
      const next = nextReset(last, 0, '00:00');
      expect(weekKey(next)).toBe('2026-11-01T00:00');
      expect(isResetDue(new Date(2026, 10, 1, 1, 30), next, 0, '00:00')).toBe(false);
    });
  });

  it('southern hemisphere DST (Sydney, April)', () => {
    inZone('Australia/Sydney', () => {
      // DST ends Sunday April 5, 2026 at 3:00 AM.
      expect(currentWeekKey(new Date(2026, 3, 8, 9), 0, '00:00')).toBe('2026-04-05T00:00');
      expect(weekKey(nextReset(new Date(2026, 3, 5, 12), 0, '00:00'))).toBe('2026-04-12T00:00');
    });
  });

  it('uses local time in each zone', () => {
    const at = Date.UTC(2026, 10, 29, 3, 0); // Sunday 03:00 UTC = Saturday evening in New York
    expect(inZone('UTC', () => currentWeekKey(new Date(at), 0, '00:00'))).toBe('2026-11-29T00:00');
    expect(inZone('America/Los_Angeles', () => currentWeekKey(new Date(at), 0, '00:00'))).toBe('2026-11-22T00:00');
    expect(inZone('Asia/Tokyo', () => currentWeekKey(new Date(at), 0, '00:00'))).toBe('2026-11-29T00:00');
  });
});

describe('reminder', () => {
  const s = { reminderEnabled: true, reminderWeekday: 6, reminderTime: '09:00' };

  it('is due after Saturday 9 AM until shown', () => {
    inZone('America/New_York', () => {
      expect(isReminderDue(new Date(2026, 11, 5, 8, 59), { ...s, lastReminderShownAt: new Date(2026, 10, 28, 10).getTime() })).toBe(false);
      expect(isReminderDue(new Date(2026, 11, 5, 9, 0), { ...s, lastReminderShownAt: new Date(2026, 10, 28, 10).getTime() })).toBe(true);
      expect(isReminderDue(new Date(2026, 11, 6, 9, 0), { ...s, lastReminderShownAt: new Date(2026, 11, 5, 9, 30).getTime() })).toBe(false);
    });
  });

  it('is never due when off', () => {
    expect(isReminderDue(new Date(), { ...s, reminderEnabled: false })).toBe(false);
  });

  it('defaults to the day before the reset day', () => {
    expect(dayBefore(0)).toBe(6);
    expect(dayBefore(3)).toBe(2);
  });
});

describe('shiftNight', () => {
  it('keeps the same calendar date when the week start moves', () => {
    inZone('America/New_York', () => {
      const sun = new Date(2026, 10, 29);
      const mon = new Date(2026, 10, 30);
      expect(shiftNight(sun, mon, 2)).toBe(1); // Tuesday
      expect(shiftNight(sun, mon, 0)).toBeUndefined(); // Sunday is outside the Mon–Sun week
    });
  });
});

describe('labels', () => {
  it('formats times and week ranges', async () => {
    const { formatTime, weekRange } = await import('./reset');
    expect(formatTime('00:00')).toBe('12:00 AM');
    expect(formatTime('09:05')).toBe('9:05 AM');
    expect(formatTime('12:30')).toBe('12:30 PM');
    expect(formatTime('18:00')).toBe('6:00 PM');
    expect(weekRange(0)).toBe('Sunday to Saturday');
    expect(weekRange(1)).toBe('Monday to Sunday');
  });
});
