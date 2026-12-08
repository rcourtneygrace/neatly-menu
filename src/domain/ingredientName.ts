/**
 * "Add recipe amounts" off (Settings): an imported ingredient line becomes just what to buy.
 * "1.5 to 2 cups orzo, uncooked" → "Orzo"; "1 large can (28 ounces) diced tomatoes, drained" → "Diced tomatoes".
 * Rules: drop anything in parentheses, everything after the first comma, "to taste"/"optional",
 * then leading amounts (numbers, fractions, ranges, "a", "one"…), units, sizes and "of".
 * If nothing is left, the line is kept as it was.
 */

const FRACTIONS = '¼½¾⅓⅔⅛⅜⅝⅞';
const NUMBER = `(?:\\d+(?:[.,]\\d+)?(?:\\s*/\\s*\\d+)?|[${FRACTIONS}]|\\d+\\s*[${FRACTIONS}]|\\d+\\s+\\d+\\s*/\\s*\\d+)`;
const WORD_NUMBER = '(?:a few|a half|and a half|and|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half|few|several|couple(?:\\s+of)?)(?![a-z])';
const AMOUNT = new RegExp(`^(?:${NUMBER}|${WORD_NUMBER})(?:\\s*(?:-|–|—|to|or)\\s*(?:${NUMBER}|${WORD_NUMBER}))?\\s*`, 'i');
const UNITS = [
  'cups?', 'c\\.?', 'tablespoons?', 'tbsps?\\.?', 'tbs\\.?', 'tbl\\.?', 'T\\.?', 'teaspoons?', 'tsps?\\.?', 't\\.?',
  'ounces?', 'oz\\.?', 'fl\\.?\\s*oz\\.?', 'pounds?', 'lbs?\\.?', 'grams?', 'g', 'kilograms?', 'kg', 'milliliters?', 'millilitres?',
  'ml', 'liters?', 'litres?', 'l', 'quarts?', 'qts?\\.?', 'pints?', 'pts?\\.?', 'gallons?', 'pinch(?:es)?', 'dash(?:es)?',
  'cans?', 'jars?', 'packages?', 'pkgs?\\.?', 'packets?', 'boxes', 'box', 'bags?', 'bottles?', 'containers?', 'sticks?',
  'slices?', 'pieces?', 'bunch(?:es)?', 'handfuls?', 'heads?', 'sprigs?', 'stalks?', 'drops?', 'scoops?', 'servings?',
];
const UNIT = new RegExp(`^(?:${UNITS.join('|')})(?![a-z])\\.?\\s*`, 'i');
const SIZE = /^(?:uncooked|heaping|level|scant|generous|large|medium|small|big|extra[-\s]large|whole|full|about|approximately|approx\.?|roughly|around|~)\b\.?\s*/i;
const OF = /^of\s+/i;

function stripFront(text: string): string {
  let s = text;
  for (let i = 0; i < 8; i++) {
    const before = s;
    s = s.replace(AMOUNT, '').replace(SIZE, '').replace(UNIT, '').replace(OF, '').replace(/^[\s+&,/-]+/, '');
    if (s === before) break;
  }
  return s;
}

export function ingredientName(line: string): string {
  // Fraction slash (1⁄2, used by many recipe sites) and "1 & 1/2" read like ordinary fractions.
  let s = line.replace(/\u2044/g, '/').replace(/(\d)\s*&\s*(\d)/g, '$1 $2');
  // Parentheses, even nested: "(about 2 tablespoons; 30mL)", "((optional, Note 1))", "($0.17)".
  for (let i = 0; i < 3; i++) s = s.replace(/\([^()]*\)/g, ' ');
  s = s.replace(/[()]/g, ' ');
  // Amounts written right against the unit: "180g", "2tbsp".
  s = s.replace(new RegExp(`^\\s*${NUMBER}(?=[a-z])`, 'i'), '$& ');
  // "Orzo: 1 1/2 cups" — the name comes first.
  const colon = s.match(/^([^:\d]+):\s*[\d¼½¾⅓⅔⅛⅜⅝⅞]/);
  if (colon) s = colon[1];
  // Amounts first ("1 1/2 - 2 cups orzo"), then cut at the first comma or spaced dash ("orzo - 1 1/2 cups").
  s = stripFront(s.trim());
  s = s.split(/,|;|\s+[-–—]\s+/)[0];
  s = s.replace(/\b(?:to taste|as needed|optional|for serving|for garnish|plus more)\b.*$/i, '');
  s = stripFront(s.trim());
  s = s.replace(/\s+/g, ' ').replace(/[\s.:,*†‡]+$/, '').trim();
  if (!s) return line.trim();
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
}
