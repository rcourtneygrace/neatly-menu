import { useCatalog } from '../../data/hooks';
import type { Item } from '../../data/types';
import { setNight } from '../../data/week';
import { NIGHTS } from '../../domain/week';
import { Sheet } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import { nightLabels } from './nights';
import './night-picker.css';

/**
 * "Which night?" (SPEC 5.8, not drawn in Figma): 7 night chips.
 * A taken night shows its dinner or note and is replaced on selection (with undo).
 */
export function NightPickerSheet({ item, onClose, onPicked }: { item: Item; onClose: () => void; onPicked?: () => void }) {
  const catalog = useCatalog();
  const undo = useUndo();
  if (!catalog) return null;
  const week = catalog.week;

  const onNight = (night: number) => {
    const pick = [...catalog.picksByItem.values()].find((p) => p.night === night);
    if (pick) return catalog.itemsById.get(pick.itemId)?.name;
    return catalog.notes.find((n) => n.night === night)?.text;
  };

  async function pick(night: number) {
    const { long } = nightLabels(week, night);
    await undo.run(`${item.name} on ${long}`, () => setNight(week, night, item.id));
    onPicked?.();
    onClose();
  }

  return (
    <Sheet title="Which night?" onClose={onClose}>
      <p className="night-picker__help t-caption">Pick a night for {item.name}. A night that’s taken gets replaced.</p>
      <div className="night-picker">
        {NIGHTS.map((night) => {
          const { short, long, date } = nightLabels(week, night);
          const taken = onNight(night);
          return (
            <button
              key={night}
              type="button"
              className={`night-chip${taken ? ' night-chip--taken' : ''}`}
              aria-label={taken ? `${long}, ${date}, replaces ${taken}` : `${long}, ${date}`}
              onClick={() => pick(night)}
            >
              <span className="night-chip__day t-caption-strong">{short}</span>
              <span className="night-chip__sub t-tag">{taken ?? date}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
