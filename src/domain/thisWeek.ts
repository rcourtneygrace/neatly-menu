/**
 * What This Week shows (SPEC 5.1), as plain data. Shopping List (M5) uses the same order.
 * A Dinner card with 7 slots, nights 0–6 (dish, note or open), Dinner picks without a slot listed separately
 * (SPEC 6.2), then the other categories that have picks, in category order. The weekly planner switch only
 * changes how the slots are labeled (weekdays or Dinner 1–7), so it isn't an input here.
 * Extras (picks with `withPickId`: sides, snacks… added to a dinner) are listed with their dinner, in category
 * order, and never in their own category's group. Extras whose dinner is gone are left out.
 */

export interface WeekCategory {
  id: string;
  name: string;
  colorKey: string;
  sortOrder: number;
  isDinner: boolean;
}
export interface WeekItem {
  id: string;
  name: string;
  categoryId: string;
  isOneOff: boolean;
}
export interface WeekPick {
  id: string;
  itemId: string;
  night?: number;
  addedAt: number;
  /** Set on an extra: its dinner's pick id. */
  withPickId?: string;
}
export interface WeekNote {
  id: string;
  night: number;
  text: string;
}

export type NightSlot<I extends WeekItem, P extends WeekPick, N extends WeekNote> =
  | { night: number; kind: 'dish'; item: I; pick: P; extras: WeekRow<I, P>[] }
  | { night: number; kind: 'note'; note: N }
  | { night: number; kind: 'open' };

export interface WeekRow<I extends WeekItem, P extends WeekPick> {
  item: I;
  pick: P;
  /** On a Dinner row: the extras on it. */
  extras?: WeekRow<I, P>[];
}

export interface WeekGroup<C extends WeekCategory, I extends WeekItem, P extends WeekPick> {
  category: C;
  rows: WeekRow<I, P>[];
}

export interface ThisWeekView<C extends WeekCategory, I extends WeekItem, P extends WeekPick, N extends WeekNote> {
  /** Present when there is a Dinner category. */
  dinner: {
    category: C;
    nights: NightSlot<I, P, N>[];
    /** Dinner picks with no slot (added by older versions of the app). */
    noNight: WeekRow<I, P>[];
    planned: number;
  } | null;
  groups: WeekGroup<C, I, P>[];
  /** Number of picks on This Week (extras not counted). */
  total: number;
}

export function buildThisWeek<C extends WeekCategory, I extends WeekItem, P extends WeekPick, N extends WeekNote>(input: {
  categories: C[];
  items: I[];
  picks: P[];
  notes: N[];
}): ThisWeekView<C, I, P, N> {
  const categories = [...input.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const itemsById = new Map(input.items.map((i) => [i.id, i]));
  const categoryOrder = new Map(categories.map((c, i) => [c.id, i]));
  const rowsByCategory = new Map<string, WeekRow<I, P>[]>(categories.map((c) => [c.id, []]));
  const extrasByPick = new Map<string, WeekRow<I, P>[]>();
  const byTime = [...input.picks].sort((a, b) => a.addedAt - b.addedAt);
  for (const pick of byTime) {
    const item = itemsById.get(pick.itemId);
    if (!item) continue;
    if (pick.withPickId) {
      const list = extrasByPick.get(pick.withPickId) ?? [];
      list.push({ item, pick });
      extrasByPick.set(pick.withPickId, list);
    } else rowsByCategory.get(item.categoryId)?.push({ item, pick });
  }
  const order = (r: WeekRow<I, P>) => categoryOrder.get(r.item.categoryId) ?? Infinity;
  const extrasOf = (pickId: string) => [...(extrasByPick.get(pickId) ?? [])].sort((a, b) => order(a) - order(b));

  const dinnerCategory = categories.find((c) => c.isDinner);
  let dinner: ThisWeekView<C, I, P, N>['dinner'] = null;
  if (dinnerCategory) {
    const rows = rowsByCategory.get(dinnerCategory.id) ?? [];
    const nights: NightSlot<I, P, N>[] = [];
    for (let night = 0; night < 7; night++) {
      const row = rows.find((r) => r.pick.night === night);
      const note = input.notes.find((n) => n.night === night);
      if (row) nights.push({ night, kind: 'dish', item: row.item, pick: row.pick, extras: extrasOf(row.pick.id) });
      else if (note) nights.push({ night, kind: 'note', note });
      else nights.push({ night, kind: 'open' });
    }
    dinner = {
      category: dinnerCategory,
      nights,
      noNight: rows.filter((r) => r.pick.night === undefined).map((r) => ({ ...r, extras: extrasOf(r.pick.id) })),
      planned: nights.filter((n) => n.kind !== 'open').length,
    };
  }

  const groups = categories
    .filter((c) => !(dinner && c.isDinner))
    .map((category) => ({ category, rows: rowsByCategory.get(category.id) ?? [] }))
    .filter((g) => g.rows.length > 0);

  return { dinner, groups, total: input.picks.filter((p) => !p.withPickId && itemsById.has(p.itemId)).length };
}

/** First of nights 0–6 with no dinner and no note, or undefined when all 7 are taken. */
export function firstOpenNight(picks: { night?: number }[], notes: { night: number }[]): number | undefined {
  // Extras never have a night, so they don't take one.
  for (let night = 0; night < 7; night++) {
    if (!picks.some((p) => p.night === night) && !notes.some((n) => n.night === night)) return night;
  }
  return undefined;
}
