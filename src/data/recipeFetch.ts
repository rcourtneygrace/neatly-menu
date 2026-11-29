import { recipeHref } from '../domain/recipe';
import { extractRecipeIngredients } from '../domain/recipeJsonLd';
import { SYNC_URL } from './sync';

/** Fetches a recipe page through the Neatly Menu server (server/) and reads its ingredient list. Empty if none was found. */
export async function fetchRecipeIngredients(url: string): Promise<string[]> {
  const response = await fetch(`${SYNC_URL}/recipe?url=${encodeURIComponent(recipeHref(url.trim()))}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Recipe fetch failed: ${response.status}`);
  return extractRecipeIngredients(await response.text());
}
