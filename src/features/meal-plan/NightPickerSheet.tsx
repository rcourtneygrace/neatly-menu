import { useCatalog } from '../../data/hooks';
import type { Item } from '../../data/types';
import { setNight } from '../../data/week';
import { NIGHTS } from '../../domain/week';
import { Sheet } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import { useNightLabels } from './nights';
import './night-picker.css';

/**
 * "Which night?" (SPEC 5.8, not drawn in Figma): 7 night chips.
 * A taken night shows its dinner or note and is replaced on selection (with undo).
 */
export function NightPickerSheet({ item, onClose, onPicked }: { item: Item; onClose: () => void; onPicked?: () => void }) {
  const catalog = useCatalog();
  const undo = useUndo();
  const nightLabels = useNightLabels();
  if (!catalog) return null;
  const week = catalog.week;

  const onNight = (night: number) => {
    const pick = [...catalog.picksByItem.values()].find((p) => p.night === night);
    if (pick) return catalog.itemsById.get(pick.itemId)?.name;
    return catalog.notes.find((n) => n.night === night)?.text;
  };

  async function pick(night: number) {
    await undo.run(`${item.name} ${nightLabels(night).on}`, () => setNight(week, night, item.id));
    onPicked?.();
    onClose();
  }

  const weekdays = !!nightLabels(0).date;
  return (
    <Sheet title={weekdays ? 'Which night?' : 'Replace which dinner?'} onClose={onClose}>
      <p className="night-picker__help t-caption">
        {weekdays
          ? `Pick a night for ${item.name}. A night that’s taken gets replaced.`
          : `All 7 dinners are planned. Pick one to swap for ${item.name}.`}
      </p>
      <div className="night-picker">
        {NIGHTS.map((night) => {
          const { short, title, date } = nightLabels(night);
          const taken = onNight(night);
          return (
            <button
              key={night}
              type="button"
              className={`night-chip${taken ? ' night-chip--taken' : ''}`}
              aria-label={taken ? `${title}, replaces ${taken}` : title}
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
