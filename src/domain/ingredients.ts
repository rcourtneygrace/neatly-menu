/**
 * Ingredient paste parser (SPEC 6.5). Plain text formatting only, no AI:
 * each remaining line becomes one ingredient, word for word.
 */

// One leading list marker: bullets, dashes, checkboxes, or numbering like 1. 1) (1) a.
const MARKER = /^(?:[•·\-–—*▪◦☐✓]|\[\s?\]|\[[xX]\]|\(\d+\)|\d+[.)]|[a-zA-Z][.)])\s+/;
const BARE_MARKER = /^(?:[•·\-–—*▪◦☐✓]|\[\s?\]|\[[xX]\])$/;

export function parseIngredientLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.trim();
    if (BARE_MARKER.test(line)) continue;
    line = line.replace(MARKER, '').trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    if (lower === 'ingredients' || lower === 'ingredients:') continue;
    if (line.endsWith(':') && line.length <= 40) continue; // section heading, e.g. "For the sauce:"
    out.push(line);
  }
  return out;
}
