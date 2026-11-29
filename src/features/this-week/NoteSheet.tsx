import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { clearNight, setNightNote } from '../../data/week';
import { SectionLabel, TextInput } from '../../ui/controls';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import { nightLabels } from '../meal-plan/nights';
import './this-week-sheets.css';

const QUICK_PICKS = ['Eating out', 'Takeout', 'Leftovers', 'Nothing planned'];

/** Note sheet (SPEC 5.3): a short note instead of a dinner. */
export function NoteSheet({ night, onClose }: { night: number; onClose: () => void }) {
  const catalog = useCatalog();
  const undo = useUndo();
  const existing = catalog?.notes.find((n) => n.night === night);
  const [text, setText] = useState<string | null>(null);
  if (!catalog) return null;
  const value = text ?? existing?.text ?? '';
  const labels = nightLabels(catalog.week, night);

  async function save() {
    if (!value.trim()) return;
    const taken = [...catalog!.picksByItem.values()].some((p) => p.night === night);
    const write = () => setNightNote(catalog!.week, night, value);
    if (taken) await undo.run(`Note on ${labels.long}`, write);
    else await write();
    onClose();
  }

  async function remove() {
    await undo.run(`Removed note on ${labels.long}`, () => clearNight(catalog!.week, night));
    onClose();
  }

  return (
    <Sheet
      title={`${labels.long}, ${labels.date}`}
      onClose={onClose}
      trailing={
        <SheetAction onClick={save} disabled={!value.trim()}>
          Save
        </SheetAction>
      }
    >
      <div className="tw-sheet">
        <p className="tw-sheet__help t-caption">Write a note instead of a dinner.</p>
        <TextInput value={value} onChange={setText} placeholder="Birthday dinner out" maxLength={60} autoFocus onEnter={save} />
        <SectionLabel>Quick picks</SectionLabel>
        <div className="quick-picks">
          {QUICK_PICKS.map((q) => (
            <button key={q} type="button" className="quick-pick t-caption-strong" aria-pressed={value === q} onClick={() => setText(q)}>
              {q}
            </button>
          ))}
        </div>
        <p className="tw-sheet__help t-footer">Notes don’t add anything to your Shopping List.</p>
        {existing && (
          <button type="button" className="text-button tw-sheet__remove t-caption-strong" onClick={remove}>
            Remove note
          </button>
        )}
      </div>
    </Sheet>
  );
}
