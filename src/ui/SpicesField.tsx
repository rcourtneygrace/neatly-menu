import { useRef, useState } from 'react';
import { useSettings } from '../data/settings';
import { addName, deleteName, isAlphabetical, moveName, renameNames, reorderNames, type NameList } from '../data/spices';
import { matchSpice, mergeSpices, renameInList, spiceLine } from '../domain/spices';
import { TextInput } from './controls';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import './spices-field.css';

/** Words for each household list. */
const WORDS: Record<NameList, { one: string; many: string; Many: string; help?: string }> = {
  spices: { one: 'spice', many: 'spices', Many: 'Spices' },
  tags: { one: 'tag', many: 'tags', Many: 'Tags' },
  prep: {
    one: 'prep item',
    many: 'prep items',
    Many: 'Prep ahead',
    help: 'Pick what you make ahead for this item, like Shredded chicken for tacos or Salad bags for a salad lunch.',
  },
};

/** Names on a dish (spices or tags): the picked ones as a list with commas, and a sheet to tap them. */
function NamesField({ list, value, onChange }: { list: NameList; value: string[]; onChange: (names: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const w = WORDS[list];
  return (
    <div className="spices-field">
      {value.length > 0 && <p className="t-body spices-field__line">{spiceLine(value)}</p>}
      <button type="button" className="soft-button t-caption-strong" onClick={() => setOpen(true)}>
        <Icon name={value.length ? 'pencil' : 'plus'} size={16} />
        {value.length ? `Change ${w.many}` : `Add ${w.many}`}
      </button>
      {open && <NamesSheet list={list} value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

export const SpicesField = (p: { value: string[]; onChange: (spices: string[]) => void }) => <NamesField list="spices" {...p} />;
export const TagsField = (p: { value: string[]; onChange: (tags: string[]) => void }) => <NamesField list="tags" {...p} />;

/**
 * The sheet: tap names onto the dish, add more, and Edit to rename or delete.
 * Without value/onChange it only manages the list (opens in Edit, with the add box).
 */
export function NamesSheet({
  list,
  value = [],
  onChange,
  onClose,
}: {
  list: NameList;
  value?: string[];
  onChange?: (names: string[]) => void;
  onClose: () => void;
}) {
  const w = WORDS[list];
  const manageOnly = !onChange;
  const change = onChange ?? (() => {});
  const settings = useSettings();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(manageOnly);
  // Names being changed, by their current name; saved together when editing ends.
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  // Deleting asks once (no undo: an open form would save over it).
  const [confirming, setConfirming] = useState<string | null>(null);
  // Dragging a tag by its handle (like Reorder): the order shown while dragging, saved on drop.
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<{ name: string; offset: number } | null>(null);
  const drag = useRef<{ name: string; startY: number; startIndex: number; rowHeight: number } | null>(null);
  if (!settings) return null;
  const alphabetical = isAlphabetical(list);
  const all = mergeSpices(settings[list], value, alphabetical);
  const rows = dragOrder ?? all;

  function onDragStart(e: React.PointerEvent<HTMLButtonElement>, spice: string) {
    const row = e.currentTarget.closest('li');
    if (!row) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { name: spice, startY: e.clientY, startIndex: all.indexOf(spice), rowHeight: row.offsetHeight + 8 };
    setDragOrder(all);
    setDragging({ name: spice, offset: 0 });
  }

  function onDragMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !dragOrder) return;
    const dy = e.clientY - d.startY;
    const current = dragOrder.indexOf(d.name);
    const wanted = Math.max(0, Math.min(dragOrder.length - 1, d.startIndex + Math.round(dy / d.rowHeight)));
    if (wanted !== current) {
      const next = [...dragOrder];
      next.splice(current, 1);
      next.splice(wanted, 0, d.name);
      setDragOrder(next);
    }
    setDragging({ name: d.name, offset: dy - (wanted - d.startIndex) * d.rowHeight });
  }

  async function onDragEnd() {
    if (!drag.current) return;
    drag.current = null;
    setDragging(null);
    if (dragOrder) await reorderNames(list, dragOrder);
    setDragOrder(null);
  }

  function toggle(spice: string) {
    change(value.includes(spice) ? value.filter((s) => s !== spice) : [...value, spice]);
  }

  async function add() {
    const spice = matchSpice(all, name);
    if (!spice) return;
    setName('');
    if (!manageOnly && !value.includes(spice)) change([...value, spice]);
    await addName(list, spice);
  }

  function saveNames() {
    const renames = new Map([...drafts].filter(([from, to]) => to.trim() && to.trim() !== from));
    setDrafts(new Map());
    if (!renames.size) return;
    change(renameInList(value, renames));
    void renameNames(list, renames);
  }

  async function remove(spice: string) {
    setDrafts((d) => new Map([...d].filter(([from]) => from !== spice)));
    change(value.filter((s) => s !== spice));
    setConfirming(null);
    await deleteName(list, spice);
  }

  function close() {
    // Names still being changed, or typed but not added yet, still count.
    if (editing) saveNames();
    void add();
    onClose();
  }

  function stopEditing() {
    saveNames();
    if (manageOnly) return close();
    setConfirming(null);
    setEditing(false);
  }

  const addBox = (
    <div className="spices-sheet__add">
      <TextInput
        value={name}
        onChange={setName}
        placeholder={`Add another ${w.one}`}
        maxLength={40}
        onEnter={add}
        label={`Add another ${w.one}`}
      />
      <button type="button" className="soft-button t-caption-strong" onClick={add} disabled={!name.trim()}>
        Add
      </button>
    </div>
  );

  const footer = editing ? (
    <button type="button" className="primary-button t-nav-action-strong" onClick={stopEditing}>
      {manageOnly ? 'Done' : 'Done editing'}
    </button>
  ) : (
    <div className="spices-sheet__actions">
      {all.length > 0 && (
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
      )}
      <button type="button" className="primary-button t-nav-action-strong" onClick={close}>
        Done
      </button>
    </div>
  );

  return (
    <Sheet title={editing ? `Edit ${w.many}` : w.Many} leading={null} onClose={close} footer={footer}>
      <div className="spices-sheet">
        {editing ? (
          <>
            {addBox}
            <p className="t-caption spices-sheet__help">
              {all.length
                ? `Changes show on every meal that uses the ${w.one}.${alphabetical ? '' : ' Drag ≡ to set the order of your Recipe Box sections.'}`
                : `No ${w.many} yet. Type one above and tap Add.`}
            </p>
            <ul className="spice-rows">
              {rows.map((spice, index) => (
                <li
                  key={spice}
                  className={`spice-row${alphabetical ? '' : ' spice-row--ordered'}${dragging?.name === spice ? ' spice-row--dragging' : ''}`}
                  style={dragging?.name === spice ? { transform: `translateY(${dragging.offset}px)` } : undefined}
                >
                  {!alphabetical && (
                    <button
                      type="button"
                      className="spice-row__handle"
                      aria-hidden
                      tabIndex={-1}
                      onPointerDown={(e) => onDragStart(e, spice)}
                      onPointerMove={onDragMove}
                      onPointerUp={onDragEnd}
                      onPointerCancel={onDragEnd}
                    >
                      <Icon name="drag" size={20} />
                    </button>
                  )}
                  <TextInput
                    value={drafts.get(spice) ?? spice}
                    onChange={(v) => setDrafts((d) => new Map(d).set(spice, v))}
                    maxLength={40}
                    label={`Name of ${spice}`}
                  />
                  {!alphabetical && (
                    <>
                      <button
                        type="button"
                        className="visually-hidden"
                        disabled={index === 0}
                        onClick={() => void moveName(list, spice, -1)}
                      >
                        Move {spice} up
                      </button>
                      <button
                        type="button"
                        className="visually-hidden"
                        disabled={index === rows.length - 1}
                        onClick={() => void moveName(list, spice, 1)}
                      >
                        Move {spice} down
                      </button>
                    </>
                  )}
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
            {addBox}
            {w.help && <p className="t-caption spices-sheet__help">{w.help}</p>}
            {all.length === 0 && <p className="t-caption spices-sheet__help">No {w.many} yet. Type one above and tap Add.</p>}
            <div className="spices-sheet__chips" role="group" aria-label={w.Many}>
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
