import { db } from './db';

export async function setPickChecks(pickId: string, changes: { checkedIngredientIds?: string[]; haveIngredientIds?: string[]; dishChecked?: boolean }): Promise<void> {
  await db.picks.update(pickId, changes);
}

/** Uncheck all (SPEC 5.7). */
export async function uncheckAll(weekStart: string): Promise<void> {
  await db.picks.where('weekStart').equals(weekStart).modify({ checkedIngredientIds: [], haveIngredientIds: [], dishChecked: false });
}
