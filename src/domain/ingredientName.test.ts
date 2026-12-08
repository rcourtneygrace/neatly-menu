import { describe, expect, it } from 'vitest';
import { ingredientName } from './ingredientName';

describe('ingredientName (Add recipe amounts off)', () => {
  it.each([
    ['1.5 to 2 cups orzo, uncooked', 'Orzo'],
    ['1 red bell pepper, diced', 'Red bell pepper'],
    ['1 1/2 cups (355 ml) warm water (105°F-115°F)', 'Warm water'],
    ['1 package (2 1/4 teaspoons) active dry yeast', 'Active dry yeast'],
    ['8 tablespoons of salted butter', 'Salted butter'],
    ['¼ cup extra virgin olive oil', 'Extra virgin olive oil'],
    ['1 medium yellow or white onion, chopped', 'Yellow or white onion'],
    ['2 carrots, peeled and chopped', 'Carrots'],
    ['4 garlic cloves, pressed or minced', 'Garlic cloves'],
    ['1 large can (28 ounces) diced tomatoes, lightly drained', 'Diced tomatoes'],
    ['15 oz. can (400 g) fire roasted diced tomatoes (with juices, $1.23)', 'Fire roasted diced tomatoes'],
    ['1/2 tsp baking soda / bi-carb ((optional, Note 1))', 'Baking soda / bi-carb'],
    ['180g (6oz ) chicken breast (, thinly sliced)', 'Chicken breast'],
    ['2 tsp smoked paprika ($0.17)', 'Smoked paprika'],
    ['salt and pepper to taste', 'Salt and pepper'],
    ['1 ½ pounds ground beef', 'Ground beef'],
    ['⅓ cup ketchup', 'Ketchup'],
    ['a pinch of salt', 'Salt'],
    ['1-2 jalapeños', 'Jalapeños'],
    ['2 cans black beans', 'Black beans'],
    ['Extra virgin olive oil', 'Extra virgin olive oil'],
    ['Parmesan cheese, grated', 'Parmesan cheese'],
    ['3 green onions (sliced, $0.37****)', 'Green onions'],
    ['1 standard ice cube (about 2 tablespoons; 30mL frozen water)', 'Standard ice cube'],
    ['2 teaspoons Diamond Crystal kosher salt', 'Diamond Crystal kosher salt'],
    ['1 egg', 'Egg'],
    ['1 1⁄2 cups orzo', 'Orzo'],
    ['1 1⁄2 cups uncooked orzo', 'Orzo'],
    ['1 1/2 - 2 cups orzo', 'Orzo'],
    ['1 and 1/2 cups orzo', 'Orzo'],
    ['One and a half cups orzo', 'Orzo'],
    ['Orzo: 1 1/2 cups', 'Orzo'],
    ['orzo - 1 1/2 cups', 'Orzo'],
    ['1 1/2 cups orzo*', 'Orzo'],
    ['1-1/2 cups orzo', 'Orzo'],
    ['1 & 1/2 cups orzo', 'Orzo'],
    ['1 cup + 2 tablespoons orzo', 'Orzo'],
    ['1 to 1 1/2 cups orzo', 'Orzo'],
    ['1½–2 cups orzo', 'Orzo'],
    ['1 cup/200g orzo', 'Orzo'],
    ['½ English cucumber, sliced', 'English cucumber'],
    ['2 tablespoons honey', 'Honey'],
  ])('%s → %s', (line, name) => {
    expect(ingredientName(line)).toBe(name);
  });

  it('keeps the line when nothing would be left', () => {
    expect(ingredientName('2 cups')).toBe('2 cups');
  });
});
