import type { CategoryColorKey } from '../domain/categoryColors';

/** SPEC section 4. Records hold ids, never other records; colors are stored as keys. */

export interface Category {
  id: string;
  name: string;
  colorKey: CategoryColorKey;
  sortOrder: number;
  /** Exactly one category is the Dinner category. */
  isDinner: boolean;
}

/** One run of text inside a note. Links are plain http(s) URLs. */
export interface RichSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

/** Item notes: paragraphs and bullets. Stored as data, never as HTML. */
export interface RichText {
  blocks: { type: 'paragraph' | 'bullet'; spans: RichSpan[] }[];
}

export interface Item {
  id: string;
  name: string;
  categoryId: string;
  recipeUrl?: string;
  notes?: RichText;
  /** true = this week only, hidden from Meal Plan. */
  isOneOff: boolean;
  createdAt: number;
}

export interface Ingredient {
  id: string;
  itemId: string;
  /** Stored word for word. */
  text: string;
  sortOrder: number;
}

/** An item on This Week. */
export interface WeeklyPick {
  id: string;
  itemId: string;
  /** Local start of the week, "YYYY-MM-DDTHH:mm" (see domain/week.ts). */
  weekStart: string;
  /** 0...6, Dinner only; days after weekStart. */
  night?: number;
  addedAt: number;
  checkedIngredientIds: string[];
  /** Used only when the item has no ingredients. */
  dishChecked: boolean;
}

/** A note on a dinner night instead of a dish ("Birthday dinner out"). */
export interface NightNote {
  id: string;
  weekStart: string;
  night: number;
  text: string;
}

export type Appearance = 'system' | 'light' | 'dark';

export interface Settings {
  id: 'app';
  appearance: Appearance;
  weeklyDinnerPlanner: boolean;
  /** 0 = Sunday … 6 = Saturday (Date.getDay). */
  resetWeekday: number;
  /** "HH:mm", 24-hour. */
  resetTime: string;
  lastResetAt: number;
  reminderEnabled: boolean;
  reminderWeekday: number;
  reminderTime: string;
  lastReminderShownAt?: number;
  showNotesOnThisWeek: boolean;
  hideCheckedOnShoppingList: boolean;
}
