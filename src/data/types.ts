import type { RecipeSort } from '../domain/recipeBox';
import type { CategoryColorKey } from '../domain/categoryColors';
import type { RichText } from '../domain/richText';
import type { PrepWeek } from '../domain/prepList';

export type { RichText } from '../domain/richText';

/** SPEC section 4. Records hold ids, never other records; colors are stored as keys. */

export interface Category {
  id: string;
  name: string;
  colorKey: CategoryColorKey;
  sortOrder: number;
  /** Exactly one category is the Dinner category. */
  isDinner: boolean;
}

export interface Item {
  id: string;
  name: string;
  categoryId: string;
  recipeUrl?: string;
  notes?: RichText;
  /** Spice names, picked from the household's list. */
  spices?: string[];
  /** Tag names (e.g. seasons), picked from the household's list. Used to sort the Recipe Box. */
  tags?: string[];
  /** Things made ahead for this dish (Shredded chicken, Salad bags), picked from the household's prep list. */
  prep?: string[];
  /** true = not on the Meal Plan: a one-off for a week, or in the Recipe Box. */
  isOneOff: boolean;
  createdAt: number;
  /** When it was removed from the Meal Plan into the Recipe Box. */
  removedAt?: number;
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
  /**
   * Set on an extra (a side, snack, drink… added to a dinner): the id of that dinner's pick.
   * An extra goes with its dinner: moved with it, removed with it, never in its own category group.
   * The same item can be an extra on several dinners and also on This Week by itself.
   */
  withPickId?: string;
  addedAt: number;
  checkedIngredientIds: string[];
  /** Ingredients already at home ("Have it" on the Shopping List). Never also in checkedIngredientIds. */
  haveIngredientIds?: string[];
  /** Used only when the item has no ingredients. */
  dishChecked: boolean;
  /** When it was put on This Week or moved to a night; decides between two phones' plans. */
  changedAt?: number;
}

/** A note on a dinner night instead of a dish ("Birthday dinner out"). */
export interface NightNote {
  id: string;
  weekStart: string;
  night: number;
  text: string;
  /** When the note was written; decides between two phones' plans. */
  changedAt?: number;
}

export type Appearance = 'system' | 'light' | 'dark';

/** This phone's own settings (not shared). */
export interface DeviceSettings {
  id: 'app';
  appearance: Appearance;
  lastResetAt: number;
  reminderEnabled: boolean;
  reminderWeekday: number;
  /** "HH:mm", 24-hour. */
  reminderTime: string;
  lastReminderShownAt?: number;
  hideCheckedOnShoppingList: boolean;
  /** Prep List: "Hide done". */
  hideDoneOnPrepList?: boolean;
  /** Shopping List: what a tap marks — bought (default) or already have. */
  shoppingCheckMode?: 'buy' | 'have';
  /** How the Recipe Box is sorted on this phone (default: by tag). */
  recipeBoxSort?: RecipeSort;
  /** How category lists (Staples, Lunch, Snacks…) are sorted on this phone (default: A–Z). */
  staplesSort?: RecipeSort;
  /** Category screen: the On This Week box is folded (default open). */
  onThisWeekCollapsed?: boolean;
}

/** The household's shared settings: one row, synced to every phone in the household. */
export interface Household {
  id: 'household';
  name: string;
  weeklyDinnerPlanner: boolean;
  /** Get from recipe / Paste keep amounts ("1½ cups orzo, uncooked"); off = just the name ("Orzo"). */
  recipeAmounts: boolean;
  /** 0 = Sunday … 6 = Saturday (Date.getDay). */
  resetWeekday: number;
  /** "HH:mm", 24-hour. */
  resetTime: string;
  /** Every spice the household uses, alphabetical. */
  spices: string[];
  /** Every tag the household uses (Spring, Fall…), alphabetical. */
  tags: string[];
  /** Everything the household makes ahead (Shredded chicken, Salad bags…), alphabetical. */
  prep: string[];
  /** Prep List: how many of each are on hand from earlier weeks, counted at the start of this week. */
  prepStock: Record<string, number>;
  /** Prep List: this week's check-offs and – / + amounts. */
  prepWeek?: PrepWeek;
}

/** What screens read: this phone's settings plus the household's. */
export type Settings = Omit<DeviceSettings, 'id'> & Omit<Household, 'id' | 'name'> & { householdName: string };
