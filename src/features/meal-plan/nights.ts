import { useCatalog, type Catalog } from '../../data/hooks';
import { useSettings } from '../../data/settings';
import { firstOpenNight } from '../../domain/thisWeek';
import { nightDate } from '../../domain/week';

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface NightLabels {
  /** Day column / chip: "Tue", or "3" without weekdays. */
  short: string;
  /** "Tuesday", or "Dinner 3" without weekdays. */
  long: string;
  /** "Dec 1", or "" without weekdays. */
  date: string;
  /** Sheet title: "Tuesday, Dec 1" or "Dinner 3". */
  title: string;
  /** For messages: "on Tuesday" or "for dinner 3". */
  on: string;
}

/**
 * Names for dinner slot 0–6. With the weekly planner on, the slots are the nights of the week;
 * off, they are just Dinner 1–7 (SPEC 6.2).
 */
export function nightLabels(week: string, night: number, weekdays = true): NightLabels {
  if (!weekdays) {
    const n = night + 1;
    return { short: String(n), long: `Dinner ${n}`, date: '', title: `Dinner ${n}`, on: `for dinner ${n}` };
  }
  const d = nightDate(week, night);
  const long = DAY_LONG[d.getDay()];
  const date = `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
  return { short: DAY_SHORT[d.getDay()], long, date, title: `${long}, ${date}`, on: `on ${long}` };
}

/** Whether dinner slots are weekdays (the Weekly dinner planner switch). */
export function useWeekdays(): boolean {
  return useSettings()?.weeklyDinnerPlanner ?? true;
}

/** nightLabels for this week, following the planner switch. */
export function useNightLabels(): (night: number) => NightLabels {
  const week = useCatalog()?.week ?? '';
  const weekdays = useWeekdays();
  return (night) => nightLabels(week, night, weekdays);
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

/**
 * Where a dinner added from the Meal Plan goes without asking: with the planner off, the first open
 * slot of the 7. Undefined means ask with the picker (planner on, or all 7 taken).
 */
export function autoSlot(catalog: Catalog, weekdays: boolean): number | undefined {
  return weekdays ? undefined : firstOpenNight([...catalog.picksByItem.values()], catalog.notes);
}
