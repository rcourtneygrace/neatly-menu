import { useEffect, useRef, useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { restoreSnapshot, takeSnapshot, type Snapshot } from '../../data/undo';
import { addPick, removePick } from '../../data/week';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { SearchField, SectionLabel } from '../../ui/controls';
import { Sheet, SheetAction } from '../../ui/Sheet';
import '../meal-plan/category-screen.css';
import { HistoryPickerSheet } from './HistoryPickerSheet';
import { sheetHistory } from './sheetHistory';
import './this-week-sheets.css';

/**
 * Add to ‹Category› (SPEC 5.4): pick several items with +; changes apply as you tap.
 * Done keeps them; Cancel puts This Week back the way it was when the sheet opened.
 */
export function AddToCategorySheet({ categoryId, onClose, onOneOff }: { categoryId: string; onClose: () => void; onOneOff: () => void }) {
  const catalog = useCatalog();
  const [query, setQuery] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const before = useRef<Snapshot | null>(null);
  const changed = useRef(false);

  useEffect(() => {
    void takeSnapshot().then((s) => (before.current = s));
  }, []);

  if (!catalog) return null;
  const category = catalog.categories.find((c) => c.id === categoryId);
  if (!category) return null;
  const items = catalog.itemsByCategory.get(category.id) ?? [];
  const shown = items.filter((i) => matchesSearch(i.name, query));
  const added = items.filter((i) => catalog.picksByItem.has(i.id)).length;
  const noun = category.name.toLowerCase();
  const historyCount = sheetHistory(catalog, category.id, '').length;

  async function toggle(itemId: string) {
    changed.current = true;
    if (catalog!.picksByItem.has(itemId)) await removePick(catalog!.week, itemId);
    else await addPick(catalog!.week, itemId);
  }

  function row(item: { id: string; name: string }) {
    const on = catalog!.picksByItem.has(item.id);
    return (
      <li key={item.id} className="add-row">
        <button
          type="button"
          className={`add-row__toggle${on ? ' add-row__toggle--added' : ''}`}
          aria-label={on ? `Remove ${item.name} from This Week` : `Add ${item.name} to This Week`}
          onClick={() => toggle(item.id)}
        >
          <span className="add-row__circle">
            <Icon name={on ? 'check' : 'plus'} size={14} />
          </span>
        </button>
        <button type="button" className="add-row__name t-body-item" onClick={() => toggle(item.id)} tabIndex={-1} aria-hidden>
          {item.name}
        </button>
      </li>
    );
  }

  async function cancel() {
    if (changed.current && before.current) await restoreSnapshot(before.current);
    onClose();
  }

  return (
    <>
      <Sheet
        title={`Add to ${category.name}`}
        onClose={cancel}
        trailing={<SheetAction onClick={onClose}>Done</SheetAction>}
      >
        <div className="tw-sheet">
          <SearchField value={query} onChange={setQuery} placeholder={`Search your ${noun}`} />
          <button type="button" className="soft-button t-caption-strong" onClick={onOneOff}>
            <Icon name="plus" size={16} />
            Add a one-off {noun}
          </button>
          <SectionLabel aside={<span className="t-footer tw-sheet__help">{added} added · {items.length - added} not picked</span>}>
            From your menu
          </SectionLabel>
          {shown.length ? (
            <ul className="add-rows">
              {shown.map(row)}
            </ul>
          ) : (
            <p className="tw-sheet__empty t-caption">
              {query ? `No ${noun} on your Meal Plan match.` : `No ${noun} on your Meal Plan yet. Add a one-off, or add some on Meal Plan.`}
            </p>
          )}
          {historyCount > 0 && (
            <button type="button" className="soft-button t-caption-strong tw-sheet__history" onClick={() => setHistoryOpen(true)}>
              <Icon name="calendar" size={16} />
              Add a meal from your history
            </button>
          )}
        </div>
      </Sheet>
      {historyOpen && (
        <HistoryPickerSheet
          categoryId={category.id}
          isOn={(item) => catalog.picksByItem.has(item.id)}
          onPick={(item) => void toggle(item.id)}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </>
  );
}
