import { useState } from 'react';
import { useCatalog, useIngredientCounts } from '../../data/hooks';
import { deleteFromHistory } from '../../data/history';
import { updateSettings, useSettings } from '../../data/settings';
import type { Item } from '../../data/types';
import { addPick, removePick, setNight } from '../../data/week';
import { mealHistory } from '../../domain/mealHistory';
import { arrangeRecipeBox, type RecipeSort } from '../../domain/recipeBox';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { SectionLabel } from '../../ui/controls';
import { SwipeRow } from '../../ui/SwipeRow';
import { useUndo } from '../../ui/undoContext';
import { ItemFormSheet } from '../items/ItemFormSheet';
import { NotesSheet } from '../items/NotesSheet';
import { NightPickerSheet } from './NightPickerSheet';
import { autoSlot } from './nights';
import { RecipeTools, SortHeading } from './RecipeTools';
import './meal-history.css';

type SheetState =
  { kind: 'notes'; itemId: string } | { kind: 'edit'; itemId: string } | { kind: 'night'; item: Item } | null;

/**
 * Recipe Box rows: every dish that isn't on the Meal Plan (one-offs and removed meals), newest first.
 * + puts it on This Week, Save puts it back on the Meal Plan, swipe left deletes it for good.
 * With categoryId, only that category (e.g. inside Dinner).
 */
export function HistoryList({ categoryId, emptyText }: { categoryId?: string; emptyText?: string }) {
  const catalog = useCatalog();
  const settings = useSettings();
  const undo = useUndo();
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<SheetState>(null);
  // Dishes put on This Week from here stay in the list (with a check) until you leave.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  const countOf = useIngredientCounts();

  if (!catalog || !settings) return null;
  const week = catalog.week;
  const all = mealHistory(
    [...catalog.itemsById.values()].filter((i) => !categoryId || i.categoryId === categoryId),
    (i) => catalog.picksByItem.has(i.id) && !justAdded.has(i.id),
  );
  const tags = settings.tags;
  const sort: RecipeSort = settings.recipeBoxSort ?? 'tag';
  const list = all.filter(({ item }) => matchesSearch(item.name, query));
  const sections = arrangeRecipeBox(list, sort, tags, countOf);
  const categoryOf = (id: string) => catalog.categories.find((c) => c.id === id);

  async function toggle(item: Item) {
    if (catalog!.picksByItem.has(item.id)) {
      await removePick(week, item.id);
      return;
    }
    if (categoryOf(item.categoryId)?.isDinner) {
      const slot = autoSlot(catalog!, settings!.weeklyDinnerPlanner);
      if (slot === undefined) return setSheet({ kind: 'night', item });
      await setNight(week, slot, item.id);
      setJustAdded((s) => new Set(s).add(item.id));
      return;
    }
    await addPick(week, item.id);
    setJustAdded((s) => new Set(s).add(item.id));
  }

  function row({ item, olderIds }: (typeof list)[number]) {
    const added = catalog!.picksByItem.has(item.id);
    return (
      <li key={item.id} className="history-row">
        <SwipeRow
          actionLabel="Delete"
          actionA11yLabel={`Delete ${item.name} for good`}
          onAction={() => undo.run(`Deleted ${item.name}`, () => deleteFromHistory(item.id, olderIds))}
        >
          <div className="add-row">
            <button
              type="button"
              className={`add-row__toggle${added ? ' add-row__toggle--added' : ''}`}
              aria-label={added ? `Remove ${item.name} from This Week` : `Add ${item.name} to This Week`}
              onClick={() => toggle(item)}
            >
              <span className="add-row__circle">
                <Icon name={added ? 'check' : 'plus'} size={14} />
              </span>
            </button>
            <button type="button" className="add-row__name history-row__name" onClick={() => setSheet({ kind: 'notes', itemId: item.id })}>
              <span className="t-body-item">{item.name}</span>
            </button>
            <button
              type="button"
              className="add-row__edit"
              aria-label={`Edit ${item.name}`}
              onClick={() => setSheet({ kind: 'edit', itemId: item.id })}
            >
              <Icon name="pencil" size={19} />
            </button>
          </div>
        </SwipeRow>
      </li>
    );
  }

  return (
    <>
      <RecipeTools
        query={query}
        onQuery={setQuery}
        sort={sort}
        onSort={(recipeBoxSort) => updateSettings({ recipeBoxSort })}
        tags={tags}
        showSearch={all.length > 0}
      />
      <SortHeading count={list.length} query={query} sort={sort} />
      {list.length > 0 ? (
        sections.map((section) => (
          <section key={section.title ?? 'all'} className="add-list" aria-label={section.title ?? undefined}>
            {section.title && (
              <SectionLabel>
                {section.title} · {section.entries.length}
              </SectionLabel>
            )}
            <ul className="add-rows">{section.entries.map(row)}</ul>
          </section>
        ))
      ) : (
        <p className="add-list__empty t-caption">
          {query
            ? 'Nothing in your Recipe Box matches.'
            : (emptyText ?? 'Nothing here yet. One-offs you add to This Week, and meals you remove from your Meal Plan, show up here.')}
        </p>
      )}
      <section className="add-list">
        {list.length > 0 && (
          <p className="history-hint t-footer">+ adds to This Week · ✎ to edit, tag, or move to Staples · Swipe left to delete</p>
        )}
      </section>
      {sheet?.kind === 'notes' && (
        <NotesSheet itemId={sheet.itemId} onClose={() => setSheet(null)} onEdit={() => setSheet({ kind: 'edit', itemId: sheet.itemId })} />
      )}
      {sheet?.kind === 'edit' && <ItemFormSheet itemId={sheet.itemId} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'night' && (
        <NightPickerSheet
          item={sheet.item}
          onClose={() => setSheet(null)}
          onPicked={() => setJustAdded((s) => new Set(s).add(sheet.item.id))}
        />
      )}
    </>
  );
}
