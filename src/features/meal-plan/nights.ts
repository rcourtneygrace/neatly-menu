import { nightDate } from '../../domain/week';

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function nightLabels(week: string, night: number) {
  const d = nightDate(week, night);
  return {
    short: DAY_SHORT[d.getDay()],
    long: DAY_LONG[d.getDay()],
    date: `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`,
  };
}

export function weekdayName(weekday: number): string {
  return DAY_LONG[weekday];
}

/** Nights 0–6 that hold a dinner or a note. */
export function plannedNights(picks: { night?: number }[], notes: { night: number }[]): number {
  const nights = new Set<number>();
  for (const p of picks) if (p.night !== undefined) nights.add(p.night);
  for (const n of notes) nights.add(n.night);
  return nights.size;
}
