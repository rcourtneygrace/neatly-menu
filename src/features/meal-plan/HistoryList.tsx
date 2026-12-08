import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { deleteFromHistory, saveFromHistory } from '../../data/history';
import { useSettings } from '../../data/settings';
import type { Item } from '../../data/types';
import { addPick, removePick, setNight } from '../../data/week';
import { historyTime, mealHistory } from '../../domain/mealHistory';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { SearchField, SectionLabel } from '../../ui/controls';
import { NamesSheet } from '../../ui/SpicesField';
import { SwipeRow } from '../../ui/SwipeRow';
import { useUndo } from '../../ui/undoContext';
import { ItemFormSheet } from '../items/ItemFormSheet';
import { NotesSheet } from '../items/NotesSheet';
import { NightPickerSheet } from './NightPickerSheet';
import { autoSlot } from './nights';
import './meal-history.css';

const shortDate = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

/** Filter value for meals with no tag. Not a possible tag name (tags are typed text without control characters). */
const UNTAGGED = '\u0000untagged';

type SheetState =
  { kind: 'notes'; itemId: string } | { kind: 'edit'; itemId: string } | { kind: 'night'; item: Item } | { kind: 'tags' } | null;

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
  // Tag filter: a tag name, UNTAGGED, or null = everything.
  const [tag, setTag] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  // Dishes put on This Week from here stay in the list (with a check) until you leave.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());

  if (!catalog || !settings) return null;
  const week = catalog.week;
  const all = mealHistory(
    [...catalog.itemsById.values()].filter((i) => !categoryId || i.categoryId === categoryId),
    (i) => catalog.picksByItem.has(i.id) && !justAdded.has(i.id),
  );
  const tags = settings.tags;
  const shownTag = tag === UNTAGGED || (tag && tags.includes(tag)) ? tag : null;
  // A dish counts as untagged when none of its tags are on the list any more.
  const hasTag = (i: Item, t: string) => (t === UNTAGGED ? !i.tags?.some((x) => tags.includes(x)) : !!i.tags?.includes(t));
  const tagCount = (t: string) => all.filter(({ item }) => hasTag(item, t)).length;
  const list = all.filter(({ item }) => matchesSearch(item.name, query) && (!shownTag || hasTag(item, shownTag)));
  const tagName = (t: string) => (t === UNTAGGED ? 'Untagged' : t);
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

  return (
    <>
      {all.length > 0 && <SearchField value={query} onChange={setQuery} placeholder="Search your Recipe Box" />}
      <div className="tag-filter" role="group" aria-label="Show tag">
        {tags.length > 0 && (
          <button type="button" className="tag-chip t-caption-strong" aria-pressed={!shownTag} onClick={() => setTag(null)}>
            All · {all.length}
          </button>
        )}
        {(tags.length ? [...tags, UNTAGGED] : []).map((t) => (
          <button
            key={t}
            type="button"
            className="tag-chip t-caption-strong"
            aria-pressed={shownTag === t}
            onClick={() => setTag(shownTag === t ? null : t)}
          >
            {tagName(t)} · {tagCount(t)}
          </button>
        ))}
        <button type="button" className="tag-chip tag-chip--edit t-caption-strong" onClick={() => setSheet({ kind: 'tags' })}>
          <Icon name={tags.length ? 'pencil' : 'plus'} size={14} />
          {tags.length ? 'Edit tags' : 'Make tags to sort your meals'}
        </button>
      </div>
      <section className="add-list">
        {all.length > 0 && (
          <SectionLabel>{query ? `${list.length} found` : shownTag ? `${tagName(shownTag)} · newest first` : 'Newest first'}</SectionLabel>
        )}
        {list.length > 0 ? (
          <ul className="add-rows">
            {list.map(({ item, olderIds }) => {
              const added = catalog.picksByItem.has(item.id);
              const category = categoryOf(item.categoryId);
              const when = `${item.removedAt ? 'Removed' : 'Added'} ${shortDate.format(historyTime(item))}`;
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
                      <button
                        type="button"
                        className="add-row__name history-row__name"
                        onClick={() => setSheet({ kind: 'notes', itemId: item.id })}
                      >
                        <span className="t-body-item">{item.name}</span>
                        <span className="t-footer history-row__meta">
                          {categoryId ? '' : `${category?.name ?? 'No category'} · `}
                          {added ? 'On This Week' : when}
                          {!!item.tags?.length && ` · ${item.tags.join(', ')}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="history-row__save t-caption-strong"
                        aria-label={`Save ${item.name} to your Meal Plan`}
                        onClick={() =>
                          undo.run(`${item.name} saved to ${category?.name ?? 'your Meal Plan'}`, () => saveFromHistory(item.id, olderIds))
                        }
                      >
                        <Icon name="bookmark-plus" size={18} />
                        Save
                      </button>
                    </div>
                  </SwipeRow>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="add-list__empty t-caption">
            {query
              ? 'Nothing in your Recipe Box matches.'
              : shownTag
                ? shownTag === UNTAGGED
                  ? 'Every meal here has a tag.'
                  : `Nothing tagged ${shownTag} yet. Tap a meal, then Edit, to tag it.`
                : (emptyText ?? 'Nothing here yet. One-offs you add to This Week, and meals you remove from your Meal Plan, show up here.')}
          </p>
        )}
        {list.length > 0 && (
          <p className="history-hint t-footer">
            + adds to This Week · Save puts it back on your Meal Plan · Tap a meal, then Edit, to tag it · Swipe left to delete
          </p>
        )}
      </section>
      {sheet?.kind === 'tags' && <NamesSheet list="tags" onClose={() => setSheet(null)} />}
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
