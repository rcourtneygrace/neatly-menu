import { type CategoryColorClassKey, type CategoryColorKey, displayColorKey } from '../domain/categoryColors';

/** Returns a function giving the color a category is drawn with (SPEC 9.2.1): Dinner is always the brand set. */
export function useCategoryColor(): (category: { colorKey: CategoryColorKey; isDinner?: boolean }) => CategoryColorClassKey {
  return displayColorKey;
}
