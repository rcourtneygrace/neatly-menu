import { describe, expect, it } from 'vitest';
import { findRecipeIngredients } from './recipeHtml';

const story = `<p>My grandmother made this every fall. The kitchen smelled of cinnamon and the ingredients were always fresh from
the farm. We would sit for hours. Honestly it changed my life! Here is everything you need to know.</p>`.repeat(8);

describe('findRecipeIngredients', () => {
  it('uses JSON-LD when the page has it', () => {
    const html = `<script type="application/ld+json">{"@type":"Recipe","recipeIngredient":["1 cup flour","2 eggs"]}</script>`;
    expect(findRecipeIngredients(html)).toEqual(['1 cup flour', '2 eggs']);
  });

  it('finds the list under an Ingredients heading at the bottom of a long story', () => {
    const html = `<body><h1>Grandma's Apple Cake</h1>${story}
      <h2>Ingredients</h2>
      <ul><li>2 cups flour</li><li>1 ½ tsp baking soda</li><li>3 apples, sliced</li><li>Salt to taste</li></ul>
      <h2>Instructions</h2>
      <ol><li>Heat the oven to 350°F and grease a pan well before you start anything else.</li><li>Mix it all.</li></ol></body>`;
    expect(findRecipeIngredients(html)).toEqual(['2 cups flour', '1 ½ tsp baking soda', '3 apples, sliced', 'Salt to taste']);
  });

  it('reads recipe-card plugins (WP Recipe Maker)', () => {
    const html = `<body>${story}<div class="wprm-recipe"><ul>
      <li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">1</span> <span>lb</span> <span>ground beef</span></li>
      <li class="wprm-recipe-ingredient"><span>2</span> <span>cans</span> <span>kidney beans</span></li>
      <li class="wprm-recipe-ingredient"><span>1</span> <span>onion</span></li></ul></div></body>`;
    expect(findRecipeIngredients(html)).toEqual(['1 lb ground beef', '2 cans kidney beans', '1 onion']);
  });

  it('reads microdata', () => {
    const html = `<body><span itemprop="recipeIngredient">4 oz cream cheese</span><span itemprop="recipeIngredient">1 cup salsa</span></body>`;
    expect(findRecipeIngredients(html)).toEqual(['4 oz cream cheese', '1 cup salsa']);
  });

  it('reads lines split by <br> under a bold heading', () => {
    const html = `<body>${story}<p><strong>Ingredients:</strong></p><p>1 cup rice<br>2 cups water<br>pinch of salt</p>
      <p><strong>Directions:</strong></p><p>Boil the water and add rice. Cover and cook.</p></body>`;
    expect(findRecipeIngredients(html)).toEqual(['1 cup rice', '2 cups water', 'pinch of salt']);
  });

  it('is empty for a page with no recipe', () => {
    expect(findRecipeIngredients(`<body>${story}<ul><li>Home</li><li>About</li></ul></body>`)).toEqual([]);
  });
});

describe('findRecipeIngredients, where the list ends', () => {
  it('reads past sub-headings (For the sauce) but stops at the next section', () => {
    const html = `<body>${'<p>Long story about pizza night with the family and everything else.</p>'.repeat(5)}
      <h2>Ingredients</h2><h3>For the dough</h3><ul><li>2 cups flour</li><li>1 tsp yeast</li></ul>
      <h3>For the sauce</h3><ul><li>1 can tomatoes</li></ul>
      <h2>Make the dough</h2><ol><li>Proof the yeast:</li><li>Bake:</li></ol>
      <span>Ingredients</span><ol><li>Stir ketchup and sugar together.</li><li>Enjoy!</li></ol></body>`;
    expect(findRecipeIngredients(html)).toEqual(['2 cups flour', '1 tsp yeast', '1 can tomatoes']);
  });
});

it('stops at the first full-sentence step when no heading separates them', () => {
  const html = `<body><span>Ingredients</span><ul><li>1 ½ pounds ground beef</li><li>1 large egg</li><li>⅓ cup ketchup</li>
    <li>Stir ketchup, brown sugar, and mustard together in a small bowl until smooth.</li><li>Serve hot and enjoy!</li></ul></body>`;
  expect(findRecipeIngredients(html)).toEqual(['1 ½ pounds ground beef', '1 large egg', '⅓ cup ketchup']);
});
