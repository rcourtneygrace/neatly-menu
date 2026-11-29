import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { IngredientsImportSheet } from './IngredientsImportSheet';
import type { IngredientRow } from './ingredientRows';
import { newIngredientRow } from './ingredientRows';
import './ingredients-field.css';

/**
 * Ingredients (SPEC 5.9): one row per ingredient with ✕, "+ Add ingredient" (return adds the next row),
 * drag to reorder, plus Paste a list and Get from recipe.
 */
export function IngredientsField({
  rows,
  onChange,
  recipeUrl,
  recipeInputId,
}: {
  rows: IngredientRow[];
  onChange: (rows: IngredientRow[]) => void;
  recipeUrl: string;
  /** The recipe link input, focused when Get from recipe has no link. */
  recipeInputId: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<'paste' | 'recipe' | null>(null);
  const [needLink, setNeedLink] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const drag = useRef<{ key: string; startY: number; startIndex: number; rowHeight: number } | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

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

  function append(lines: string[]) {
    // Drop a trailing empty row before adding.
    const kept = rows.filter((r, i) => r.text.trim() || i < rows.length - 1);
    onChange([...kept, ...lines.map((l) => newIngredientRow(l))]);
    setSheet(null);
  }

  function getFromRecipe() {
    if (!recipeUrl.trim()) {
      setNeedLink(true);
      document.getElementById(recipeInputId)?.focus();
      return;
    }
    setNeedLink(false);
    setSheet('recipe');
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    onChange(next);
  }

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>, key: string) {
    const row = e.currentTarget.closest('.ingredients__row') as HTMLElement | null;
    if (!row) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { key, startY: e.clientY, startIndex: rows.findIndex((r) => r.key === key), rowHeight: row.offsetHeight + 1 };
    setDragKey(key);
    setDragOffset(0);
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    const current = rows.findIndex((r) => r.key === d.key);
    const wanted = Math.max(0, Math.min(rows.length - 1, d.startIndex + Math.round(dy / d.rowHeight)));
    if (wanted !== current) move(current, wanted - current);
    setDragOffset(dy - (wanted - d.startIndex) * d.rowHeight);
  }
  function onPointerUp() {
    drag.current = null;
    setDragKey(null);
    setDragOffset(0);
  }

  return (
    <div className="ingredients-field">
      <div className="ingredients" ref={list}>
        {rows.map((row, i) => (
          <div
            className={`ingredients__row${dragKey === row.key ? ' ingredients__row--dragging' : ''}`}
            key={row.key}
            style={dragKey === row.key ? { transform: `translateY(${dragOffset}px)` } : undefined}
          >
            {rows.length > 1 && (
              <button
                type="button"
                className="ingredients__handle"
                aria-hidden
                tabIndex={-1}
                onPointerDown={(e) => onPointerDown(e, row.key)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <Icon name="drag" size={16} />
              </button>
            )}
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
            <button type="button" className="visually-hidden" onClick={() => move(i, -1)} disabled={i === 0}>
              Move {row.text || 'ingredient'} up
            </button>
            <button type="button" className="visually-hidden" onClick={() => move(i, 1)} disabled={i === rows.length - 1}>
              Move {row.text || 'ingredient'} down
            </button>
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

      <div className="ingredients-field__buttons">
        <button type="button" className="soft-button t-caption-strong" onClick={() => setSheet('paste')}>
          <Icon name="clipboard" size={17} />
          Paste a list
        </button>
        <button type="button" className="soft-button t-caption-strong" onClick={getFromRecipe}>
          <Icon name="link" size={17} />
          Get from recipe
        </button>
      </div>
      {needLink && !recipeUrl.trim() && (
        <p className="t-footer ingredients-field__warn" role="alert">
          Add a recipe link first.
        </p>
      )}
      <p className="t-footer ingredients-field__help">
        Paste a list and each line becomes an ingredient, or copy the ingredient list from your recipe link. Add as many or as few as you
        like.
      </p>

      {sheet === 'paste' && <IngredientsImportSheet mode="paste" onAdd={append} onClose={() => setSheet(null)} />}
      {sheet === 'recipe' && (
        <IngredientsImportSheet
          mode="recipe"
          url={recipeUrl}
          onAdd={append}
          onClose={() => setSheet(null)}
          onPasteInstead={() => setSheet('paste')}
        />
      )}
    </div>
  );
}
