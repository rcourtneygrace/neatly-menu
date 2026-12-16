/**
 * Prep List (SPEC 5.7.1, Figma "New Edit Recipe Screen with prep"): one combined list of everything
 * made ahead for this week's plan.
 *
 * - Each planned meal (a dinner, a pick, an extra) uses one of each of its Prep ahead items.
 *   Duplicates merge: Tacos + Fajitas = 2 Shredded chicken.
 * - "On hand" is what's left from earlier weeks, counted at the start of this week.
 *   Enough on hand → "Already stocked", not a to-do. Running short → make just the difference.
 * - Checking off records how many were made; the extra is saved for later weeks (rolled at the weekly reset).
 */

export interface PrepPick {
  itemId: string;
}
export interface PrepItem {
  id: string;
  name: string;
  prep?: string[];
}

/** This week's check-offs and – / + changes, by prep name. Only counts for `weekStart`. */
export interface PrepWeek {
  weekStart: string;
  /** Checked off: how many were made. */
  made: Record<string, number>;
  /** The amount picked with – / + before checking off (default: what's missing). */
  amounts: Record<string, number>;
}

export interface PrepNeed {
  name: string;
  /** How many this week's plan uses. */
  count: number;
  /** The meals that use it, in plan order, each once. */
  sources: string[];
}

/** What this week's plan uses, by prep name, alphabetical. */
export function prepNeeds(picks: PrepPick[], itemsById: Map<string, PrepItem>): PrepNeed[] {
  const byName = new Map<string, PrepNeed>();
  for (const pick of picks) {
    const item = itemsById.get(pick.itemId);
    for (const name of item?.prep ?? []) {
      const need = byName.get(name) ?? { name, count: 0, sources: [] };
      need.count += 1;
      if (!need.sources.includes(item!.name)) need.sources.push(item!.name);
      byName.set(name, need);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export interface PrepRow extends PrepNeed {
  /** On hand from earlier weeks. */
  have: number;
  /** What's missing: count − have (at least 0). */
  missing: number;
  /** The stepper: the – / + amount, or what's missing. */
  amount: number;
  /** Set when checked off. */
  made?: number;
}

export interface PrepList {
  /** To make, with the checked-off ones last. */
  todo: PrepRow[];
  /** Enough on hand: nothing to make this week. */
  stocked: PrepRow[];
}

/** Applies a PrepWeek only when it belongs to `week`. */
export function weekState(state: PrepWeek | undefined, week: string): PrepWeek {
  return state?.weekStart === week ? state : { weekStart: week, made: {}, amounts: {} };
}

export function buildPrepList(needs: PrepNeed[], stock: Record<string, number>, state: PrepWeek): PrepList {
  const open: PrepRow[] = [];
  const done: PrepRow[] = [];
  const stocked: PrepRow[] = [];
  for (const need of needs) {
    const have = Math.max(0, stock[need.name] ?? 0);
    const missing = Math.max(0, need.count - have);
    const made = state.made[need.name];
    const row: PrepRow = { ...need, have, missing, amount: made ?? state.amounts[need.name] ?? missing, made };
    if (made !== undefined) done.push(row);
    else if (missing === 0) stocked.push(row);
    else open.push(row);
  }
  return { todo: [...open, ...done], stocked };
}

/** The line under a to-do: who it's for, or how short you are. */
export function prepRowNote(row: PrepRow): { text: string; short: boolean } {
  if (row.have > 0 && row.made === undefined) return { text: `need ${row.count} · you have ${row.have} left`, short: true };
  return { text: `for ${row.sources.join(', ')}`, short: false };
}

/** After making `made`: what's saved for later weeks. */
export function savedForLater(row: Pick<PrepRow, 'count' | 'have'>, made: number): number {
  return Math.max(0, row.have + made - row.count);
}

/** "This week uses 2 · 6 saved for later" (or just the first part when nothing is left over). */
export function madeSummary(row: Pick<PrepRow, 'count' | 'have'>, made: number): string {
  const saved = savedForLater(row, made);
  return `This week uses ${row.count}${saved ? ` · ${saved} saved for later` : ''}`;
}

/**
 * The weekly reset: what's on hand for next week. Each name the ending week used loses what it used
 * and gains what was made; names it didn't use keep their count. Zeros are dropped.
 */
export function rollStock(stock: Record<string, number>, needs: PrepNeed[], made: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = { ...stock };
  const used = new Map(needs.map((n) => [n.name, n.count]));
  for (const name of new Set([...used.keys(), ...Object.keys(made)])) {
    next[name] = Math.max(0, (stock[name] ?? 0) + (made[name] ?? 0) - (used.get(name) ?? 0));
  }
  for (const [name, n] of Object.entries(next)) if (!(n > 0)) delete next[name];
  return next;
}
