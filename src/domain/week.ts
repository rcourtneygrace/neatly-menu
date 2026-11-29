/**
 * Weeks (SPEC 6.1). A week starts at the most recent reset weekday + time, in local time.
 * Week keys are local "YYYY-MM-DDTHH:mm" strings so they read the same in any time zone the phone moves to.
 */

export const NIGHTS = [0, 1, 2, 3, 4, 5, 6] as const;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseTime(hhmm: string): { hours: number; minutes: number } {
  const [h, m] = hhmm.split(':').map(Number);
  return { hours: h || 0, minutes: m || 0 };
}

/** Start of the week containing `now`. */
export function weekStartDate(now: Date, resetWeekday: number, resetTime: string): Date {
  const { hours, minutes } = parseTime(resetTime);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
  d.setDate(d.getDate() - ((d.getDay() - resetWeekday + 7) % 7));
  if (d > now) d.setDate(d.getDate() - 7);
  return d;
}

export function weekKey(start: Date): string {
  return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}`;
}

export function parseWeekKey(key: string): Date {
  const [date, time] = key.split('T');
  const [y, mo, d] = date.split('-').map(Number);
  const { hours, minutes } = parseTime(time);
  return new Date(y, mo - 1, d, hours, minutes);
}

export function currentWeekKey(now: Date, resetWeekday: number, resetTime: string): string {
  return weekKey(weekStartDate(now, resetWeekday, resetTime));
}

/** Calendar date of a night (0–6) in the week. */
export function nightDate(weekStart: string, night: number): Date {
  const d = parseWeekKey(weekStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + night);
}
