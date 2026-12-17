import { useRef, useState } from 'react';
import { savePrepPlan } from '../../data/prepPlan';
import { newId } from '../../data/db';
import { addNameError, cleanPrepName, sortPlan, type PrepPlanItem } from '../../domain/prepPlan';
import { Icon } from '../../ui';
import { Sheet, SheetAction } from '../../ui/Sheet';

/**
 * Prep plan (SPEC 5.7.1): a read-only list with Close · Prep plan · Edit. Edit adds, renames inline and
 * removes; Done saves everything at once, Cancel throws it all away.
 */
export function PrepPlanSheet({ plan, startEditing, onClose }: { plan: PrepPlanItem[]; startEditing?: boolean; onClose: () => void }) {
  const [editing, setEditing] = useState(!!startEditing);
  const [draft, setDraft] = useState<PrepPlanItem[]>(plan);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function startEdit() {
    setDraft(plan);
    setName('');
    setError(null);
    setRowError(null);
    setEditing(true);
  }

  function cancel() {
    if (startEditing) return onClose();
    setEditing(false);
  }

  function add() {
    const problem = addNameError(draft, name);
    if (problem) {
      setError(name.trim() ? problem : null);
      return;
    }
    setDraft((d) => sortPlan([...d, { id: newId(), name: cleanPrepName(name) }]));
    setName('');
    setError(null);
    input.current?.focus();
  }

  async function done() {
    // A name cleared out goes back to what it was; a rename can't copy another item's name.
    const cleaned = draft.map((p) => ({ ...p, name: cleanPrepName(p.name) || plan.find((o) => o.id === p.id)?.name || p.name }));
    const clash = cleaned.find((p) => addNameError(cleaned, p.name, p.id));
    if (clash) {
      setRowError({ id: clash.id, text: 'That’s already in your Prep plan' });
      return;
    }
    await savePrepPlan(cleaned);
    if (startEditing) return onClose();
    setEditing(false);
  }

  if (!editing) {
    return (
      <Sheet
        title="Prep plan"
        onClose={onClose}
        leading={
          <button type="button" className="sheet__nav-button t-nav-action" onClick={onClose}>
            Close
          </button>
        }
        trailing={<SheetAction onClick={startEdit}>Edit</SheetAction>}
      >
        <div className="prep-sheet">
          <p className="t-caption prep-sheet__help">Everything you might prep. Tap Edit to add, rename or remove items.</p>
          {plan.length ? (
            <ul className="prep-list" aria-label="Prep plan">
              {plan.map((p) => (
                <li key={p.id} className="prep-list__row t-body-item">
                  {p.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="t-caption prep-sheet__help">Your Prep plan is empty. Tap Edit to add things you might prep.</p>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Edit Prep plan"
      onClose={onClose}
      leading={
        <button type="button" className="sheet__nav-button t-nav-action" onClick={cancel}>
          Cancel
        </button>
      }
      trailing={<SheetAction onClick={done}>Done</SheetAction>}
    >
      <div className="prep-sheet">
        <p className="t-caption prep-sheet__help">Everything you might prep. Add new items, tap one to rename it, or remove it.</p>
        <div className="prep-add">
          <input
            ref={input}
            className="prep-add__input t-input"
            value={name}
            placeholder="Add something new"
            aria-label="Add something new"
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className="soft-button prep-add__button t-caption-strong" onClick={add} disabled={!name.trim()}>
            Add
          </button>
        </div>
        {error && (
          <p className="t-footer prep-sheet__error" role="alert">
            {error}
          </p>
        )}
        {draft.length > 0 && (
          <ul className="prep-list" aria-label="Prep plan">
            {draft.map((p) => (
              <li key={p.id} className="prep-list__row prep-list__row--edit">
                <input
                  className="prep-list__input t-body-item"
                  value={p.name}
                  aria-label={`Rename ${plan.find((o) => o.id === p.id)?.name ?? p.name}`}
                  maxLength={40}
                  autoComplete="off"
                  enterKeyHint="done"
                  onChange={(e) => {
                    const value = e.target.value;
                    setRowError(null);
                    setDraft((d) => d.map((x) => (x.id === p.id ? { ...x, name: value } : x)));
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
                <button
                  type="button"
                  className="prep-list__remove"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => setDraft((d) => d.filter((x) => x.id !== p.id))}
                >
                  <Icon name="x" size={12} />
                </button>
                {rowError?.id === p.id && (
                  <p className="t-footer prep-sheet__error prep-list__error" role="alert">
                    {rowError.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
