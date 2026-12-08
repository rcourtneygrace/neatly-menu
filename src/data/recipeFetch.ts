import { recipeHref } from '../domain/recipe';
import { findRecipeIngredients } from '../domain/recipeHtml';
import { SYNC_URL } from './sync';

/** The recipe site doesn't let apps read its pages (some big recipe sites block servers on purpose). */
export class RecipeBlockedError extends Error {}

/**
 * Fetches a recipe page through the Neatly Menu server (server/) and finds its ingredient list
 * (JSON-LD, then recipe cards, then the list under an "Ingredients" heading). Empty if none was found.
 */
export async function fetchRecipeIngredients(url: string): Promise<string[]> {
  const response = await fetch(`${SYNC_URL}/recipe?url=${encodeURIComponent(recipeHref(url.trim()))}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    // The server passes on the site's answer ("Upstream 403"). 401/402/403/429 mean the site refuses apps.
    const body = await response.text().catch(() => '');
    if (/^Upstream (401|402|403|429)\b/.test(body)) throw new RecipeBlockedError();
    throw new Error(`Recipe fetch failed: ${response.status}`);
  }
  return findRecipeIngredients(await response.text());
}
