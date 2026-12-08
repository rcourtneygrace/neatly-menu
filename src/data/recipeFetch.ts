import { recipeHref } from '../domain/recipe';
import { findRecipeIngredients } from '../domain/recipeHtml';
import { SYNC_URL } from './sync';

/**
 * Fetches a recipe page through the Neatly Menu server (server/) and finds its ingredient list
 * (JSON-LD, then recipe cards, then the list under an "Ingredients" heading). Empty if none was found.
 */
export async function fetchRecipeIngredients(url: string): Promise<string[]> {
  const response = await fetch(`${SYNC_URL}/recipe?url=${encodeURIComponent(recipeHref(url.trim()))}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Recipe fetch failed: ${response.status}`);
  return findRecipeIngredients(await response.text());
}
