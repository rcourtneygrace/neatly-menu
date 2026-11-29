/**
 * Weekly reset and reminder timing (SPEC 6.1, 6.7). All in local time, so DST and time-zone moves
 * follow the phone's clock: "Sunday 12:00 AM" is always local midnight on Sunday.
 */
import { weekStartDate } from './week';

/** The first reset moment after `t`. */
export function nextReset(t: Date, resetWeekday: number, resetTime: string): Date {
  const start = weekStartDate(t, resetWeekday, resetTime);
  const next = new Date(start);
  next.setDate(next.getDate() + 7);
  return next;
}

/** True when a reset time has passed since the last reset (SPEC 6.1 (b)). */
export function isResetDue(now: Date, lastResetAt: Date, resetWeekday: number, resetTime: string): boolean {
  return now >= nextReset(lastResetAt, resetWeekday, resetTime);
}

/** The most recent reminder moment (reminder day + time) at or before `now`. */
export function lastReminderMoment(now: Date, reminderWeekday: number, reminderTime: string): Date {
  return weekStartDate(now, reminderWeekday, reminderTime);
}

/** Show the in-app reminder when its moment has passed and it hasn't been shown since. */
export function isReminderDue(
  now: Date,
  settings: { reminderEnabled: boolean; reminderWeekday: number; reminderTime: string; lastReminderShownAt?: number },
): boolean {
  if (!settings.reminderEnabled) return false;
  const moment = lastReminderMoment(now, settings.reminderWeekday, settings.reminderTime);
  return (settings.lastReminderShownAt ?? 0) < moment.getTime();
}

/** Day before the reset day (default reminder day). */
export function dayBefore(weekday: number): number {
  return (weekday + 6) % 7;
}

/**
 * When the reset day changes, This Week keeps its dinners on the same calendar dates.
 * Returns the new night for an old night, or undefined if that date falls outside the new week.
 */
export function shiftNight(oldWeekStart: Date, newWeekStart: Date, night: number): number | undefined {
  const date = new Date(oldWeekStart.getFullYear(), oldWeekStart.getMonth(), oldWeekStart.getDate() + night);
  const base = new Date(newWeekStart.getFullYear(), newWeekStart.getMonth(), newWeekStart.getDate());
  const diff = Math.round((date.getTime() - base.getTime()) / 86_400_000);
  return diff >= 0 && diff <= 6 ? diff : undefined;
}

export const REMINDER_TEXT = 'Time to pick your menu for the week!';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "12:00 AM", "9:00 AM" from "HH:mm". */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const hour = ((h + 11) % 12) + 1;
  return `${hour}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Sunday to Saturday" for a week starting on `weekday`. */
export function weekRange(weekday: number): string {
  return `${DAYS[weekday]} to ${DAYS[dayBefore(weekday)]}`;
}
