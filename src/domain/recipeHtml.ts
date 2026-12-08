/**
 * Get from recipe, when a page has no JSON-LD (SPEC 6.6): find the ingredient list in the page itself.
 * Food blogs put a long story first and the recipe near the bottom, so every candidate list on the page
 * is scored and the most ingredient-like one wins (the lower one on a tie). Uses the browser's
 * DOMParser (no React, no network). No AI: if nothing looks like an ingredient list, the result is empty.
 */
import { decodeEntities, extractRecipeIngredients } from './recipeJsonLd';

/** Recipe-card plugins and common markup, most specific first. */
const CARD_SELECTORS = [
  '[itemprop="recipeIngredient"]',
  '[itemprop="ingredients"]',
  '.wprm-recipe-ingredient',
  '.tasty-recipes-ingredients li',
  '.tasty-recipe-ingredients li',
  '.mv-create-ingredients li',
  '.easyrecipe .ingredient',
  '.recipe-ingredients li',
  '.ingredients-list li',
  '.ingredient-list li',
  '.ingredients li',
];

const INGREDIENTS_HEADING = /^\s*(the\s+)?ingredients?\b[^.!?]{0,40}$/i;
const STOP_HEADING = /^\s*(instructions?|directions?|method|preparation|steps|how to make|to make|notes?|nutrition)\b/i;
const UNIT =
  /\b(cups?|c\.|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|grams?|g|kg|ml|l|liters?|litres?|pinch|dash|cloves?|cans?|packages?|pkg|sticks?|slices?|bunch|handful|quarts?|pints?|large|medium|small|whole|to taste)\b/i;
const AMOUNT = /^[\s(]*([\d¼½¾⅓⅔⅛⅜⅝⅞]|one\b|two\b|three\b|a\b|an\b|half\b)/i;
const BULLET = /^[\s•·▢□☐◦‣\-–—*✓✔]+/;

function clean(line: string): string {
  return decodeEntities(line).replace(BULLET, '').replace(/\s+/g, ' ').trim();
}

/** Text of an element with <br> and block ends as line breaks. */
function linesOf(el: Element): string[] {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  copy.querySelectorAll('p, div, li').forEach((b) => b.append('\n'));
  return (copy.textContent ?? '').split('\n').map(clean).filter(Boolean);
}

/** A sentence or two of prose, or a servings line, rather than an ingredient. */
const isNote = (line: string) => /[a-z][.!?]\s+[A-Z]/.test(line) || /\b(yields?|servings|serves)\b/i.test(line) || line.length > 200;

/** A cooking step: a sentence that ends in . or ! and is longer than an ingredient usually is. */
const isStep = (line: string) => line.length > 50 && /[.!]$/.test(line) && !AMOUNT.test(line);

const looksLikeIngredient = (line: string) => line.length <= 160 && (AMOUNT.test(line) || UNIT.test(line));

/** How much a list looks like ingredients: ingredient-like lines count, prose counts against it. */
function score(lines: string[]): number {
  if (lines.length < 2) return 0;
  const good = lines.filter(looksLikeIngredient).length;
  const prose = lines.filter((l) => l.length > 160 || /[.!?]\s+[A-Z]/.test(l)).length;
  return good * 2 + (lines.length - good) * 0.25 - prose * 3;
}

const isHeadingLike = (el: Element) => {
  const text = (el.textContent ?? '').trim();
  return text.length > 0 && text.length <= 60 && /^(H[1-6]|P|STRONG|B|SPAN|DIV|DT|LABEL)$/.test(el.tagName) && el.children.length <= 2;
};

/** 1–6 for <h1>–<h6>, 7 for anything else. */
const level = (el: Element) => (/^H[1-6]$/.test(el.tagName) ? Number(el.tagName[1]) : 7);

/**
 * Lines under an "Ingredients" heading, until the next "Instructions"-type heading or the next heading
 * of the same or a higher level (a smaller sub-heading like "For the sauce" stays inside the list).
 */
function underHeading(heading: Element, doc: Document): string[] {
  const top = level(heading);
  const lines: string[] = [];
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  walker.currentNode = heading;
  // Skip the heading's own children.
  let node: Node | null = walker.nextSibling() ?? nextOutside(walker, heading);
  while (node && lines.length < 80) {
    const el = node as Element;
    const text = (el.textContent ?? '').trim();
    if (isHeadingLike(el) && STOP_HEADING.test(text) && el.tagName !== 'LI') break;
    if (level(el) <= Math.min(top, 6) || (top === 7 && level(el) < 7)) break;
    if (el.tagName === 'LI') {
      const [line] = linesOf(el);
      // A full-sentence step ("Stir everything together in a bowl until smooth.") means the list is over.
      if (line && lines.length >= 2 && isStep(line)) break;
      if (line) lines.push(line);
      node = walker.nextSibling() ?? nextOutside(walker, el);
      continue;
    }
    if (el.tagName === 'P' && !el.querySelector('li')) {
      const ls = linesOf(el);
      if (ls.length > 1 || (ls[0] && looksLikeIngredient(ls[0]))) lines.push(...ls);
      node = walker.nextSibling() ?? nextOutside(walker, el);
      continue;
    }
    node = walker.nextNode();
  }
  return lines;
}

/** The next element after `from` that isn't inside it. */
function nextOutside(walker: TreeWalker, from: Node): Node | null {
  walker.currentNode = from;
  let n: Node | null = from;
  while (n) {
    walker.currentNode = n;
    const sib = walker.nextSibling();
    if (sib) return sib;
    n = n.parentNode;
    if (!n || n === walker.root) return null;
  }
  return null;
}

/** Every candidate list on the page, in page order. */
function candidates(doc: Document): string[][] {
  const found: string[][] = [];
  for (const selector of CARD_SELECTORS) {
    const els = [...doc.querySelectorAll(selector)];
    if (els.length >= 2) found.push(els.map((e) => linesOf(e).join(' ')).filter(Boolean));
  }
  for (const el of doc.body.querySelectorAll('h1, h2, h3, h4, h5, h6, p, strong, b, span, div, dt, label')) {
    if (isHeadingLike(el) && INGREDIENTS_HEADING.test((el.textContent ?? '').trim())) found.push(underHeading(el, doc));
  }
  return found;
}

/** Ingredient lines from a recipe page: JSON-LD first, then the page's own lists. Empty when none is found. */
export function findRecipeIngredients(html: string): string[] {
  const fromJsonLd = extractRecipeIngredients(html);
  if (fromJsonLd.length) return fromJsonLd;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript, template, svg, nav, header, footer, form').forEach((e) => e.remove());
  let best: string[] = [];
  let bestScore = 0;
  for (const lines of candidates(doc)) {
    // Drop repeats and the notes recipe cards mix in ("This recipe was developed…", "yields 8 servings").
    const unique = lines.filter((l, i) => l !== lines[i - 1] && !isNote(l));
    const s = score(unique);
    if (s > 0 && s >= bestScore) {
      best = unique;
      bestScore = s;
    }
  }
  return best;
}
