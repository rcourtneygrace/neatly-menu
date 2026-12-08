/**
 * The 20 category colors (SPEC 9.2, Figma Design Specs → Category palette).
 * Records store only the key; components read the colors from CSS variables (`.cat--<key>` in tokens.css).
 * This table is the source for names and for the test that checks tokens.css matches.
 */

export const CATEGORY_COLOR_KEYS = [
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'mint',
  'teal',
  'aqua',
  'sky',
  'blue',
  'periwinkle',
  'lavender',
  'purple',
  'orchid',
  'pink',
  'rose',
  'caramel',
  'sand',
  'slate',
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

export interface CategoryColor {
  key: CategoryColorKey;
  name: string;
  /** Color picker only. */
  swatch: string;
  /** Light mode card and header background. */
  tint: string;
  /** Light mode stripes, selected borders, Dinner outline, eyebrows. */
  accent: string;
  /** Dark mode category name and accents. */
  darkText: string;
}

export const CATEGORY_COLORS: Record<CategoryColorKey, CategoryColor> = {
  red: { key: 'red', name: 'Red', swatch: '#F87171', tint: '#FEE2E2', accent: '#DC2626', darkText: '#FCA5A5' },
  orange: { key: 'orange', name: 'Orange', swatch: '#FB923C', tint: '#FFEDD5', accent: '#C2410C', darkText: '#FDBA74' },
  amber: { key: 'amber', name: 'Amber', swatch: '#FBBF24', tint: '#FEF3C7', accent: '#B45309', darkText: '#FCD34D' },
  yellow: { key: 'yellow', name: 'Yellow', swatch: '#FDE047', tint: '#FEF9C3', accent: '#A16207', darkText: '#FDE047' },
  lime: { key: 'lime', name: 'Lime', swatch: '#A3E635', tint: '#ECFCCB', accent: '#4D7C0F', darkText: '#BEF264' },
  green: { key: 'green', name: 'Green', swatch: '#4ADE80', tint: '#DCFCE7', accent: '#15803D', darkText: '#86EFAC' },
  mint: { key: 'mint', name: 'Mint', swatch: '#34D399', tint: '#D1FAE5', accent: '#047857', darkText: '#6EE7B7' },
  teal: { key: 'teal', name: 'Teal', swatch: '#2DD4BF', tint: '#CCFBF1', accent: '#0F766E', darkText: '#5EEAD4' },
  aqua: { key: 'aqua', name: 'Aqua', swatch: '#22D3EE', tint: '#CFFAFE', accent: '#0E7490', darkText: '#67E8F9' },
  sky: { key: 'sky', name: 'Sky', swatch: '#38BDF8', tint: '#E0F2FE', accent: '#0369A1', darkText: '#7DD3FC' },
  blue: { key: 'blue', name: 'Blue', swatch: '#60A5FA', tint: '#DBEAFE', accent: '#2563EB', darkText: '#93C5FD' },
  periwinkle: {
    key: 'periwinkle',
    name: 'Periwinkle',
    swatch: '#818CF8',
    tint: '#E0E7FF',
    accent: '#4F46E5',
    darkText: '#A5B4FC',
  },
  lavender: { key: 'lavender', name: 'Lavender', swatch: '#A78BFA', tint: '#EDE9FE', accent: '#7C3AED', darkText: '#C4B5FD' },
  purple: { key: 'purple', name: 'Purple', swatch: '#C084FC', tint: '#F3E8FF', accent: '#9333EA', darkText: '#D8B4FE' },
  orchid: { key: 'orchid', name: 'Orchid', swatch: '#E879F9', tint: '#FAE8FF', accent: '#C026D3', darkText: '#F0ABFC' },
  pink: { key: 'pink', name: 'Pink', swatch: '#F472B6', tint: '#FCE7F3', accent: '#DB2777', darkText: '#F9A8D4' },
  rose: { key: 'rose', name: 'Rose', swatch: '#FB7185', tint: '#FFE4E6', accent: '#E11D48', darkText: '#FDA4AF' },
  caramel: { key: 'caramel', name: 'Caramel', swatch: '#D9A066', tint: '#F3E8DC', accent: '#9A5B2E', darkText: '#E2BE9A' },
  sand: { key: 'sand', name: 'Sand', swatch: '#D6C7B0', tint: '#F5F5F4', accent: '#78716C', darkText: '#D6D3D1' },
  slate: { key: 'slate', name: 'Slate', swatch: '#94A3B8', tint: '#E2E8F0', accent: '#64748B', darkText: '#CBD5E1' },
};

export function isCategoryColorKey(value: string): value is CategoryColorKey {
  return (CATEGORY_COLOR_KEYS as readonly string[]).includes(value);
}

/**
 * Dinner's fixed brand color (SPEC 9.2.1). Not one of the 20 keys, not in the picker, never stored:
 * Dinner keeps its stored colorKey and only renders with this set while the weekly dinner planner is on.
 * Values live in tokens.css (`.cat--dinner`); this is for names and the Edit Category row.
 */
export const DINNER_COLOR = {
  key: 'dinner',
  name: 'Tidy Folk blue',
  swatch: '#186AA6',
} as const;

/** A palette key, or Dinner's brand set. What a category is drawn with. */
export type CategoryColorClassKey = CategoryColorKey | typeof DINNER_COLOR.key;

/**
 * The color a category is drawn with. Render-time only: while the weekly dinner planner is on, the
 * Dinner category always uses the brand set; otherwise every category uses its stored color.
 */
export function displayColorKey(
  category: { colorKey: CategoryColorKey; isDinner?: boolean },
  weeklyDinnerPlanner: boolean,
): CategoryColorClassKey {
  return category.isDinner && weeklyDinnerPlanner ? DINNER_COLOR.key : category.colorKey;
}

/** CSS class that sets the --cat-* variables for a category's color. */
export function categoryClass(key: CategoryColorClassKey): string {
  return `cat--${key}`;
}

/** First color no category uses yet, so a new category looks different from the others. */
export function suggestColor(used: { colorKey: CategoryColorKey }[]): CategoryColorKey {
  const taken = new Set(used.map((c) => c.colorKey));
  return CATEGORY_COLOR_KEYS.find((k) => !taken.has(k)) ?? 'slate';
}
