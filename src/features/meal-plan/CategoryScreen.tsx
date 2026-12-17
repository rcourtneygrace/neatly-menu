import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { db } from '../../data/db';
import { useCatalog, useIngredientCounts } from '../../data/hooks';
import { updateSettings, useSettings } from '../../data/settings';
import type { Item } from '../../data/types';
import { addPick, removePick, setNight, deletePicks } from '../../data/week';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { mealHistory } from '../../domain/mealHistory';
import { arrangeRecipeBox, type RecipeSort } from '../../domain/recipeBox';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { PushHeader, SectionLabel } from '../../ui/controls';
import { useUndo } from '../../ui/undoContext';
import { ItemFormSheet } from '../items/ItemFormSheet';
import { NotesSheet } from '../items/NotesSheet';
import { BatchImportSheet } from './BatchImportSheet';
import { HistoryList } from './HistoryList';
import { NightPickerSheet } from './NightPickerSheet';
import { autoSlot, nightLabels } from './nights';
import { RecipeTools, SortHeading } from './RecipeTools';
import './category-screen.css';

type SheetState =
  | { kind: 'import' }
  | { kind: 'new' } | { kind: 'edit'; itemId: string } | { kind: 'notes'; itemId: string } | { kind: 'night'; item: Item } | null;

/** Category screen (SPEC 5.8): what's on This Week, and the rest to add. */
export function CategoryScreen() {
  const colorOf = useCategoryColor();
  const { id } = useParams();
  const catalog = useCatalog();
  const settings = useSettings();
  const undo = useUndo();
  const [sheet, setSheet] = useState<SheetState>(null);
  // Items added from this screen stay in the list (with a check) until you leave.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  // Dinner has two views: your staples (the Meal Plan list) and Dinner's Recipe Box.
  const [tab, setTab] = useState<'staples' | 'history'>('staples');
  const [query, setQuery] = useState('');
  const countOf = useIngredientCounts();

  if (!catalog || !settings) return <main className="screen" />;
  const category = catalog.categories.find((c) => c.id === id);
  if (!category) return <Navigate to="/meal-plan" replace />;

  const items = catalog.itemsByCategory.get(category.id) ?? [];
  const picks = catalog.pickedByCategory.get(category.id) ?? [];
  const pickedItems = picks
    .map((p) => ({ pick: p, item: catalog.itemsById.get(p.itemId)! }))
    .filter((x) => x.item)
    .sort((a, b) => (a.pick.night ?? 9) - (b.pick.night ?? 9) || a.pick.addedAt - b.pick.addedAt);
  const toAdd = items.filter((i) => !catalog.picksByItem.has(i.id) || justAdded.has(i.id));
  const sort: RecipeSort = settings.staplesSort ?? 'az';
  const shown = toAdd.filter((i) => matchesSearch(i.name, query));
  const sections = arrangeRecipeBox(
    shown.map((item) => ({ item })),
    sort,
    settings.tags,
    countOf,
  );
  const week = catalog.week;
  const hasHistory = category.isDinner;
  const historyCount = hasHistory
    ? mealHistory(
        [...catalog.itemsById.values()].filter((i) => i.categoryId === category.id),
        (i) => catalog.picksByItem.has(i.id),
      ).length
    : 0;
  const showHistory = hasHistory && tab === 'history';
  const collapsed = !!settings.onThisWeekCollapsed;

  async function toggle(item: Item) {
    if (catalog!.picksByItem.has(item.id)) {
      await undo.run(`Removed ${item.name} from This Week`, () => removePick(week, item.id));
      return;
    }
    if (category!.isDinner) {
      const slot = autoSlot(catalog!, settings!.weeklyDinnerPlanner);
      if (slot === undefined) return setSheet({ kind: 'night', item });
      await undo.run(`${item.name} ${nightLabels(week, slot, false).on}`, () => setNight(week, slot, item.id));
      setJustAdded((s) => new Set(s).add(item.id));
      return;
    }
    await addPick(week, item.id);
    setJustAdded((s) => new Set(s).add(item.id));
  }

  async function clearAll() {
    await undo.run(`Cleared ${category!.name} from This Week`, async () => {
      await db.transaction('rw', db.picks, () => deletePicks(picks.map((p) => p.id)));
    });
  }

  return (
    <main className="screen category-screen">
      <PushHeader
        backTo="/meal-plan"
        backLabel="Meal Plan"
        title={category.name}
        stripe={colorOf(category)}
        subtitle={`${items.length} to choose from · ${picks.length} this week`}
        action={
          <button type="button" className="push-header__action t-nav-action" onClick={() => setSheet({ kind: 'import' })}>
            Import
          </button>
        }
      />

      <div className="category-screen__content">
        {pickedItems.length > 0 && (
          <section className={`on-week ${categoryClass(colorOf(category))}`} aria-label="On This Week">
            <div className="on-week__head">
              <h2 className="t-label-section on-week__title">
                <button
                  type="button"
                  className="on-week__toggle"
                  aria-expanded={!collapsed}
                  aria-controls="on-week-body"
                  onClick={() => updateSettings({ onThisWeekCollapsed: !collapsed })}
                >
                  <Icon name="chevron-down" size={16} className={`on-week__chevron${collapsed ? ' on-week__chevron--closed' : ''}`} />
                  On This Week · {pickedItems.length}
                </button>
              </h2>
              {!collapsed && (
                <button type="button" className="text-button t-caption-strong" onClick={clearAll}>
                  Clear
                </button>
              )}
            </div>
            {!collapsed && (
              <div id="on-week-body" className="on-week__body">
                <div className="on-week__chips">
                  {pickedItems.map(({ item }) => (
                    <button
                      key={item.id}
                      type="button"
                      className="chip t-caption"
                      aria-label={`Remove ${item.name} from This Week`}
                      onClick={() => undo.run(`Removed ${item.name} from This Week`, () => removePick(week, item.id))}
                    >
                      <span className="chip__name">{item.name}</span>
                      <Icon name="x" size={14} />
                    </button>
                  ))}
                </div>
                <p className="on-week__hint t-footer">Tap a meal to take it off this week.</p>
              </div>
            )}
          </section>
        )}

        {hasHistory && (
          <div className="segmented" role="tablist" aria-label={`${category.name} views`}>
            <button
              type="button"
              role="tab"
              aria-selected={!showHistory}
              className="segmented__option t-body-item"
              onClick={() => setTab('staples')}
            >
              Staples · {items.length}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={showHistory}
              className="segmented__option t-body-item"
              onClick={() => setTab('history')}
            >
              Recipe Box · {historyCount}
            </button>
          </div>
        )}

        {showHistory && (
          <HistoryList
            categoryId={category.id}
            emptyText={`Nothing here yet. ${category.name} one-offs, and dishes you take off your staples, show up here.`}
          />
        )}

        {!showHistory && (
          <>
            <RecipeTools
              query={query}
              onQuery={setQuery}
              sort={sort}
              onSort={(staplesSort) => updateSettings({ staplesSort })}
              tags={settings.tags}
              showSearch={toAdd.length > 0}
            />
            {query || sort !== 'az' ? (
              <SortHeading count={shown.length} query={query} sort={sort} />
            ) : (
              shown.length > 0 && <SectionLabel>{hasHistory ? 'Your staples' : 'Add to this week'}</SectionLabel>
            )}
            {shown.length > 0 ? (
              sections.map((section) => (
                <section key={section.title ?? 'all'} className="add-list" aria-label={section.title ?? undefined}>
                  {section.title && (
                    <SectionLabel>
                      {section.title} · {section.entries.length}
                    </SectionLabel>
                  )}
                  <ul className="add-rows">
                    {section.entries.map(({ item }) => {
                      const added = catalog.picksByItem.has(item.id);
                      return (
                        <li key={item.id} className="add-row">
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
                          <button
                            type="button"
                            className="add-row__name t-body-item"
                            onClick={() => setSheet({ kind: 'notes', itemId: item.id })}
                          >
                            {item.name}
                          </button>
                          <button
                            type="button"
                            className="add-row__edit"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => setSheet({ kind: 'edit', itemId: item.id })}
                          >
                            <Icon name="pencil" size={19} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))
            ) : query ? (
              <p className="add-list__empty t-caption">Nothing on your {category.name} list matches.</p>
            ) : items.length > 0 ? (
              <p className="add-list__empty t-caption">Everything’s on This Week! Add something new or check your list.</p>
            ) : (
              <p className="add-list__empty t-caption">Nothing here yet. Tap + to add your first {category.name.toLowerCase()} idea.</p>
            )}
          </>
        )}
      </div>

      <button
        type="button"
        className="fab"
        aria-label={showHistory ? 'New meal in your Recipe Box' : 'New staple'}
        onClick={() => setSheet({ kind: 'new' })}
      >
        <Icon name="plus" size={26} />
      </button>

      {sheet?.kind === 'import' && (
        <BatchImportSheet
          category={category}
          existingNames={[...catalog.itemsById.values()].filter((i) => i.categoryId === category.id).map((i) => i.name)}
          isOneOff={showHistory}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'new' && <ItemFormSheet defaultCategoryId={category.id} toRecipeBox={showHistory} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'edit' && <ItemFormSheet itemId={sheet.itemId} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'notes' && (
        <NotesSheet itemId={sheet.itemId} onClose={() => setSheet(null)} onEdit={() => setSheet({ kind: 'edit', itemId: sheet.itemId })} />
      )}
      {sheet?.kind === 'night' && (
        <NightPickerSheet
          item={sheet.item}
          onClose={() => setSheet(null)}
          onPicked={() => setJustAdded((s) => new Set(s).add(sheet.item.id))}
        />
      )}
    </main>
  );
}
