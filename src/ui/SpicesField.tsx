import { useState } from 'react';
import { useSettings } from '../data/settings';
import { addSpice } from '../data/spices';
import { matchSpice, mergeSpices, spiceLine } from '../domain/spices';
import { TextInput } from './controls';
import { Icon } from './Icon';
import { Sheet, SheetAction } from './Sheet';
import './spices-field.css';

/** Spices on a dish: the picked ones as a list with commas, and a sheet to tap them. */
export function SpicesField({ value, onChange }: { value: string[]; onChange: (spices: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="spices-field">
      {value.length > 0 && <p className="t-body spices-field__line">{spiceLine(value)}</p>}
      <button type="button" className="soft-button t-caption-strong" onClick={() => setOpen(true)}>
        <Icon name={value.length ? 'pencil' : 'plus'} size={16} />
        {value.length ? 'Change spices' : 'Add spices'}
      </button>
      {open && <SpicesSheet value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

function SpicesSheet({
  value,
  onChange,
  onClose,
}: {
  value: string[];
  onChange: (spices: string[]) => void;
  onClose: () => void;
}) {
  const settings = useSettings();
  const [name, setName] = useState('');
  if (!settings) return null;
  const all = mergeSpices(settings.spices, value);

  function toggle(spice: string) {
    onChange(value.includes(spice) ? value.filter((s) => s !== spice) : [...value, spice]);
  }

  async function add() {
    const spice = matchSpice(all, name);
    if (!spice) return;
    setName('');
    if (!value.includes(spice)) onChange([...value, spice]);
    await addSpice(spice);
  }

  function done() {
    // A name typed but not added yet still counts.
    void add();
    onClose();
  }

  return (
    <Sheet title="Spices" leading={null} onClose={onClose} trailing={<SheetAction onClick={done}>Done</SheetAction>}>
      <div className="spices-sheet">
        <div className="spices-sheet__add">
          <TextInput value={name} onChange={setName} placeholder="Add another spice" maxLength={40} onEnter={add} label="Add another spice" />
          <button type="button" className="soft-button t-caption-strong" onClick={add} disabled={!name.trim()}>
            Add
          </button>
        </div>
        <div className="spices-sheet__chips" role="group" aria-label="Spices">
          {all.map((spice) => {
            const on = value.includes(spice);
            return (
              <button
                key={spice}
                type="button"
                className={`spice-chip t-caption-strong${on ? ' spice-chip--on' : ''}`}
                aria-pressed={on}
                onClick={() => toggle(spice)}
              >
                {on && <Icon name="check" size={14} />}
                {spice}
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
