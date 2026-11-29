/** Recipe link helpers: links may be saved without "https://". */

export function recipeHref(url: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
}

/** "budgetbytes.com" for the Open Recipe button. */
export function recipeDomain(url: string): string {
  try {
    return new URL(recipeHref(url)).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
