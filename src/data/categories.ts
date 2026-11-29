import type { CategoryColorKey } from '../domain/categoryColors';
import { db, newId } from './db';
import { getSettings } from './settings';
import type { Category } from './types';

export async function listCategories(): Promise<Category[]> {
  return db.categories.orderBy('sortOrder').toArray();
}

/** New categories go last and are never the Dinner category. */
export async function createCategory(name: string, colorKey: CategoryColorKey): Promise<Category> {
  const last = await db.categories.orderBy('sortOrder').last();
  const category: Category = {
    id: newId(),
    name: name.trim(),
    colorKey,
    sortOrder: (last?.sortOrder ?? -1) + 1,
    isDinner: false,
  };
  await db.categories.add(category);
  return category;
}

/** Whether the Dinner category may be deleted right now (SPEC 5.10). */
export async function canDeleteCategory(category: Category): Promise<boolean> {
  if (!category.isDinner) return true;
  return !(await getSettings()).weeklyDinnerPlanner;
}
