import { useEffect, useRef, useState } from 'react';
import { addName, isAlphabetical } from '../../data/spices';
import { useSettings } from '../../data/settings';
import type { RichText } from '../../data/types';
import { matchSpice, mergeSpices } from '../../domain/spices';
import { Icon } from '../../ui/Icon';
import { IngredientsImportSheet } from '../../ui/IngredientsImportSheet';
import { newIngredientRow, type IngredientRow } from '../../ui/ingredientRows';
import { RichTextEditor } from '../../ui/RichText';
import { NamesSheet } from '../../ui/SpicesField';

/*
 * The screens New Item / Edit Item pushes inside its sheet (SPEC 5.9). Each edits the form's draft;
 * nothing is saved until Save on the main screen.
 */

/** Recipe link: one field with a clear button. Return goes back. */
export function RecipeLinkScreen({ value, onChange, onDone }: { value: string; onChange: (url: string) => void; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="item-detail">
      <div className="detail-input">
        <Icon name="link" size={16} className="detail-input__icon" />
        <input
          ref={input}
          className="detail-input__control t-input"
          type="url"
          inputMode="url"
          value={value}
          placeholder="Paste a link to the recipe"
          aria-label="Recipe link"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="done"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onDone();
            }
          }}
        />
        {value && (
          <button
            type="button"
            className="detail-input__clear"
            aria-label="Clear recipe link"
            onClick={() => {
              onChange('');
              input.current?.focus();
            }}
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
      <p className="t-caption item-detail__help">
        Paste a link to the recipe. On the Ingredients screen you can pull the ingredient list straight from it.
      </p>
    </div>
  );
}

/** Ingredients: rows with ✕, "+ Add ingredient", Paste a list / Get from recipe, then the dish's spices. */
export function IngredientsScreen({
  rows,
  onRows,
  spices,
  onSpices,
  recipeUrl,
}: {
  rows: IngredientRow[];
  onRows: (rows: IngredientRow[]) => void;
  spices: string[];
  onSpices: (spices: string[]) => void;
  recipeUrl: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<'paste' | 'recipe' | 'spices' | null>(null);
  const hasLink = !!recipeUrl.trim();

  function focusRow(key: string) {
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>(`[data-key="${key}"]`)?.focus());
  }

  function addAfter(index: number) {
    const row = newIngredientRow();
    const next = [...rows];
    next.splice(index + 1, 0, row);
    onRows(next);
    focusRow(row.key);
  }

  function append(lines: string[]) {
    onRows([...rows.filter((r) => r.text.trim()), ...lines.map((l) => newIngredientRow(l))]);
    setSheet(null);
  }

  return (
    <div className="item-detail item-detail--ingredients">
      <div className="detail-list" ref={list} role="group" aria-label="Ingredients">
        {rows.map((row, i) => (
          <div className="detail-list__row" key={row.key}>
            <input
              className="detail-list__input t-body-item"
              data-key={row.key}
              value={row.text}
              placeholder="Ingredient"
              aria-label={`Ingredient ${i + 1}`}
              enterKeyHint="next"
              onChange={(e) => onRows(rows.map((r) => (r.key === row.key ? { ...r, text: e.target.value } : r)))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addAfter(i);
                }
              }}
            />
            <button
              type="button"
              className="detail-list__remove"
              aria-label={`Remove ${row.text.trim() || 'ingredient'}`}
              onClick={() => onRows(rows.filter((r) => r.key !== row.key))}
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
        <button type="button" className="detail-list__add t-body-item" onClick={() => addAfter(rows.length - 1)}>
          <Icon name="plus" size={14} />
          Add ingredient
        </button>
      </div>

      <div className="item-detail__quick">
        <button type="button" className="soft-button t-caption-strong" onClick={() => setSheet('paste')}>
          <Icon name="clipboard" size={16} />
          Paste a list
        </button>
        <button type="button" className="soft-button t-caption-strong" onClick={() => setSheet('recipe')} disabled={!hasLink}>
          <Icon name="link" size={16} />
          Get from recipe
        </button>
      </div>
      <p className="t-caption item-detail__help">
        {hasLink
          ? 'Paste a list and each line becomes an ingredient, or pull them from your recipe link.'
          : 'Paste a list and each line becomes an ingredient. Add a recipe link to pull them from it.'}
      </p>

      <div className="item-detail__spices">
        <h3 className="field__label t-label-section">Spices</h3>
        <div className="detail-list" role="group" aria-label="Spices">
          {spices.map((s) => (
            <div className="detail-list__row detail-list__row--spice" key={s}>
              <span className="detail-list__text t-body-item">{s}</span>
              <button type="button" className="detail-list__remove" aria-label={`Remove ${s}`} onClick={() => onSpices(spices.filter((x) => x !== s))}>
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
          <button type="button" className="detail-list__add t-body-item" onClick={() => setSheet('spices')}>
            <Icon name="plus" size={14} />
            Add spice
          </button>
        </div>
      </div>

      {sheet === 'paste' && <IngredientsImportSheet mode="paste" onAdd={append} onClose={() => setSheet(null)} />}
      {sheet === 'recipe' && (
        <IngredientsImportSheet mode="recipe" url={recipeUrl} onAdd={append} onClose={() => setSheet(null)} onPasteInstead={() => setSheet('paste')} />
      )}
      {sheet === 'spices' && <NamesSheet list="spices" value={spices} onChange={onSpices} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** Notes: the notes editor, tall. Focused on open. */
export function NotesScreen({ value, onChange }: { value?: RichText; onChange: (notes: RichText) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>('[contenteditable]');
    if (!el) return;
    el.focus({ preventScroll: true });
    // Put the caret at the end of what's there.
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, []);
  return (
    <div className="item-detail item-detail--notes" ref={wrap}>
      <RichTextEditor initial={value} onChange={onChange} label="Notes" />
      <p className="t-caption item-detail__help">Anything to remember when you make it.</p>
    </div>
  );
}

/** Tags: add a new one (turned on), and tap your tags on or off. */
export function TagsScreen({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const settings = useSettings();
  const [name, setName] = useState('');
  if (!settings) return null;
  const all = mergeSpices(settings.tags, value, isAlphabetical('tags'));

  async function add() {
    const tag = matchSpice(all, name);
    if (!tag) return;
    setName('');
    if (!value.includes(tag)) onChange([...value, tag]);
    await addName('tags', tag);
  }

  return (
    <div className="item-detail item-detail--tags">
      <div className="detail-input detail-input--add">
        <input
          className="detail-input__control t-input"
          value={name}
          placeholder="New tag"
          aria-label="New tag"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void add();
            }
          }}
        />
        <button type="button" className="soft-button detail-input__add t-caption-strong" onClick={add} disabled={!name.trim()}>
          <Icon name="plus" size={12} />
          Add
        </button>
      </div>

      <div className="item-detail__tags">
        <h3 className="field__label t-label-section">Your tags</h3>
        {all.length ? (
          <div className="tag-chips" role="group" aria-label="Your tags">
            {all.map((tag) => {
              const on = value.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`tag-chip${on ? ' tag-chip--on' : ''}`}
                  aria-pressed={on}
                  onClick={() => onChange(on ? value.filter((t) => t !== tag) : [...value, tag])}
                >
                  {on && <Icon name="check" size={13} />}
                  <span className="t-body-item">{tag}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="t-caption item-detail__help">No tags yet. Type one above and tap Add.</p>
        )}
      </div>
      <p className="t-caption item-detail__help">Tap to add or remove. Tags help you sort your lists, like Fall or Kids.</p>
    </div>
  );
}
