import { useRef } from 'react';
import { Icon } from './Icon';
import type { IngredientRow } from './ingredientRows';
import { newIngredientRow } from './ingredientRows';
import './ingredients-field.css';

/**
 * Ingredients (SPEC 5.9): one row per ingredient with ✕, "+ Add ingredient", return adds the next row.
 * Paste a list / Get from recipe and drag-to-reorder come in M6.
 */
export function IngredientsField({ rows, onChange }: { rows: IngredientRow[]; onChange: (rows: IngredientRow[]) => void }) {
  const list = useRef<HTMLDivElement>(null);

  function focusRow(key: string) {
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>(`[data-key="${key}"]`)?.focus());
  }

  function addAfter(index: number) {
    const row = newIngredientRow();
    const next = [...rows];
    next.splice(index + 1, 0, row);
    onChange(next);
    focusRow(row.key);
  }

  return (
    <div className="ingredients" ref={list}>
      {rows.map((row, i) => (
        <div className="ingredients__row" key={row.key}>
          <input
            className="ingredients__input t-body"
            data-key={row.key}
            value={row.text}
            placeholder="Ingredient"
            aria-label={`Ingredient ${i + 1}`}
            enterKeyHint="next"
            onChange={(e) => onChange(rows.map((r) => (r.key === row.key ? { ...r, text: e.target.value } : r)))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addAfter(i);
              }
            }}
          />
          <button
            type="button"
            className="ingredients__remove"
            aria-label={`Remove ${row.text || 'ingredient'}`}
            onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
      <button type="button" className="ingredients__add t-caption-strong" onClick={() => addAfter(rows.length - 1)}>
        <Icon name="plus" size={16} />
        Add ingredient
      </button>
    </div>
  );
}
