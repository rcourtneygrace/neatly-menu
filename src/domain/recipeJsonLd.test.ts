import { describe, expect, it } from 'vitest';
import { decodeEntities, extractRecipeIngredients } from './recipeJsonLd';

const page = (json: string) => `<html><head><script type="application/ld+json">${json}</script></head><body></body></html>`;

describe('extractRecipeIngredients (SPEC 6.6)', () => {
  it('single Recipe object', () => {
    expect(extractRecipeIngredients(page(JSON.stringify({ '@type': 'Recipe', recipeIngredient: ['2 lb chicken', ' 3 limes '] })))).toEqual([
      '2 lb chicken',
      '3 limes',
    ]);
  });

  it('array of objects', () => {
    const json = JSON.stringify([{ '@type': 'WebSite' }, { '@type': 'Recipe', recipeIngredient: ['Cotija'] }]);
    expect(extractRecipeIngredients(page(json))).toEqual(['Cotija']);
  });

  it('@graph array', () => {
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization' }, { '@type': 'Recipe', recipeIngredient: ['Salsa verde'] }] });
    expect(extractRecipeIngredients(page(json))).toEqual(['Salsa verde']);
  });

  it('@type as an array', () => {
    const json = JSON.stringify({ '@type': ['Recipe', 'NewsArticle'], recipeIngredient: ['Tortillas'] });
    expect(extractRecipeIngredients(page(json))).toEqual(['Tortillas']);
  });

  it('falls back to "ingredients"', () => {
    expect(extractRecipeIngredients(page(JSON.stringify({ '@type': 'Recipe', ingredients: ['Rice'] })))).toEqual(['Rice']);
  });

  it('missing list gives nothing', () => {
    expect(extractRecipeIngredients(page(JSON.stringify({ '@type': 'Recipe', name: 'Tacos' })))).toEqual([]);
    expect(extractRecipeIngredients('<html><body>No data</body></html>')).toEqual([]);
  });

  it('skips broken JSON blocks and keeps looking', () => {
    const html = page('{ not json') + page(JSON.stringify({ '@type': 'Recipe', recipeIngredient: ['Salt'] }));
    expect(extractRecipeIngredients(html)).toEqual(['Salt']);
  });

  it('decodes HTML entities, drops tags and empties', () => {
    const json = JSON.stringify({ '@type': 'Recipe', recipeIngredient: ['1&frac12; cups flour', 'Salt &amp; pepper', '<b>Basil</b>', '  ', 'Jalape&#241;o'] });
    expect(extractRecipeIngredients(page(json))).toEqual(['1½ cups flour', 'Salt & pepper', 'Basil', 'Jalapeño']);
  });

  it('finds script tags with extra attributes', () => {
    const html = `<script id="x" type='application/ld+json' class="y">${JSON.stringify({ '@type': 'Recipe', recipeIngredient: ['Eggs'] })}</script>`;
    expect(extractRecipeIngredients(html)).toEqual(['Eggs']);
  });
});

describe('decodeEntities', () => {
  it('handles named, decimal and hex', () => {
    expect(decodeEntities('&lt;&#39;&#x27;&quot;&unknown;')).toBe(`<''"&unknown;`);
  });
});
