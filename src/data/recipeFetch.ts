import { recipeHref } from '../domain/recipe';
import { extractRecipeIngredients } from '../domain/recipeJsonLd';

/** The recipe Worker (recipe-worker/). Deploy with: cd recipe-worker && npx wrangler@4 deploy
 * For local testing, set VITE_RECIPE_WORKER_URL=http://localhost:8787 in .env.local and run `npx wrangler@4 dev`. */
export const RECIPE_WORKER_URL: string =
  import.meta.env.VITE_RECIPE_WORKER_URL || 'https://neatly-menu-recipe.neatly-household.workers.dev';

/** Fetches a recipe page through the Worker and reads its ingredient list. Empty if none was found. */
export async function fetchRecipeIngredients(url: string): Promise<string[]> {
  const response = await fetch(`${RECIPE_WORKER_URL}/?url=${encodeURIComponent(recipeHref(url.trim()))}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Recipe fetch failed: ${response.status}`);
  return extractRecipeIngredients(await response.text());
}
