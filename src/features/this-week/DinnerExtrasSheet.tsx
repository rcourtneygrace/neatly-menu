import { useEffect, useRef, useState } from 'react';
import { useCatalog } from '../../data/hooks';
import type { Item } from '../../data/types';
import { restoreSnapshot, takeSnapshot, type Snapshot } from '../../data/undo';
import { setExtra } from '../../data/week';
import { categoryClass } from '../../domain/categoryColors';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { SearchField, SectionLabel } from '../../ui/controls';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { useCategoryColor } from '../../ui/useCategoryColor';
import './this-week-sheets.css';

const count = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/**
 * Add to ‹Dinner› (owner request 2026-12-14, Figma "Dinner sheet · add sides & extras"): pick a category, then tick
 * as many of its items as you like to go with this dinner. Changes apply as you tap; Done keeps them, Cancel puts
 * them back the way they were when the sheet opened (like Add to ‹Category›, SPEC 5.4).
 */
export function DinnerExtrasSheet({ itemId, categoryId, onClose }: { itemId: string; categoryId?: string; onClose: () => void }) {
  const catalog = useCatalog();
  const colorOf = useCategoryColor();
  const [page, setPage] = useState<string | undefined>(categoryId);
  const [query, setQuery] = useState('');
  const before = useRef<Snapshot | null>(null);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    void takeSnapshot().then((s) => (before.current = s));
  }, []);

  const dinner = catalog?.itemsById.get(itemId);
  const dinnerPick = catalog?.picksByItem.get(itemId);
  // The dinner went away (cleared on another phone): nothing to add to.
  useEffect(() => {
    if (catalog && !dinnerPick) onClose();
  }, [catalog, dinnerPick, onClose]);
  if (!catalog || !dinner || !dinnerPick) return null;

  const extras = catalog.extrasByPick.get(dinnerPick.id) ?? [];
  const isOn = (id: string) => extras.some((p) => p.itemId === id);
  const categories = catalog.categories.filter((c) => !c.isDinner);
  const category = categories.find((c) => c.id === page);

  async function toggle(item: Item) {
    setChanged(true);
    await setExtra(dinnerPick!.id, item.id, !isOn(item.id));
  }

  async function cancel() {
    if (changed && before.current) await restoreSnapshot(before.current);
    onClose();
  }

  const done = <SheetAction onClick={onClose}>Done</SheetAction>;

  if (!category) {
    return (
      <Sheet title={`Add to ${dinner.name}`} onClose={cancel} trailing={changed ? done : undefined}>
        <div className="tw-sheet">
          <SectionLabel>What are you adding?</SectionLabel>
          {categories.length ? (
            <ul className="pick-list">
              {categories.map((c) => {
                const on = extras.filter((p) => catalog.itemsById.get(p.itemId)?.categoryId === c.id).length;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`pick-list__row extras-category ${categoryClass(colorOf(c))}`}
                      onClick={() => {
                        setQuery('');
                        setPage(c.id);
                      }}
                    >
                      <span className="extras-category__swatch" aria-hidden />
                      <span className="pick-list__name t-body-item">{c.name}</span>
                      <span className="pick-list__meta t-caption">
                        {on ? `${on} added · ` : ''}
                        {count(catalog.itemsByCategory.get(c.id)?.length ?? 0)}
                      </span>
                      <Icon name="chevron-right" size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tw-sheet__empty t-caption">Make another category in Settings, like Sides or Drinks, to add it to a dinner.</p>
          )}
        </div>
      </Sheet>
    );
  }

  const noun = category.name.toLowerCase();
  // Meal Plan items, plus anything already on this dinner (a one-off, say) so it can be unticked.
  const planItems = catalog.itemsByCategory.get(category.id) ?? [];
  const attached = extras
    .map((p) => catalog.itemsById.get(p.itemId))
    .filter((i): i is Item => !!i && i.categoryId === category.id && !planItems.includes(i));
  const items = [...planItems, ...attached].filter((i) => matchesSearch(i.name, query));

  return (
    <Sheet
      title={category.name}
      onClose={cancel}
      leading={
        <button type="button" className="sheet__nav-button sheet__nav-back t-nav-action" onClick={() => setPage(undefined)}>
          <Icon name="chevron-left" size={18} />
          Back
        </button>
      }
      trailing={done}
    >
      <div className="tw-sheet">
        <SearchField value={query} onChange={setQuery} placeholder={`Search your ${noun}`} />
        <SectionLabel>Pick as many as you like</SectionLabel>
        {items.length ? (
          <ul className="pick-list">
            {items.map((item) => {
              const on = isOn(item.id);
              return (
                <li key={item.id}>
                  <button type="button" className="pick-list__row" aria-pressed={on} onClick={() => toggle(item)}>
                    <span className="pick-list__name t-body-item">{item.name}</span>
                    <span className={`extras-check${on ? ' extras-check--on' : ''}`} aria-hidden>
                      {on && <Icon name="check" size={14} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="tw-sheet__empty t-caption">
            {query ? `No ${noun} on your Meal Plan match.` : `No ${noun} on your Meal Plan yet. Add some on Meal Plan.`}
          </p>
        )}
      </div>
    </Sheet>
  );
}
