import { useSettings } from '../data/settings';
import { type CategoryColorClassKey, type CategoryColorKey, displayColorKey } from '../domain/categoryColors';

/**
 * Returns a function giving the color a category is drawn with (SPEC 9.2.1): Dinner uses the brand
 * set while the weekly dinner planner is on. The planner defaults to on, so assume on while loading.
 */
export function useCategoryColor(): (category: { colorKey: CategoryColorKey; isDinner?: boolean }) => CategoryColorClassKey {
  const weeklyDinnerPlanner = useSettings()?.weeklyDinnerPlanner ?? true;
  return (category) => displayColorKey(category, weeklyDinnerPlanner);
}
