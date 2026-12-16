import { useState } from 'react';
import { Link } from 'react-router-dom';
import { checkOffPrep, setOnHand, stepPrepAmount, uncheckAllPrep, uncheckPrep, usePrepData } from '../../data/prep';
import { updateSettings } from '../../data/settings';
import { madeSummary, prepRowNote, type PrepRow } from '../../domain/prepList';
import { parseWeekKey } from '../../domain/week';
import { Icon, ScreenHeader } from '../../ui';
import { Pill } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import './prep.css';

const tap = () => navigator.vibrate?.(10);

/** "Prep day · Monday, Dec 21": the first day of this week. */
function prepDay(week: string) {
  return parseWeekKey(week).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

/**
 * Prep List tab (SPEC 5.7.1): one combined list of everything made ahead for this week's plan.
 * Check off → how many did you make? Enough on hand → Already stocked.
 */
export function PrepScreen() {
  const data = usePrepData();
  const [making, setMaking] = useState<PrepRow | null>(null);
  const [fixing, setFixing] = useState<PrepRow | null>(null);
  if (!data) return <main className="screen" />;

  const { settings, week, list } = data;
  const hideDone = !!settings.hideDoneOnPrepList;
  const anyDone = list.todo.some((r) => r.made !== undefined);
  const todo = hideDone ? list.todo.filter((r) => r.made === undefined) : list.todo;
  const empty = list.todo.length === 0 && list.stocked.length === 0;

  return (
    <main className="screen prep">
      <ScreenHeader
        title="Prep List"
        action={
          <Pill pressed={hideDone} onClick={() => updateSettings({ hideDoneOnPrepList: !hideDone })}>
            {hideDone ? 'Show done' : 'Hide done'}
          </Pill>
        }
        subtitle={`Prep day · ${prepDay(week)}`}
        subtitleAction={
          anyDone ? (
            <button type="button" className="text-button t-caption-strong" onClick={() => uncheckAllPrep(week)}>
              Uncheck all
            </button>
          ) : undefined
        }
      />

      <div className="prep__list">
        {empty && (
          <div className="prep__empty">
            <h2 className="t-title-popup">Nothing to prep this week</h2>
            <p className="t-caption">
              Pick <strong>Prep ahead</strong> on a meal (Edit › Prep ahead). It shows up here the weeks that meal is planned.
            </p>
            <Link to="/meal-plan" className="pill pill--filled">
              <span className="t-caption-strong pill__bold">Open Meal Plan</span>
            </Link>
          </div>
        )}

        {list.todo.length > 0 && (
          <section className="prep__section" aria-label="To prep">
            {todo.length > 0 ? (
              <ul className="prep-card">
                {todo.map((row) => (
                  <PrepTodo
                    key={row.name}
                    row={row}
                    onCheck={() => {
                      tap();
                      if (row.made !== undefined) void uncheckPrep(week, row.name);
                      else setMaking(row);
                    }}
                    onStep={(delta) => stepPrepAmount(week, row.name, delta, row.missing)}
                  />
                ))}
              </ul>
            ) : (
              <p className="t-caption prep__all-done">All prepped. Nice work.</p>
            )}
            <p className="t-footer prep__help">Combined from everything planned this week. Use – and + to change how many.</p>
          </section>
        )}

        {list.stocked.length > 0 && (
          <section className="prep__section" aria-labelledby="prep-stocked">
            <h2 id="prep-stocked" className="t-label-section prep__label">
              Already stocked
            </h2>
            <ul className="prep-card">
              {list.stocked.map((row) => (
                <li key={row.name} className="prep-row prep-row--stocked">
                  <span className="prep-row__stocked-mark" aria-hidden>
                    <Icon name="check" size={12} />
                  </span>
                  <span className="prep-row__text">
                    <span className="prep-row__name t-body-item">{row.name}</span>
                    <span className="prep-row__note t-footer">
                      {row.have} left · this week uses {row.count}
                    </span>
                  </span>
                  <button type="button" className="text-button prep-row__edit t-caption-strong" aria-label={`Edit ${row.name}`} onClick={() => setFixing(row)}>
                    Edit
                  </button>
                </li>
              ))}
            </ul>
            <p className="t-footer prep__help">Stocked items are skipped until you’re running low. Tap Edit to fix a count or mark Ran out.</p>
          </section>
        )}
      </div>

      {making && (
        <CountSheet
          title={making.name}
          question="How many did you make?"
          start={making.amount || making.missing || 1}
          info={(n) => ({
            strong: madeSummary(making, n),
            text: madeSummary(making, n).includes('saved') ? 'The extras are skipped on future Prep Lists until you’re running low.' : `For ${making.sources.join(', ')}.`,
          })}
          onClose={() => setMaking(null)}
          actions={(n) => (
            <button
              type="button"
              className="primary-button t-nav-action-strong"
              onClick={() => {
                void checkOffPrep(week, making.name, n);
                setMaking(null);
              }}
            >
              Done prepping
            </button>
          )}
        />
      )}

      {fixing && (
        <CountSheet
          title={fixing.name}
          question="On hand"
          start={fixing.have}
          info={() => ({ strong: `This week uses ${fixing.count}`, text: fixing.sources.join(', ') })}
          onClose={() => setFixing(null)}
          actions={(n) => (
            <div className="count-sheet__pair">
              <button
                type="button"
                className="danger-button t-nav-action-strong"
                onClick={() => {
                  void setOnHand(fixing.name, 0);
                  setFixing(null);
                }}
              >
                Ran out
              </button>
              <button
                type="button"
                className="primary-button t-nav-action-strong"
                onClick={() => {
                  void setOnHand(fixing.name, n);
                  setFixing(null);
                }}
              >
                Save
              </button>
            </div>
          )}
        />
      )}
    </main>
  );
}

function PrepTodo({ row, onCheck, onStep }: { row: PrepRow; onCheck: () => void; onStep: (delta: number) => void }) {
  const done = row.made !== undefined;
  const note = prepRowNote(row);
  return (
    <li className={`prep-row${done ? ' prep-row--done' : ''}`}>
      <button type="button" role="checkbox" aria-checked={done} className="prep-row__check" aria-label={`${row.name}, ${note.text}`} onClick={onCheck}>
        <span className="prep-row__box" aria-hidden>
          {done && <Icon name="check" size={14} />}
        </span>
        <span className="prep-row__text">
          <span className="prep-row__name t-body-item">{row.name}</span>
          <span className={`prep-row__note t-footer${note.short ? ' prep-row__note--short' : ''}`}>{note.text}</span>
        </span>
      </button>
      <Stepper value={row.amount} onStep={onStep} label={row.name} disabled={done} />
    </li>
  );
}

/** – count +, with 44pt targets. */
function Stepper({
  value,
  onStep,
  label,
  disabled,
  big,
}: {
  value: number;
  onStep: (delta: number) => void;
  label: string;
  disabled?: boolean;
  big?: boolean;
}) {
  return (
    <div className={`stepper${big ? ' stepper--big' : ''}`} role="group" aria-label={`How many ${label}`}>
      <button type="button" className="stepper__btn" aria-label={`Fewer ${label}`} disabled={disabled || value <= 0} onClick={() => onStep(-1)}>
        <span className="stepper__circle">
          <Icon name="minus" size={big ? 18 : 14} />
        </span>
      </button>
      <span className={`stepper__count ${big ? 't-title-screen' : 't-body-item'}`} aria-live="polite">
        {value}
      </span>
      <button type="button" className="stepper__btn" aria-label={`More ${label}`} disabled={disabled} onClick={() => onStep(1)}>
        <span className="stepper__circle">
          <Icon name="plus" size={big ? 18 : 14} />
        </span>
      </button>
    </div>
  );
}

/** Check off ("How many did you make?") and Edit ("On hand"): a big count and the buttons. */
function CountSheet({
  title,
  question,
  start,
  info,
  actions,
  onClose,
}: {
  title: string;
  question: string;
  start: number;
  info: (n: number) => { strong: string; text: string };
  actions: (n: number) => React.ReactNode;
  onClose: () => void;
}) {
  const [n, setN] = useState(start);
  const { strong, text } = info(n);
  return (
    <Sheet title={`${title}: ${question}`} onClose={onClose} bare>
      <div className="count-sheet">
        <div className="count-sheet__head">
          <h3 className="t-title-popup">{title}</h3>
          <p className="t-caption count-sheet__question">{question}</p>
        </div>
        <Stepper value={n} onStep={(d) => setN((x) => Math.max(0, x + d))} label={title} big />
        <div className="count-sheet__info">
          <p className="t-caption-strong">{strong}</p>
          {text && <p className="t-caption count-sheet__info-text">{text}</p>}
        </div>
        {actions(n)}
      </div>
    </Sheet>
  );
}
