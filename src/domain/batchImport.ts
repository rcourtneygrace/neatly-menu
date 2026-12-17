import { parseIngredientLines } from './ingredients';
import { normalizeRichText, safeHref, type RichBlock, type RichText } from './richText';
import { matchSpice } from './spices';

/**
 * Batch import (SPEC 5.8.2): many dishes into one category from plain labeled text, usually written by an AI
 * from the prompt below. Forgiving: chatter before the first "# Name", code fences, **bold** labels, any bullets.
 *
 *   # Chicken Tacos
 *   Recipe: https://example.com/tacos
 *   Tags: Quick, Kids
 *   Spices: Cumin, Chili powder
 *   Ingredients:
 *   - 1 lb chicken thighs
 *   Notes:
 *   Warm the tortillas in a dry pan.
 */

export const MAX_IMPORT = 100;
const MAX_NAME = 80;

export interface ImportDish {
  name: string;
  recipeUrl?: string;
  tags: string[];
  spices: string[];
  ingredients: string[];
  notes?: RichText;
}

export interface ParsedImport {
  dishes: ImportDish[];
  /** More dishes than MAX_IMPORT were pasted; only the first MAX_IMPORT are kept. */
  tooMany: boolean;
}

type Section = 'ingredients' | 'notes' | null;

const HEADING = /^#{1,3}\s+(.+)$/;
const LABEL = /^(recipe|recipe link|link|url|tags?|spices?|ingredients?|notes?)\s*:\s*(.*)$/i;
const BULLET = /^(?:[•·\-–—*▪◦]|\d+[.)])\s+(.*)$/;

const unbold = (s: string) => s.replace(/\*\*|__/g, '').trim();
const list = (s: string) =>
  s
    .split(/[,;]/)
    .map((x) => x.trim().replace(/\.$/, ''))
    .filter((x) => x && !/^(none|n\/a|-)$/i.test(x));

export function parseImport(text: string): ParsedImport {
  const dishes: (ImportDish & { noteLines: string[] })[] = [];
  let section: Section = null;
  let total = 0;
  let fenced = false;

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      if (fenced && dishes.length) break; // the list ended; what follows is chatter
      fenced = !fenced;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const name = unbold(heading[1]).slice(0, MAX_NAME);
      if (!name) continue;
      total++;
      dishes.push({ name, tags: [], spices: [], ingredients: [], noteLines: [] });
      section = null;
      continue;
    }
    const dish = dishes[dishes.length - 1];
    if (!dish) continue; // chatter before the first dish
    const label = LABEL.exec(unbold(line));
    if (label) {
      const key = label[1].toLowerCase();
      const value = label[2].trim();
      if (key.startsWith('recipe') || key === 'link' || key === 'url') {
        dish.recipeUrl = safeHref(value.replace(/^<|>$/g, '')) ?? dish.recipeUrl;
        section = null;
      } else if (key.startsWith('tag')) {
        dish.tags.push(...list(value));
        section = null;
      } else if (key.startsWith('spice')) {
        dish.spices.push(...list(value));
        section = null;
      } else if (key.startsWith('ingredient')) {
        section = 'ingredients';
        if (value) dish.ingredients.push(...parseIngredientLines(value));
      } else {
        section = 'notes';
        if (value) dish.noteLines.push(value);
      }
      continue;
    }
    if (!line) continue;
    if (section === 'ingredients') dish.ingredients.push(...parseIngredientLines(line));
    else dish.noteLines.push(line);
  }

  const kept = dishes.slice(0, MAX_IMPORT).map(({ noteLines, ...dish }) => {
    const notes = notesFrom(noteLines);
    return { ...dish, tags: dedupe(dish.tags), spices: dedupe(dish.spices), ...(notes && { notes }) };
  });
  return { dishes: kept, tooMany: total > MAX_IMPORT };
}

function dedupe(names: string[]): string[] {
  const out: string[] = [];
  for (const n of names) if (!out.some((o) => o.toLowerCase() === n.toLowerCase())) out.push(n);
  return out;
}

/** "- " lines become bullets, the rest paragraphs. Plain text only. */
function notesFrom(lines: string[]): RichText | undefined {
  const blocks: RichBlock[] = lines.map((l) => {
    const b = BULLET.exec(l);
    return { type: b ? 'bullet' : 'paragraph', spans: [{ text: unbold(b ? b[1] : l) }] };
  });
  const rt = normalizeRichText({ blocks });
  return rt.blocks.length ? rt : undefined;
}

export interface ImportRow {
  dish: ImportDish;
  /** Same name as a dish already in the category, or earlier in the paste (ignoring case and spaces). */
  duplicate: boolean;
  /** Tags and spices not on the household's lists yet (they're added on import). */
  newTags: string[];
  newSpices: string[];
}

const nameKey = (n: string) => n.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Lines up the paste against what the household already has; tag and spice names take the household's spelling. */
export function reviewImport(dishes: ImportDish[], existingNames: string[], tags: string[], spices: string[]): ImportRow[] {
  const seen = new Set(existingNames.map(nameKey));
  return dishes.map((d) => {
    const duplicate = seen.has(nameKey(d.name));
    seen.add(nameKey(d.name));
    const dish = { ...d, tags: d.tags.map((t) => matchSpice(tags, t)), spices: d.spices.map((s) => matchSpice(spices, s)) };
    return {
      dish,
      duplicate,
      newTags: dish.tags.filter((t) => !tags.includes(t)),
      newSpices: dish.spices.filter((s) => !spices.includes(s)),
    };
  });
}

/** "8 ingredients · 2 tags" for the preview. */
export function importSummary(d: ImportDish): string {
  const n = (count: number, one: string) => (count ? `${count} ${one}${count === 1 ? '' : 's'}` : '');
  return (
    [n(d.ingredients.length, 'ingredient'), n(d.spices.length, 'spice'), n(d.tags.length, 'tag'), d.recipeUrl ? 'recipe link' : '', d.notes ? 'notes' : '']
      .filter(Boolean)
      .join(' · ') || 'Just the name'
  );
}

/** The prompt to take to an AI. It asks a few questions first, then answers only in the format. */
export function importPrompt(categoryName: string, tags: string[], spices: string[]): string {
  return `I use a meal planning app called Menu by Tidy Folk. Help me build a list of ${categoryName} ideas that I can paste into it.

First, ask me a few short questions (like who I'm cooking for, foods we love or avoid, how much time I have), one or two at a time. When we've agreed on the list, give me the final answer in exactly this format and nothing else:

# Dish name
Recipe: https://link-to-a-real-recipe (leave this line out if you don't have a real link)
Tags: Tag one, Tag two
Spices: Spice one, Spice two
Ingredients:
- First ingredient
- Second ingredient
Notes:
Anything helpful to remember when making it. Lines that start with "- " become bullets.

Rules:
- Start every dish with "# " and its name. Put a blank line between dishes.
- Every line except the "# " name is optional. Leave out any that don't apply.
- List ingredients one per line, without spices (spices go on the Spices line).
- Use my existing names where they fit.
  Tags I use: ${tags.length ? tags.join(', ') : '(none yet)'}
  Spices I have: ${spices.length ? spices.join(', ') : '(none yet)'}
- No more than ${MAX_IMPORT} dishes. Don't add any other text before or after the list, so I can paste it straight in.`;
}
