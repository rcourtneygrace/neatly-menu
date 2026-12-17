import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { togglePrep, usePrep } from '../../data/prepPlan';
import { Icon, ScreenHeader } from '../../ui';
import { weekdayName } from '../meal-plan/nights';
import { AddPrepSheet } from './AddPrepSheet';
import { PrepPlanSheet } from './PrepPlanSheet';
import './prep.css';

const tap = () => navigator.vibrate?.(10);

/**
 * Prep List tab (SPEC 5.7.1, Figma "Prep v3"): this week's checklist, picked from the Prep plan.
 * Checked rows move to the bottom. The list clears at 12:00 AM on the prep reset day.
 */
export function PrepScreen() {
  const data = usePrep();
  const [sheet, setSheet] = useState<'add' | 'plan' | 'plan-edit' | null>(null);
  if (!data) return <main className="screen" />;
  // Prep turned off (here or on another phone): back to Settings.
  if (!data.settings.prepEnabled) return <Navigate to="/settings" replace />;
  const { rows, plan, entries } = data;

  return (
    <main className="screen prep">
      <ScreenHeader
        title="Prep List"
        action={
          <button type="button" className="pill prep__plan-pill" onClick={() => setSheet('plan')}>
            <span className="t-caption-strong">Prep plan</span>
          </button>
        }
        subtitle={`Resets ${weekdayName(data.settings.prepResetWeekday)}`}
      />

      <div className="prep__body">
        {rows.length === 0 ? (
          <div className="prep-empty">
            <span className="prep-empty__icon" aria-hidden>
              <Icon name="clipboard" size={22} />
            </span>
            <h2 className="t-title-popup">Nothing to prep this week</h2>
            <p className="t-caption prep-empty__text">Tap Add to pick what you want to prep this week.</p>
            <button type="button" className="prep-empty__add t-nav-action-strong" onClick={() => setSheet('add')}>
              <Icon name="plus" size={16} />
              Add
            </button>
          </div>
        ) : (
          <>
            <ul className="prep-card" aria-label="This week’s prep">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={row.checked}
                    className={`prep-row${row.checked ? ' prep-row--checked' : ''}`}
                    onClick={() => {
                      tap();
                      void togglePrep(row.id);
                    }}
                  >
                    <span className="prep-row__box" aria-hidden>
                      {row.checked && <Icon name="check" size={14} />}
                    </span>
                    <span className="prep-row__name t-nav-title">{row.name}</span>
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="prep-row prep-row--add t-body-item" onClick={() => setSheet('add')}>
                  <Icon name="plus" size={16} />
                  Add more
                </button>
              </li>
            </ul>
            <p className="t-footer prep__help">Check things off as you prep. The list clears on your prep reset day.</p>
          </>
        )}
      </div>

      {sheet === 'add' && (
        <AddPrepSheet plan={plan} picked={entries.map((e) => e.id)} onClose={() => setSheet(null)} onEditPlan={() => setSheet('plan-edit')} />
      )}
      {(sheet === 'plan' || sheet === 'plan-edit') && (
        <PrepPlanSheet plan={plan} startEditing={sheet === 'plan-edit'} onClose={() => setSheet(null)} />
      )}
    </main>
  );
}
