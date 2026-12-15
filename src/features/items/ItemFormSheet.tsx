import { useState } from 'react';
import { createCategory } from '../../data/categories';
import { useCatalog, useItem } from '../../data/hooks';
import { deleteFromHistory, moveToHistory, saveFromHistory } from '../../data/history';
import { createItem, updateItem } from '../../data/items';
import type { Ingredient, Item, RichText } from '../../data/types';
import { suggestColor, type CategoryColorKey } from '../../domain/categoryColors';
import { mealHistory } from '../../domain/mealHistory';
import { isRichTextEmpty, normalizeRichText } from '../../domain/richText';
import { CategoryPill, ColorPicker, DangerButton, Field, TextInput } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { newIngredientRow, type IngredientRow } from '../../ui/ingredientRows';
import { IngredientsField } from '../../ui/IngredientsField';
import { RichTextEditor } from '../../ui/RichText';
import { SpicesField, TagsField } from '../../ui/SpicesField';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import './item-form.css';

/**
 * New Item / Edit Item (SPEC 5.9). New when `itemId` is missing.
 * Edit waits for the saved item, then opens the form already filled in.
 */
export function ItemFormSheet({
  itemId,
  defaultCategoryId,
  toRecipeBox,
  onClose,
}: {
  itemId?: string;
  defaultCategoryId?: string;
  /** New item goes into the Recipe Box (not on the Meal Plan): + on Dinner › Recipe Box. */
  toRecipeBox?: boolean;
  onClose: () => void;
}) {
  const existing = useItem(itemId);
  if (itemId && !existing) {
    return (
      <Sheet title="Edit Item" onClose={onClose}>
        {null}
      </Sheet>
    );
  }
  return (
    <ItemForm
      key={itemId ?? 'new'}
      existing={existing ?? undefined}
      defaultCategoryId={defaultCategoryId}
      toRecipeBox={toRecipeBox}
      onClose={onClose}
    />
  );
}

function ItemForm({
  existing,
  defaultCategoryId,
  toRecipeBox,
  onClose,
}: {
  existing?: { item: Item; ingredients: Ingredient[] };
  defaultCategoryId?: string;
  toRecipeBox?: boolean;
  onClose: () => void;
}) {
  const catalog = useCatalog();
  const undo = useUndo();
  const itemId = existing?.item.id;
  const [name, setName] = useState(existing?.item.name ?? '');
  const [categoryId, setCategoryId] = useState(existing?.item.categoryId ?? defaultCategoryId);
  const [recipeUrl, setRecipeUrl] = useState(existing?.item.recipeUrl ?? '');
  const [rows, setRows] = useState<IngredientRow[]>(() => existing?.ingredients.map((i) => newIngredientRow(i.text, i.id)) ?? []);
  const [spices, setSpices] = useState<string[]>(existing?.item.spices ?? []);
  const [tags, setTags] = useState<string[]>(existing?.item.tags ?? []);
  const [notes, setNotes] = useState<RichText | undefined>(existing?.item.notes);

  const canSave = name.trim().length > 0 && !!categoryId;

  /** Writes the form; returns false when it can't be saved yet. */
  async function persist(): Promise<boolean> {
    if (!canSave || !categoryId) return false;
    const cleanNotes = notes && !isRichTextEmpty(notes) ? normalizeRichText(notes) : undefined;
    if (itemId) {
      await updateItem(itemId, {
        name,
        categoryId,
        recipeUrl,
        notes: cleanNotes,
        ingredients: rows.map((r) => ({ id: r.id, text: r.text })),
        spices,
        tags,
      });
    } else {
      await createItem({
        name,
        categoryId,
        recipeUrl,
        notes: cleanNotes,
        ingredients: rows.map((r) => r.text),
        spices,
        tags,
        isOneOff: !!toRecipeBox,
      });
    }
    return true;
  }

  async function save() {
    if (await persist()) onClose();
  }

  /** Recipe Box → Staples: saves the edits, puts the meal on the Meal Plan, and tidies older copies of it. */
  async function moveToStaples() {
    if (!itemId || !catalog || !(await persist())) return;
    const entry = mealHistory([...catalog.itemsById.values()]).find((e) => e.item.id === itemId || e.olderIds.includes(itemId));
    const older = (entry ? [entry.item.id, ...entry.olderIds] : []).filter((id) => id !== itemId);
    const where = catalog.categories.find((c) => c.id === categoryId)?.name ?? 'your staples';
    await undo.run(`${name.trim()} moved to ${where} staples`, () => saveFromHistory(itemId, older));
    onClose();
  }

  // Removing keeps the dish in the Recipe Box; only a dish already there is deleted for good.
  const inHistory = !!existing?.item.isOneOff && !!itemId && !catalog?.picksByItem.has(itemId);
  const removeLabel = !existing
    ? ''
    : !existing.item.isOneOff
      ? 'Remove from Meal Plan'
      : inHistory
        ? 'Delete forever'
        : 'Remove from This Week';

  async function remove() {
    if (!itemId || !existing) return;
    const name = existing.item.name;
    if (inHistory) await undo.run(`Deleted ${name}`, () => deleteFromHistory(itemId));
    else await undo.run(`${name} moved to your Recipe Box`, () => moveToHistory(itemId));
    onClose();
  }

  const ingredientCount = rows.filter((r) => r.text.trim()).length;

  return (
    <Sheet
      title={itemId ? 'Edit Item' : toRecipeBox ? 'New in Recipe Box' : 'New Item'}
      onClose={onClose}
      trailing={
        <SheetAction onClick={save} disabled={!canSave}>
          Save
        </SheetAction>
      }
    >
      {catalog && (
        <div className="item-form">
          <Field label="Name" htmlFor="item-name">
            <TextInput id="item-name" value={name} onChange={setName} placeholder="Chicken Tacos" autoFocus={!itemId} />
          </Field>

          <Field label="Category">
            <CategoryPicker categoryId={categoryId} onChange={setCategoryId} />
          </Field>

          <Field label="Recipe link" note="(optional)" htmlFor="item-recipe">
            <TextInput
              id="item-recipe"
              type="url"
              inputMode="url"
              icon="link"
              value={recipeUrl}
              onChange={setRecipeUrl}
              placeholder="Paste a link to the recipe"
            />
          </Field>

          <Field label="Ingredients" note={`(optional)${ingredientCount ? ` · ${ingredientCount}` : ''}`}>
            <IngredientsField rows={rows} onChange={setRows} recipeUrl={recipeUrl} recipeInputId="item-recipe" />
          </Field>

          <Field label="Spices" note={`(optional)${spices.length ? ` · ${spices.length}` : ''}`}>
            <SpicesField value={spices} onChange={setSpices} />
          </Field>

          <Field label="Notes" note="(optional)">
            <RichTextEditor initial={notes} onChange={setNotes} label="Notes" />
          </Field>

          <Field label="Tags" note={tags.length ? `· ${tags.length}` : '(optional) · e.g. Fall or Kids, to sort your lists'}>
            <TagsField value={tags} onChange={setTags} />
          </Field>

          {inHistory && (
            <div className="item-form__remove">
              <button type="button" className="soft-button t-nav-title item-form__move" onClick={moveToStaples} disabled={!canSave}>
                <Icon name="bookmark-plus" size={20} />
                Move to Staples
              </button>
              <p className="t-footer item-form__remove-note">Puts it on your Meal Plan so it’s always there to pick.</p>
            </div>
          )}

          {itemId && (
            <div className="item-form__remove">
              <DangerButton onClick={remove}>{removeLabel}</DangerButton>
              <p className="t-footer item-form__remove-note">
                {inHistory ? 'Removes it from your Recipe Box too.' : 'It stays in your Recipe Box, so you can add it again later.'}
              </p>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** Category pills plus "+ New category" (name + color, created and selected in one step). */
function CategoryPicker({ categoryId, onChange }: { categoryId?: string; onChange: (id: string) => void }) {
  const catalog = useCatalog();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<CategoryColorKey>();
  if (!catalog) return null;
  const color = newColor ?? suggestColor(catalog.categories);

  async function add() {
    if (!newName.trim()) return;
    const created = await createCategory(newName, color);
    onChange(created.id);
    setAdding(false);
    setNewName('');
    setNewColor(undefined);
  }

  return (
    <div className="item-form__cats">
      <div className="cat-pills">
        {catalog.categories.map((c) => (
          <CategoryPill key={c.id} category={c} selected={c.id === categoryId} onSelect={() => onChange(c.id)} />
        ))}
        {!adding && (
          <button type="button" className="cat-pill cat-pill--new" onClick={() => setAdding(true)}>
            <Icon name="plus" size={14} />
            New category
          </button>
        )}
      </div>
      {adding && (
        <div className="item-form__new-cat">
          <TextInput value={newName} onChange={setNewName} placeholder="Category name" autoFocus onEnter={add} />
          <ColorPicker value={color} onChange={setNewColor} />
          <div className="item-form__new-cat-actions">
            <button type="button" className="text-button t-caption-strong" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="button" className="pill pill--filled" onClick={add} disabled={!newName.trim()}>
              <span className="t-caption-strong pill__bold">Add category</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
