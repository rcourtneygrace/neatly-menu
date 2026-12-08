import { useEffect, useState } from 'react';
import { fetchRecipeIngredients, RecipeBlockedError } from '../data/recipeFetch';
import { useSettings } from '../data/settings';
import { ingredientName } from '../domain/ingredientName';
import { parseIngredientLines } from '../domain/ingredients';
import { recipeDomain, recipeHref } from '../domain/recipe';
import { Icon } from './Icon';
import { Sheet, SheetAction } from './Sheet';
import './ingredients-import.css';

type Props =
  | { mode: 'paste'; onAdd: (lines: string[]) => void; onClose: () => void }
  | { mode: 'recipe'; url: string; onAdd: (lines: string[]) => void; onClose: () => void; onPasteInstead: () => void };

/**
 * Paste ingredients (SPEC 5.9) and Get from recipe (SPEC 6.6): one preview, "WILL ADD · n ingredients".
 */
export function IngredientsImportSheet(props: Props) {
  const settings = useSettings();
  const [text, setText] = useState('');
  // Lines tapped off in the preview ("I don't want the cucumber"), by their text.
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [fetched, setFetched] = useState<{ lines: string[] } | { failed: true; blocked?: boolean } | null>(null);

  // Paste: prefill from the clipboard when it holds text (the browser may ask first).
  useEffect(() => {
    if (props.mode !== 'paste') return;
    navigator.clipboard
      ?.readText?.()
      .then((clip) => {
        if (clip.trim()) setText((t) => t || clip);
      })
      .catch(() => {});
  }, [props.mode]);

  const url = props.mode === 'recipe' ? props.url : '';
  useEffect(() => {
    if (props.mode !== 'recipe') return;
    let alive = true;
    fetchRecipeIngredients(url)
      .then((lines) => alive && setFetched(lines.length ? { lines } : { failed: true }))
      .catch((err) => alive && setFetched({ failed: true, blocked: err instanceof RecipeBlockedError }));
    return () => {
      alive = false;
    };
  }, [props.mode, url]);

  const raw = props.mode === 'paste' ? parseIngredientLines(text) : fetched && 'lines' in fetched ? fetched.lines : [];
  // Settings › Add recipe amounts off: just the names ("Orzo").
  const lines = settings?.recipeAmounts ? raw : raw.map(ingredientName);
  const chosen = lines.filter((l) => !skipped.has(l));
  const n = chosen.length;
  const add = () => n && props.onAdd(chosen);
  const toggle = (line: string) =>
    setSkipped((s) => {
      const next = new Set(s);
      if (!next.delete(line)) next.add(line);
      return next;
    });
  const label = `Add ${n} ingredient${n === 1 ? '' : 's'}`;

  return (
    <Sheet
      title={props.mode === 'paste' ? 'Paste ingredients' : 'Get from recipe'}
      onClose={props.onClose}
      trailing={
        <SheetAction onClick={add} disabled={!n}>
          Add {n || ''}
        </SheetAction>
      }
    >
      <div className="import">
        {props.mode === 'paste' ? (
          <label className="import__field">
            <span className="t-label-section import__label">Pasted text</span>
            <textarea
              className="import__text t-body"
              value={text}
              placeholder="Paste your ingredient list here"
              autoFocus
              rows={6}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        ) : fetched === null ? (
          <p className="import__status t-caption" role="status">
            Reading the recipe from {recipeDomain(url)}…
          </p>
        ) : 'failed' in fetched ? (
          <div className="import__failed" role="alert">
            <p className="t-body">
              {fetched.blocked
                ? `${recipeDomain(url)} doesn’t let apps read its recipes. Open the recipe, copy the ingredients, then paste them here.`
                : 'Couldn’t find an ingredient list on this page. You can paste it instead.'}
            </p>
            {fetched.blocked && (
              <a className="soft-button t-caption-strong" href={recipeHref(url)} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={16} />
                Open recipe
              </a>
            )}
            <button type="button" className="soft-button t-caption-strong" onClick={props.onPasteInstead}>
              <Icon name="clipboard" size={17} />
              Paste a list
            </button>
          </div>
        ) : (
          <p className="import__status t-caption">From {recipeDomain(url)}</p>
        )}

        {lines.length > 0 && (
          <section className="import__preview">
            <h3 className="import__label">
              <span className="t-label-section">Will add</span>{' '}
              <span className="t-footer">
                {n === lines.length ? `${n} ingredient${n === 1 ? '' : 's'}` : `${n} of ${lines.length}`} · tap one to leave it out
              </span>
            </h3>
            <ul className="import__list">
              {lines.map((line, i) => {
                const on = !skipped.has(line);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className={`import__line t-body${on ? '' : ' import__line--off'}`}
                      aria-pressed={on}
                      onClick={() => toggle(line)}
                    >
                      <span className="import__check" aria-hidden>
                        {on && <Icon name="check" size={14} />}
                      </span>
                      <span className="import__name">{line}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {props.mode === 'paste' && (
          <p className="t-footer import__help">
            Bullets, numbers, headings like “Ingredients” and blank lines are removed. Each remaining line becomes one ingredient
            {settings?.recipeAmounts ? ', word for word.' : '; amounts and prep notes are left off (Settings › Add recipe amounts).'}
          </p>
        )}
        {props.mode === 'recipe' && !settings?.recipeAmounts && n > 0 && (
          <p className="t-footer import__help">Amounts and prep notes are left off (Settings › Add recipe amounts).</p>
        )}
        {n > 0 && (
          <button type="button" className="primary-button t-nav-title" onClick={add}>
            {label}
          </button>
        )}
      </div>
    </Sheet>
  );
}
