/**
 * Spices and tags: lists the household keeps reusing; each dish stores the names picked for it.
 * The helpers below work for both.
 */

/** The four seasons that version e2486a9 started every household with (removed again, see db.ts v3). */
export const OLD_SEASON_TAGS = ['Fall', 'Spring', 'Summer', 'Winter'];

/** The Prep plan a household starts with (SPEC 5.7.1; carried over from the earlier Prep ahead list). */
export const DEFAULT_PREP = [
  'Chopped cilantro', 'Chopped onions', 'Cooked ground beef', 'Cooked rice', 'Cut veggies', 'Diced peppers', 'Hard-boiled eggs',
  'Marinated chicken', 'Overnight oats', 'Quinoa', 'Roasted potatoes', 'Salad bags', 'Shredded chicken', 'Smoothie packs', 'Washed berries',
];

export const DEFAULT_SPICES = [
  'Allspice', 'Basil', 'Bay leaves', 'Black pepper', 'Cardamom', 'Cayenne', 'Chili powder', 'Cinnamon', 'Cloves', 'Coriander',
  'Cumin', 'Curry powder', 'Dill', 'Garam masala', 'Garlic powder', 'Ginger', 'Italian seasoning', 'Nutmeg', 'Onion powder', 'Oregano',
  'Paprika', 'Parsley', 'Red pepper flakes', 'Rosemary', 'Sage', 'Salt', 'Smoked paprika', 'Taco seasoning', 'Thyme', 'Turmeric',
];

const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

const tidy = (name: string) => name.trim().replace(/\s+/g, ' ');

/** The name as the list already spells it, or the tidied new name. Empty when nothing was typed. */
export function matchSpice(list: string[], name: string): string {
  const clean = tidy(name);
  return list.find((s) => same(s, clean)) ?? clean;
}

/** Both lists together, no repeats (ignoring case); alphabetical, or in the given order (tags). */
export function mergeSpices(list: string[], more: string[], alphabetical = true): string[] {
  const out: string[] = [];
  for (const name of [...list, ...more].map(tidy)) if (name && !out.some((s) => same(s, name))) out.push(name);
  return alphabetical ? out.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })) : out;
}

/** The list with spices renamed (old name → new name). Blank names are ignored; a repeat becomes one. */
export function renameInList(list: string[], renames: Map<string, string>, alphabetical = true): string[] {
  return mergeSpices(list.map((s) => tidy(renames.get(s) ?? '') || s), [], alphabetical);
}

/** The list with one name moved up (-1) or down (+1); unchanged at either end. */
export function moveInList(list: string[], name: string, delta: -1 | 1): string[] {
  const from = list.indexOf(name);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}

/** "Cumin, Paprika, Salt" */
export const spiceLine = (spices: string[] | undefined) => mergeSpices(spices ?? [], []).join(', ');
