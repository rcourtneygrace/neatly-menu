/**
 * Meal History: every dish that isn't on the Meal Plan — one-offs written in for a week and meals
 * removed from the Meal Plan. Nothing leaves it unless you delete it there.
 * The same dish (name + category) shows once, the newest; the older copies come along as `olderIds`
 * so saving or deleting tidies them too. A dish saved on the Meal Plan under the same name and
 * category is left out. A dish is left out when `hide` is true for any of its copies.
 */

interface ItemLike {
  id: string;
  name: string;
  categoryId: string;
  isOneOff: boolean;
  createdAt: number;
  removedAt?: number;
}

export interface HistoryEntry<T extends ItemLike> {
  item: T;
  olderIds: string[];
}

const keyOf = (i: ItemLike) => `${i.categoryId}\u0000${i.name.trim().toLocaleLowerCase()}`;

/** When it went into history: removed from the Meal Plan, or written in. */
export const historyTime = (i: { createdAt: number; removedAt?: number }) => i.removedAt ?? i.createdAt;

export function mealHistory<T extends ItemLike>(items: T[], hide: (item: T) => boolean = () => false): HistoryEntry<T>[] {
  const saved = new Set(items.filter((i) => !i.isOneOff).map(keyOf));
  const groups = new Map<string, T[]>();
  for (const i of items) {
    if (!i.isOneOff) continue;
    const k = keyOf(i);
    if (saved.has(k)) continue;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  const out: HistoryEntry<T>[] = [];
  for (const group of groups.values()) {
    if (group.some(hide)) continue;
    group.sort((a, b) => historyTime(b) - historyTime(a) || b.id.localeCompare(a.id));
    out.push({ item: group[0], olderIds: group.slice(1).map((i) => i.id) });
  }
  return out.sort((a, b) => historyTime(b.item) - historyTime(a.item));
}
