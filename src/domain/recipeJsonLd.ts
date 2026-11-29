/**
 * Get from recipe (SPEC 6.6): read the ingredient list a recipe page already publishes
 * as schema.org JSON-LD. No AI and no guessing: if there's no Recipe object, there's no list.
 */

const SCRIPT = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  deg: '°',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function isRecipe(node: unknown): node is Record<string, unknown> {
  if (!node || typeof node !== 'object') return false;
  const type = (node as Record<string, unknown>)['@type'];
  return type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'));
}

function findRecipe(node: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node)) {
    for (const n of node) {
      const found = findRecipe(n);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== 'object') return undefined;
  if (isRecipe(node)) return node;
  const graph = (node as Record<string, unknown>)['@graph'];
  if (graph) return findRecipe(graph);
  return undefined;
}

/** Ingredient lines from a page's HTML; empty when the page has no recipe list. */
export function extractRecipeIngredients(html: string): string[] {
  for (const match of html.matchAll(SCRIPT)) {
    let data: unknown;
    try {
      data = JSON.parse(match[1].trim());
    } catch {
      continue;
    }
    const recipe = findRecipe(data);
    if (!recipe) continue;
    const list = recipe.recipeIngredient ?? recipe.ingredients;
    const lines = (Array.isArray(list) ? list : typeof list === 'string' ? [list] : [])
      .filter((x): x is string => typeof x === 'string')
      .map((x) => decodeEntities(decodeEntities(x)).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (lines.length) return lines;
  }
  return [];
}
