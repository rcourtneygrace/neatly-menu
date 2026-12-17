import { weekKey, weekStartDate } from './week';

/**
 * Prep List (SPEC 5.7.1, Figma "Prep v3 · your own prep schedule"). Two lists:
 * - the Prep plan: the household's saved library of things they might prep (never cleared);
 * - this week's prep: what they picked from it, each checked or not. It clears at 12:00 AM on the
 *   prep reset day, on its own schedule (not the meal plan's Weekly Reset).
 */

export interface PrepPlanItem {
  id: string;
  name: string;
}

export interface PrepEntry {
  /** A Prep plan item's id. */
  id: string;
  checked: boolean;
}

/** This week's list, tagged with the prep week it belongs to. Another week's list counts as empty. */
export interface PrepThisWeek {
  week: string;
  entries: PrepEntry[];
}

/** Trims and collapses spaces. */
export const cleanPrepName = (name: string) => name.trim().replace(/\s+/g, ' ');
/** Names are unique ignoring case and extra spaces. */
export const prepNameKey = (name: string) => cleanPrepName(name).toLocaleLowerCase();

/** The same id on every phone for the same name (used when names are carried over or seeded). */
export function prepIdFor(name: string): string {
  return `prep-${prepNameKey(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'}`;
}

/** Alphabetical, ignoring case. */
export function sortPlan(plan: PrepPlanItem[]): PrepPlanItem[] {
  return [...plan].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** Builds a Prep plan from names (old prep data, or the starter list): unique, alphabetical. */
export function planFromNames(names: string[]): PrepPlanItem[] {
  const seen = new Set<string>();
  const plan: PrepPlanItem[] = [];
  for (const raw of names) {
    const name = cleanPrepName(raw);
    if (!name || seen.has(prepNameKey(name))) continue;
    seen.add(prepNameKey(name));
    plan.push({ id: prepIdFor(name), name });
  }
  return sortPlan(plan);
}

/** The current prep week: it starts at 12:00 AM on the prep reset day. */
export function prepWeekKey(now: Date, resetWeekday: number): string {
  return weekKey(weekStartDate(now, resetWeekday, '00:00'));
}

/** This week's entries (none when the stored list is from an earlier prep week). */
export function entriesFor(state: PrepThisWeek | undefined, week: string): PrepEntry[] {
  return state?.week === week ? state.entries : [];
}

export interface PrepRow {
  id: string;
  name: string;
  checked: boolean;
}

/** The rows to show: in the order picked, checked ones moved to the bottom. Items no longer in the plan drop out. */
export function prepRows(plan: PrepPlanItem[], entries: PrepEntry[]): PrepRow[] {
  const names = new Map(plan.map((p) => [p.id, p.name]));
  const rows = entries.filter((e) => names.has(e.id)).map((e) => ({ id: e.id, name: names.get(e.id)!, checked: e.checked }));
  return [...rows.filter((r) => !r.checked), ...rows.filter((r) => r.checked)];
}

export function toggleEntry(entries: PrepEntry[], id: string): PrepEntry[] {
  return entries.map((e) => (e.id === id ? { ...e, checked: !e.checked } : e));
}

/**
 * Add picker → Add: this week's list becomes exactly the picked items. Ones already on it keep their
 * place and check; new ones go at the end, alphabetical.
 */
export function setPicked(entries: PrepEntry[], picked: string[], plan: PrepPlanItem[]): PrepEntry[] {
  const want = new Set(picked);
  const kept = entries.filter((e) => want.has(e.id));
  const have = new Set(kept.map((e) => e.id));
  const added = sortPlan(plan.filter((p) => want.has(p.id) && !have.has(p.id))).map((p) => ({ id: p.id, checked: false }));
  return [...kept, ...added];
}

/** Why a new name can't be added, or null when it can. */
export function addNameError(plan: PrepPlanItem[], name: string, exceptId?: string): string | null {
  const key = prepNameKey(name);
  if (!key) return 'Type a name first.';
  if (plan.some((p) => p.id !== exceptId && prepNameKey(p.name) === key)) return 'That’s already in your Prep plan';
  return null;
}
