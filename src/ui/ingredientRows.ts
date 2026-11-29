export interface IngredientRow {
  /** Saved ingredient id; missing for new rows. */
  id?: string;
  /** Stable key for React while editing. */
  key: string;
  text: string;
}

let nextKey = 0;
export function newIngredientRow(text = '', id?: string): IngredientRow {
  return { id, key: `row-${++nextKey}`, text };
}
