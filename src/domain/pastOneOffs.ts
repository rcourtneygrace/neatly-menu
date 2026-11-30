/**
 * Past one-offs: dishes written in for an earlier week and not on This Week now, so you can
 * save a good one to the Meal Plan or put it back on This Week.
 * The same dish written in more than once shows once (the newest); the older copies come along
 * as `olderIds` so saving or deleting tidies them too. A dish already saved to the Meal Plan
 * under the same name and category is left out.
 */

interface OneOffLike {
  id: string;
  name: string;
  categoryId: string;
  isOneOff: boolean;
  createdAt: number;
}

export interface PastOneOff<T extends OneOffLike> {
  item: T;
  olderIds: string[];
}

const keyOf = (i: OneOffLike) => `${i.categoryId}\u0000${i.name.trim().toLocaleLowerCase()}`;

export function pastOneOffs<T extends OneOffLike>(items: T[], onThisWeek: (itemId: string) => boolean): PastOneOff<T>[] {
  const saved = new Set(items.filter((i) => !i.isOneOff).map(keyOf));
  const groups = new Map<string, T[]>();
  for (const i of items) {
    if (!i.isOneOff) continue;
    const k = keyOf(i);
    if (saved.has(k)) continue;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  const out: PastOneOff<T>[] = [];
  for (const group of groups.values()) {
    if (group.some((i) => onThisWeek(i.id))) continue;
    group.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    out.push({ item: group[0], olderIds: group.slice(1).map((i) => i.id) });
  }
  return out.sort((a, b) => b.item.createdAt - a.item.createdAt);
}
