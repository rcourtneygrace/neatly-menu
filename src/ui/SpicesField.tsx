import { useState } from 'react';
import { useSettings } from '../data/settings';
import { addSpice, deleteSpice, renameSpices } from '../data/spices';
import { matchSpice, mergeSpices, renameInList, spiceLine } from '../domain/spices';
import { TextInput } from './controls';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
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
  const [editing, setEditing] = useState(false);
  // Names being changed, by their current name; saved together when editing ends.
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  // Deleting asks once (no undo: an open form would save over it).
  const [confirming, setConfirming] = useState<string | null>(null);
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

  function saveNames() {
    const renames = new Map([...drafts].filter(([from, to]) => to.trim() && to.trim() !== from));
    setDrafts(new Map());
    if (!renames.size) return;
    onChange(renameInList(value, renames));
    void renameSpices(renames);
  }

  async function remove(spice: string) {
    setDrafts((d) => new Map([...d].filter(([from]) => from !== spice)));
    onChange(value.filter((s) => s !== spice));
    setConfirming(null);
    await deleteSpice(spice);
  }

  function close() {
    // Names still being changed, or typed but not added yet, still count.
    if (editing) saveNames();
    else void add();
    onClose();
  }

  function stopEditing() {
    saveNames();
    setConfirming(null);
    setEditing(false);
  }

  const footer = editing ? (
    <button type="button" className="primary-button t-nav-action-strong" onClick={stopEditing}>
      Done editing
    </button>
  ) : (
    <div className="spices-sheet__actions">
      <button
        type="button"
        className="soft-button t-nav-action"
        onClick={() => {
          void add();
          setEditing(true);
        }}
      >
        <Icon name="pencil" size={16} />
        Edit
      </button>
      <button type="button" className="primary-button t-nav-action-strong" onClick={close}>
        Done
      </button>
    </div>
  );

  return (
    <Sheet title={editing ? 'Edit spices' : 'Spices'} leading={null} onClose={close} footer={footer}>
      <div className="spices-sheet">
        {editing ? (
          <>
            <p className="t-caption spices-sheet__help">Changes show on every meal that uses the spice.</p>
            <ul className="spice-rows">
              {all.map((spice) => (
                <li key={spice} className="spice-row">
                  <TextInput
                    value={drafts.get(spice) ?? spice}
                    onChange={(v) => setDrafts((d) => new Map(d).set(spice, v))}
                    maxLength={40}
                    label={`Name of ${spice}`}
                  />
                  <button type="button" className="spice-row__delete" aria-label={`Delete ${spice}`} onClick={() => setConfirming(spice)}>
                    <Icon name="trash" size={20} />
                  </button>
                  {confirming === spice && (
                    <div className="spice-row__confirm" role="alert">
                      <span className="t-caption">Delete {spice} from your list and every meal?</span>
                      <button type="button" className="text-button t-caption-strong" onClick={() => setConfirming(null)}>
                        Keep
                      </button>
                      <button type="button" className="text-button spice-row__yes t-caption-strong" onClick={() => remove(spice)}>
                        Delete
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
    </Sheet>
  );
}
