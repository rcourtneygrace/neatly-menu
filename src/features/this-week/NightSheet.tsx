import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { setNight } from '../../data/week';
import { matchesSearch } from '../../domain/search';
import { Icon } from '../../ui';
import { SearchField, SectionLabel } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import { nightLabels } from '../meal-plan/nights';
import './this-week-sheets.css';

/** Night sheet (SPEC 5.2): one-off / note buttons, search, and the Dinner menu. Tap a dinner to set it. */
export function NightSheet({
  night,
  onClose,
  onOneOff,
  onNote,
}: {
  night: number;
  onClose: () => void;
  onOneOff: () => void;
  onNote: () => void;
}) {
  const catalog = useCatalog();
  const undo = useUndo();
  const [query, setQuery] = useState('');
  if (!catalog) return null;
  const { week } = catalog;
  const labels = nightLabels(week, night);
  const dinner = catalog.categories.find((c) => c.isDinner);
  const menu = (dinner ? (catalog.itemsByCategory.get(dinner.id) ?? []) : []).filter((i) => matchesSearch(i.name, query));

  async function choose(itemId: string, name: string) {
    await undo.run(`${name} on ${labels.long}`, () => setNight(week, night, itemId));
    onClose();
  }

  return (
    <Sheet title={`${labels.long}, ${labels.date}`} onClose={onClose}>
      <div className="tw-sheet">
        <div className="tw-sheet__buttons">
          <button type="button" className="soft-button t-caption-strong" onClick={onOneOff}>
            <Icon name="plus" size={16} />
            Add a one-off
          </button>
          <button type="button" className="soft-button t-caption-strong" onClick={onNote}>
            <Icon name="pencil" size={16} />
            Write a note
          </button>
        </div>
        <SearchField value={query} onChange={setQuery} placeholder={`Search your ${dinner?.name.toLowerCase() ?? 'dinners'}`} />
        <SectionLabel>From your menu</SectionLabel>
        {menu.length ? (
          <ul className="pick-list">
            {menu.map((item) => {
              const pick = catalog.picksByItem.get(item.id);
              const other = pick?.night !== undefined && pick.night !== night ? nightLabels(week, pick.night).short : undefined;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`pick-list__row t-body-item${other ? ' pick-list__row--muted' : ''}`}
                    aria-label={other ? `${item.name}, on ${nightLabels(week, pick!.night!).long}. Move to ${labels.long}` : item.name}
                    onClick={() => (pick?.night === night ? onClose() : void choose(item.id, item.name))}
                  >
                    <span className="pick-list__name">{item.name}</span>
                    {other && <span className="pick-list__meta t-footer">on {other}</span>}
                    {pick?.night === night && <Icon name="check" size={18} />}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="tw-sheet__empty t-caption">
            {query ? 'No dinners match.' : 'No dinners on your Meal Plan yet. Add a one-off, or add dinners on Meal Plan.'}
          </p>
        )}
      </div>
    </Sheet>
  );
}
