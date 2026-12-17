import { useMemo, useState } from 'react';
import { importDishes } from '../../data/batchImport';
import { useSettings } from '../../data/settings';
import type { Category } from '../../data/types';
import { importPrompt, importSummary, MAX_IMPORT, parseImport, reviewImport } from '../../domain/batchImport';
import { Icon } from '../../ui';
import { Sheet } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import '../../ui/ingredients-import.css';
import './batch-import.css';

/**
 * Batch import (SPEC 5.8.2): copy a prompt to an AI, paste back its list, check it, import into this one category.
 * Names already in the category start left out; new tags and spices are shown and added.
 */
export function BatchImportSheet({
  category,
  existingNames,
  isOneOff,
  onClose,
}: {
  category: Category;
  existingNames: string[];
  /** Dinner's Recipe Box tab: dishes go to the Recipe Box instead of the Meal Plan. */
  isOneOff: boolean;
  onClose: () => void;
}) {
  const settings = useSettings();
  const undo = useUndo();
  const [step, setStep] = useState<{ key: 'paste' | 'check'; motion?: 'push' | 'pop' }>({ key: 'paste' });
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  // Rows tapped off in the check step, by index.
  const [off, setOff] = useState<Set<number> | null>(null);

  const parsed = useMemo(() => parseImport(text), [text]);
  const rows = useMemo(
    () => (settings ? reviewImport(parsed.dishes, existingNames, settings.tags, settings.spices) : []),
    [parsed, existingNames, settings],
  );
  if (!settings) return null;

  const place = isOneOff ? `${category.name} Recipe Box` : category.name;
  const prompt = importPrompt(category.name, settings.tags, settings.spices);
  const skipped = off ?? new Set(rows.flatMap((r, i) => (r.duplicate ? [i] : [])));
  const chosen = rows.filter((_, i) => !skipped.has(i));
  const n = chosen.length;
  const canPaste = !!navigator.clipboard?.readText;

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) setText(clip);
    } catch {
      // The browser said no; typing or long-press paste still works.
    }
  }

  function toggle(i: number) {
    const next = new Set(skipped);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setOff(next);
  }

  async function save() {
    const dishes = chosen.map((r) => r.dish);
    await undo.run(`Imported ${dishes.length} dish${dishes.length === 1 ? '' : 'es'} to ${place}`, () =>
      importDishes(category.id, dishes, { isOneOff }),
    );
    onClose();
  }

  if (step.key === 'check') {
    return (
      <Sheet
        title="Check your list"
        tall
        onClose={onClose}
        screen={{ key: 'check', motion: step.motion }}
        leading={
          <button type="button" className="sheet__nav-button sheet__nav-back t-nav-action" onClick={() => setStep({ key: 'paste', motion: 'pop' })}>
            <Icon name="chevron-left" size={18} />
            Paste
          </button>
        }
        footer={
          <button type="button" className="primary-button t-nav-action-strong" disabled={!n} onClick={save}>
            {n ? `Import ${n} dish${n === 1 ? '' : 'es'}` : 'Nothing to import'}
          </button>
        }
      >
        <div className="import batch">
          <p className="t-caption import__help">
            Going into {place}. Tap a dish to leave it out.
            {parsed.tooMany && ` Only the first ${MAX_IMPORT} are here; import the rest in another go.`}
          </p>
          <ul className="import__list" aria-label="Dishes">
            {rows.map((r, i) => {
              const on = !skipped.has(i);
              const notes = [
                r.duplicate && `Already in ${category.name}`,
                r.newTags.length > 0 && `New tag${r.newTags.length === 1 ? '' : 's'}: ${r.newTags.join(', ')}`,
                r.newSpices.length > 0 && `New spice${r.newSpices.length === 1 ? '' : 's'}: ${r.newSpices.join(', ')}`,
              ].filter(Boolean);
              return (
                <li key={i}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={`import__line batch__row${on ? '' : ' import__line--off'}`}
                    onClick={() => toggle(i)}
                  >
                    <span className="import__check" aria-hidden>
                      {on && <Icon name="check" size={14} />}
                    </span>
                    <span className="batch__text">
                      <span className="import__name t-body-item">{r.dish.name}</span>
                      <span className="t-footer batch__summary">{importSummary(r.dish)}</span>
                      {notes.length > 0 && <span className="t-footer batch__flag">{notes.join(' · ')}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </Sheet>
    );
  }

  const count = parsed.dishes.length;
  return (
    <Sheet
      title={`Import to ${category.name}`}
      tall
      onClose={onClose}
      screen={{ key: 'paste', motion: step.motion }}
      footer={
        <button type="button" className="primary-button t-nav-action-strong" disabled={!count} onClick={() => setStep({ key: 'check', motion: 'push' })}>
          {count ? `Check ${count} dish${count === 1 ? '' : 'es'}` : 'Check the list'}
        </button>
      }
    >
      <div className="import batch">
        <p className="t-caption import__help">
          Add a lot of dishes to {place} at once. Have Claude or any AI chat help you build the list, then paste it here.
        </p>

        <section className="batch__step">
          <h3 className="t-heading-detail">1. Get your list from an AI</h3>
          <p className="t-caption import__help">
            Copy this prompt into a new AI chat. It’ll ask you a few questions, then write your {category.name} list in the
            right format.
          </p>
          <button type="button" className="soft-button t-caption-strong batch__button" onClick={copy}>
            <Icon name={copied === 'yes' ? 'check' : 'clipboard'} size={17} />
            {copied === 'yes' ? 'Copied' : 'Copy prompt'}
          </button>
          {copied === 'failed' && (
            <>
              <p className="t-footer import__help">Couldn’t copy. Select the prompt below and copy it yourself.</p>
              <textarea className="import__text batch__prompt t-caption" readOnly value={prompt} aria-label="Prompt" onFocus={(e) => e.currentTarget.select()} />
            </>
          )}
        </section>

        <section className="batch__step">
          <h3 className="t-heading-detail">2. Paste what it gives you</h3>
          <textarea
            className="import__text t-input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOff(null);
            }}
            placeholder={'# Chicken Tacos\nTags: Quick\nIngredients:\n- Chicken thighs\n- Tortillas'}
            aria-label="Your list"
            spellCheck={false}
          />
          {canPaste && (
            <button
              type="button"
              className="soft-button t-caption-strong batch__button"
              onClick={async () => {
                await paste();
                setOff(null);
              }}
            >
              <Icon name="clipboard" size={17} />
              Paste
            </button>
          )}
          {text.trim() && !count && (
            <p className="t-footer batch__flag" role="alert">
              Couldn’t find any dishes. Each one needs to start on its own line with “# ” and its name.
            </p>
          )}
          {count > 0 && (
            <p className="t-footer import__help" aria-live="polite">
              Found {count} dish{count === 1 ? '' : 'es'}.
            </p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
