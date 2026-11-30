import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import type { Item } from '../../data/types';
import { Icon } from '../../ui';
import { SearchField } from '../../ui/controls';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { sheetHistory } from './sheetHistory';
import '../meal-plan/category-screen.css';
import './this-week-sheets.css';

/**
 * "Add a meal from your history": opens over an add sheet. Lists the category's Meal History with search.
 * `isOn` marks what's already on This Week (or this night); tapping a row calls `onPick`.
 * Picking adds it to This Week only; it doesn't go back on the Meal Plan.
 */
export function HistoryPickerSheet({
  categoryId,
  onPick,
  isOn,
  onClose,
}: {
  categoryId: string;
  onPick: (item: Item) => void;
  isOn: (item: Item) => boolean;
  onClose: () => void;
}) {
  const catalog = useCatalog();
  const [query, setQuery] = useState('');
  if (!catalog) return null;
  const all = sheetHistory(catalog, categoryId, '');
  const shown = sheetHistory(catalog, categoryId, query);

  return (
    <Sheet title="Your history" leading={null} onClose={onClose} trailing={<SheetAction onClick={onClose}>Done</SheetAction>}>
      <div className="tw-sheet">
        <p className="t-caption tw-sheet__help">Meals you’ve had before that aren’t on your Meal Plan. Adding one won’t put it back on your Meal Plan.</p>
        {all.length > 0 && <SearchField value={query} onChange={setQuery} placeholder="Search your history" />}
        {shown.length > 0 ? (
          <ul className="add-rows">
            {shown.map((item) => {
              const on = isOn(item);
              return (
                <li key={item.id} className="add-row">
                  <button
                    type="button"
                    className={`add-row__toggle${on ? ' add-row__toggle--added' : ''}`}
                    aria-label={on ? `${item.name}, added` : `Add ${item.name}`}
                    onClick={() => onPick(item)}
                  >
                    <span className="add-row__circle">
                      <Icon name={on ? 'check' : 'plus'} size={14} />
                    </span>
                  </button>
                  <button type="button" className="add-row__name t-body-item" onClick={() => onPick(item)} tabIndex={-1} aria-hidden>
                    {item.name}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="tw-sheet__empty t-caption">
            {query ? 'Nothing in your history matches.' : 'Nothing here yet. One-offs and meals you remove from your Meal Plan show up here.'}
          </p>
        )}
      </div>
    </Sheet>
  );
}
