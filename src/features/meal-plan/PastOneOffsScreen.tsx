import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { deleteOneOff, saveOneOff } from '../../data/oneOffs';
import { useSettings } from '../../data/settings';
import type { Item } from '../../data/types';
import { addPick, removePick } from '../../data/week';
import { pastOneOffs } from '../../domain/pastOneOffs';
import { Icon } from '../../ui';
import { PushHeader, SectionLabel } from '../../ui/controls';
import { SwipeRow } from '../../ui/SwipeRow';
import { useUndo } from '../../ui/undoContext';
import { NotesSheet } from '../items/NotesSheet';
import { ItemFormSheet } from '../items/ItemFormSheet';
import { NightPickerSheet } from './NightPickerSheet';
import './category-screen.css';
import './past-one-offs.css';

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

type SheetState = { kind: 'notes'; itemId: string } | { kind: 'edit'; itemId: string } | { kind: 'night'; item: Item } | null;

/**
 * Past one-offs: dishes written in for a week. Save a good one to the Meal Plan, or put it back on This Week.
 * Swipe left to delete.
 */
export function PastOneOffsScreen() {
  const catalog = useCatalog();
  const settings = useSettings();
  const undo = useUndo();
  const [sheet, setSheet] = useState<SheetState>(null);
  // Dishes put on This Week from here stay in the list (with a check) until you leave.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());

  if (!catalog || !settings) return <main className="screen" />;
  const week = catalog.week;
  const list = pastOneOffs([...catalog.itemsById.values()], (id) => catalog.picksByItem.has(id) && !justAdded.has(id));
  const categoryOf = (id: string) => catalog.categories.find((c) => c.id === id);

  async function toggle(item: Item) {
    if (catalog!.picksByItem.has(item.id)) {
      await removePick(week, item.id);
      return;
    }
    if (categoryOf(item.categoryId)?.isDinner && settings!.weeklyDinnerPlanner) {
      setSheet({ kind: 'night', item });
      return;
    }
    await addPick(week, item.id);
    setJustAdded((s) => new Set(s).add(item.id));
  }

  return (
    <main className="screen category-screen">
      <PushHeader
        backTo="/meal-plan"
        backLabel="Meal Plan"
        title="Past one-offs"
        subtitle="Dishes you wrote in for a week. Liked one? Save it to your Meal Plan."
      />

      <div className="category-screen__content">
        <section className="add-list">
          <SectionLabel>Newest first</SectionLabel>
          {list.length > 0 ? (
            <ul className="add-rows">
              {list.map(({ item, olderIds }) => {
                const added = catalog.picksByItem.has(item.id);
                const category = categoryOf(item.categoryId);
                return (
                  <li key={item.id} className="past-row">
                    <SwipeRow
                      actionLabel="Delete"
                      actionA11yLabel={`Delete ${item.name}`}
                      onAction={() => undo.run(`Deleted ${item.name}`, () => deleteOneOff(item.id, olderIds))}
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
                          className="add-row__name past-row__name"
                          onClick={() => setSheet({ kind: 'notes', itemId: item.id })}
                        >
                          <span className="t-body-item">{item.name}</span>
                          <span className="t-footer past-row__meta">
                            {category?.name ?? 'No category'} · {shortDate.format(item.createdAt)}
                            {added ? ' · On This Week' : ''}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="past-row__save t-caption-strong"
                          aria-label={`Save ${item.name} to your Meal Plan`}
                          onClick={() => undo.run(`${item.name} saved to ${category?.name ?? 'your Meal Plan'}`, () => saveOneOff(item.id, olderIds))}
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
              No past one-offs yet. When you add a one-off to This Week, it shows up here after the week is over.
            </p>
          )}
          {list.length > 0 && <p className="past-hint t-footer">Tap + to put one on This Week. Swipe left to delete.</p>}
        </section>
      </div>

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
    </main>
  );
}
