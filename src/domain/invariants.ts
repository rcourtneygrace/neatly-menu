/**
 * The data rules from SPEC 4, checked over a snapshot of the database.
 * Used by tests (and can be used by a debug screen). Returns a list of problems; empty = all good.
 */

interface Snapshot {
  categories: { id: string; isDinner: boolean }[];
  items: { id: string; categoryId: string }[];
  picks: { id?: string; itemId: string; weekStart: string; night?: number; withPickId?: string }[];
  nightNotes: { weekStart: string; night: number }[];
}

export function checkInvariants(s: Snapshot): string[] {
  const problems: string[] = [];

  const dinners = s.categories.filter((c) => c.isDinner).length;
  if (dinners !== 1) problems.push(`expected exactly one Dinner category, found ${dinners}`);

  const categoryIds = new Set(s.categories.map((c) => c.id));
  for (const item of s.items) {
    if (!categoryIds.has(item.categoryId)) problems.push(`item ${item.id} has a missing category`);
  }

  const itemIds = new Set(s.items.map((i) => i.id));
  const pickKeys = new Set<string>();
  const nights = new Map<string, number>();
  const picksById = new Map(s.picks.map((p) => [p.id, p]));
  for (const p of s.picks) {
    if (!itemIds.has(p.itemId)) problems.push(`pick for missing item ${p.itemId}`);
    if (p.withPickId) {
      // An extra: on a dinner that exists, in the same week, once per dinner, with no night of its own.
      const dinner = picksById.get(p.withPickId);
      if (!dinner || dinner.withPickId || dinner.weekStart !== p.weekStart) problems.push(`extra ${p.itemId} has no dinner`);
      if (p.night !== undefined) problems.push(`extra ${p.itemId} has a night`);
      const key = `extra|${p.withPickId}|${p.itemId}`;
      if (pickKeys.has(key)) problems.push(`item ${p.itemId} is on dinner ${p.withPickId} twice`);
      pickKeys.add(key);
      continue;
    }
    const key = `${p.weekStart}|${p.itemId}`;
    if (pickKeys.has(key)) problems.push(`item ${p.itemId} is picked twice in week ${p.weekStart}`);
    pickKeys.add(key);
    if (p.night !== undefined) {
      const n = `${p.weekStart}|${p.night}`;
      nights.set(n, (nights.get(n) ?? 0) + 1);
    }
  }
  for (const note of s.nightNotes) {
    const n = `${note.weekStart}|${note.night}`;
    nights.set(n, (nights.get(n) ?? 0) + 1);
  }
  for (const [n, count] of nights) {
    if (count > 1) problems.push(`night ${n} holds ${count} things`);
  }

  return problems;
}
