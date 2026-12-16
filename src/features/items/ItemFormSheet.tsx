import { useEffect, useRef, useState } from 'react';
import { useCatalog, useItem } from '../../data/hooks';
import { deleteFromHistory, moveToHistory, saveFromHistory } from '../../data/history';
import { createItem, updateItem } from '../../data/items';
import type { Ingredient, Item, RichText } from '../../data/types';
import { detailLabel, detailSummary, type DetailKey } from '../../domain/itemDetails';
import { mealHistory } from '../../domain/mealHistory';
import { isRichTextEmpty, normalizeRichText } from '../../domain/richText';
import { DangerButton } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { newIngredientRow, type IngredientRow } from '../../ui/ingredientRows';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { NamesSheet } from '../../ui/SpicesField';
import { useUndo } from '../../ui/undoContext';
import { CategoryFormSheet } from '../categories/CategoryFormSheet';
import { CategoryDropdown } from './CategoryDropdown';
import { IngredientsScreen, NotesScreen, RecipeLinkScreen, TagsScreen } from './ItemDetailScreens';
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
      <Sheet title="Edit Item" onClose={onClose} tall>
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

const DETAILS: { key: DetailKey; title: string }[] = [
  { key: 'recipe', title: 'Recipe link' },
  { key: 'ingredients', title: 'Ingredients' },
  { key: 'prep', title: 'Prep ahead' },
  { key: 'notes', title: 'Notes' },
  { key: 'tags', title: 'Tags' },
];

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
  // The draft: every field, detail screens included. Only Save writes it; Cancel drops it.
  const [name, setName] = useState(existing?.item.name ?? '');
  const [pickedCategoryId, setCategoryId] = useState(existing?.item.categoryId ?? defaultCategoryId);
  const [recipeUrl, setRecipeUrl] = useState(existing?.item.recipeUrl ?? '');
  const [rows, setRows] = useState<IngredientRow[]>(() => existing?.ingredients.map((i) => newIngredientRow(i.text, i.id)) ?? []);
  const [spices, setSpices] = useState<string[]>(existing?.item.spices ?? []);
  const [tags, setTags] = useState<string[]>(existing?.item.tags ?? []);
  const [prep, setPrep] = useState<string[]>(existing?.item.prep ?? []);
  // Prep ahead opens the picker over the sheet (like Spices), not a screen inside it.
  const [prepOpen, setPrepOpen] = useState(false);
  const [notes, setNotes] = useState<RichText | undefined>(existing?.item.notes);
  // The detail screen pushed inside the sheet, and the card to focus again on the way back.
  const [screen, setScreen] = useState<{ key: DetailKey | null; motion?: 'push' | 'pop' }>({ key: null });
  const [newCategory, setNewCategory] = useState(false);
  const returnTo = useRef<DetailKey | null>(null);
  const form = useRef<HTMLDivElement>(null);

  // New items go where the user came from, else Dinner.
  const categoryId = pickedCategoryId ?? catalog?.categories.find((c) => c.isDinner)?.id ?? catalog?.categories[0]?.id;
  const canSave = name.trim().length > 0 && !!categoryId;
  const mainTitle = itemId ? 'Edit Item' : toRecipeBox ? 'New in Recipe Box' : 'New Item';

  useEffect(() => {
    if (screen.key || !returnTo.current) return;
    form.current?.querySelector<HTMLElement>(`[data-detail="${returnTo.current}"]`)?.focus({ preventScroll: true });
    returnTo.current = null;
  }, [screen.key]);

  function openDetail(key: DetailKey) {
    if (key === 'prep') return setPrepOpen(true);
    returnTo.current = key;
    setScreen({ key, motion: 'push' });
  }

  function back() {
    setRows((r) => r.filter((row) => row.text.trim()));
    setScreen({ key: null, motion: 'pop' });
  }

  /** Writes the form; returns false when it can't be saved yet. */
  async function persist(): Promise<boolean> {
    if (!canSave || !categoryId) return false;
    const cleanNotes = notes && !isRichTextEmpty(notes) ? normalizeRichText(notes) : undefined;
    const kept = rows.filter((r) => r.text.trim());
    const url = recipeUrl.trim();
    if (itemId) {
      await updateItem(itemId, {
        name,
        categoryId,
        recipeUrl: url,
        notes: cleanNotes,
        ingredients: kept.map((r) => ({ id: r.id, text: r.text })),
        spices,
        tags,
        prep,
      });
    } else {
      await createItem({
        name,
        categoryId,
        recipeUrl: url,
        notes: cleanNotes,
        ingredients: kept.map((r) => r.text),
        spices,
        tags,
        prep,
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

  const draft = { recipeUrl, ingredients: rows.map((r) => r.text), spices, prep, notes, tags };
  const detail = DETAILS.find((d) => d.key === screen.key);

  return (
    <>
      <Sheet
        title={detail?.title ?? mainTitle}
        onClose={onClose}
        tall
        screen={{ key: screen.key ?? 'main', motion: screen.motion }}
        leading={
          detail ? (
            <button type="button" className="sheet__nav-button sheet__nav-back t-nav-action" onClick={back}>
              <Icon name="chevron-left" size={18} />
              {itemId ? 'Edit Item' : 'New Item'}
            </button>
          ) : undefined
        }
        trailing={
          detail ? (
            <SheetAction onClick={back}>Done</SheetAction>
          ) : (
            <SheetAction onClick={save} disabled={!canSave}>
              Save
            </SheetAction>
          )
        }
      >
        {catalog && screen.key === 'recipe' && <RecipeLinkScreen value={recipeUrl} onChange={setRecipeUrl} onDone={back} />}
        {catalog && screen.key === 'ingredients' && (
          <IngredientsScreen rows={rows} onRows={setRows} spices={spices} onSpices={setSpices} recipeUrl={recipeUrl} />
        )}
        {catalog && screen.key === 'notes' && <NotesScreen value={notes} onChange={setNotes} />}
        {catalog && screen.key === 'tags' && <TagsScreen value={tags} onChange={setTags} />}
        {catalog && !screen.key && (
          <div className="item-form" ref={form}>
            <div className="item-form__name">
              <label className="field__label t-label-section" htmlFor="item-name">
                Name
              </label>
              <input
                id="item-name"
                className="item-form__name-input t-title-dinner"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name this item"
                autoFocus={!itemId && !screen.motion}
                autoComplete="off"
                enterKeyHint="done"
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </div>

            <CategoryDropdown
              categories={catalog.categories}
              value={categoryId}
              onChange={setCategoryId}
              onNewCategory={() => setNewCategory(true)}
            />

            <section className="item-form__details" aria-labelledby="item-details-label">
              <div className="item-form__details-label">
                <h3 id="item-details-label" className="field__label t-label-section">
                  Add details
                </h3>
                <span className="t-footer item-form__optional">optional</span>
              </div>
              <div className="detail-cards">
                {DETAILS.map(({ key, title }) => {
                  const summary = detailSummary(key, draft);
                  return (
                    <button
                      key={key}
                      type="button"
                      className="detail-card"
                      data-detail={key}
                      aria-label={detailLabel(title, summary)}
                      onClick={() => openDetail(key)}
                    >
                      <span className="detail-card__title t-heading-detail">{title}</span>
                      {summary ? (
                        <>
                          <span className="detail-card__summary t-caption">{summary}</span>
                          <Icon name="chevron-right" size={16} className="detail-card__chevron" />
                        </>
                      ) : (
                        <span className="detail-card__add t-caption-strong">
                          <Icon name="plus" size={14} />
                          Add
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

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
      {prepOpen && (
        <NamesSheet
          list="prep"
          value={prep}
          onChange={setPrep}
          onClose={() => {
            setPrepOpen(false);
            requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[data-detail="prep"]')?.focus({ preventScroll: true }));
          }}
        />
      )}
      {newCategory && <CategoryFormSheet onClose={() => setNewCategory(false)} onCreated={(c) => setCategoryId(c.id)} />}
    </>
  );
}
