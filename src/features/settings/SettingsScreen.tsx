import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { appBuild, appBuiltAt, checkForUpdate, type UpdateResult } from '../../appUpdate';
import { db } from '../../data/db';
import { useCategories } from '../../data/hooks';
import { setPrepResetDay } from '../../data/prepPlan';
import { changeResetSchedule } from '../../data/reset';
import { clearAllData, loadSampleData } from '../../data/sampleData';
import { updateSettings, useSettings } from '../../data/settings';
import type { Appearance } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { formatTime, REMINDER_TEXT, weekRange } from '../../domain/reset';
import { Icon, ScreenHeader } from '../../ui';
import { Switch } from '../../ui/Switch';
import { useUndo } from '../../ui/undoContext';
import { weekdayName } from '../meal-plan/nights';
import { HouseholdSection } from './HouseholdSection';
import './settings.css';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

function Section({ label, footer, children }: { label: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="settings-section">
      <h2 className="settings-section__label t-label-section">{label}</h2>
      <div className="settings-group">{children}</div>
      {footer && <p className="settings-section__footer t-footer">{footer}</p>}
    </section>
  );
}

/** A row that shows its value and opens the phone's own picker (a native select or time input laid over it). */
function PickerRow({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <label className="settings-row settings-row--picker">
      <span className="t-body-item">{label}</span>
      <span className="settings-row__value">
        <span className="t-body">{value}</span>
        <Icon name="chevron-right" size={18} />
      </span>
      {children}
    </label>
  );
}

/** Settings tab (SPEC 5.10). */
export function SettingsScreen() {
  const colorOf = useCategoryColor();
  const categories = useCategories();
  const settings = useSettings();
  const undo = useUndo();
  if (!settings) return <main className="screen" />;
  // Moving the week can push planned nights outside it, so the change can be undone.
  const reschedule = (weekday: number, time: string) =>
    undo.run(`Resets ${weekdayName(weekday)} at ${formatTime(time)}`, () => changeResetSchedule(weekday, time));
  const dinnerName = categories?.find((c) => c.isDinner)?.name ?? 'Dinner';

  return (
    <main className="screen settings">
      <ScreenHeader title="Settings" />
      <div className="settings__body">
        <HouseholdSection />

        <section className="settings-section">
          <h2 className="settings-section__label t-label-section">Appearance</h2>
          <div className="segmented" role="radiogroup" aria-label="Appearance">
            {(['light', 'dark', 'system'] as Appearance[]).map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={settings.appearance === a}
                className="segmented__option t-body-item"
                onClick={() => updateSettings({ appearance: a })}
              >
                {a === 'light' ? 'Light' : a === 'dark' ? 'Dark' : 'System'}
              </button>
            ))}
          </div>
        </section>

        <Section
          label={dinnerName}
          footer={`${dinnerName} always has 7 spots at the top of This Week, for dishes, one-offs or notes. On: each spot is a night, ${weekRange(settings.resetWeekday)}. Off: just 7 dinners for the week, no days.`}
        >
          <div className="settings-row settings-row--tall">
            <span className="settings-row__text">
              <span className="t-body-item">Weekly dinner planner</span>
              <span className="t-footer settings-row__help">Plan dinner night by night, {weekRange(settings.resetWeekday)}.</span>
            </span>
            <Switch
              checked={settings.weeklyDinnerPlanner}
              label="Weekly dinner planner"
              onChange={(on) => updateSettings({ weeklyDinnerPlanner: on })}
            />
          </div>
        </Section>

        <Section
          label="Prep"
          footer={
            settings.prepEnabled
              ? 'On: adds a Prep List tab that clears on your prep reset day. Off: the tab is hidden, and nothing you’ve added is lost.'
              : 'Turn on to add a Prep List tab for batch prep on your own schedule.'
          }
        >
          <div className="settings-row settings-row--tall">
            <span className="settings-row__text">
              <span className="t-body-item">Prep List</span>
              <span className="t-footer settings-row__help">Plan batch prep on its own schedule, separate from your weekly meals.</span>
            </span>
            <Switch checked={settings.prepEnabled} label="Prep List" onChange={(on) => updateSettings({ prepEnabled: on })} />
          </div>
          {settings.prepEnabled && (
            <PickerRow label="Prep reset day" value={weekdayName(settings.prepResetWeekday)}>
              <select
                className="settings-row__native"
                aria-label="Prep reset day"
                value={settings.prepResetWeekday}
                onChange={(e) => setPrepResetDay(Number(e.target.value))}
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {weekdayName(d)}
                  </option>
                ))}
              </select>
            </PickerRow>
          )}
        </Section>

        <Section
          label="Recipes"
          footer="Off: “1½ cups orzo, uncooked” comes in as just “Orzo”. On: the whole line, amounts and all. For Get from recipe and Paste a list."
        >
          <div className="settings-row settings-row--tall">
            <span className="settings-row__text">
              <span className="t-body-item">Add recipe amounts</span>
              <span className="t-footer settings-row__help">Keep amounts and prep notes on ingredients.</span>
            </span>
            <Switch
              checked={settings.recipeAmounts}
              label="Add recipe amounts"
              onChange={(on) => updateSettings({ recipeAmounts: on })}
            />
          </div>
        </Section>

        <Section label="Weekly Reset" footer="This Week clears automatically and everything goes back to your Meal Plan.">
          <PickerRow label="Reset day" value={weekdayName(settings.resetWeekday)}>
            <select
              className="settings-row__native"
              aria-label="Reset day"
              value={settings.resetWeekday}
              onChange={(e) => reschedule(Number(e.target.value), settings.resetTime)}
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {weekdayName(d)}
                </option>
              ))}
            </select>
          </PickerRow>
          <PickerRow label="Reset time" value={formatTime(settings.resetTime)}>
            <input
              className="settings-row__native"
              type="time"
              aria-label="Reset time"
              value={settings.resetTime}
              onChange={(e) => e.target.value && reschedule(settings.resetWeekday, e.target.value)}
            />
          </PickerRow>
        </Section>

        <Section label="Reminder" footer={`Shows when you open Menu by Tidy Folk: “${REMINDER_TEXT}”`}>
          <div className="settings-row">
            <span className="t-body-item">Menu reminder</span>
            <Switch
              checked={settings.reminderEnabled}
              label="Menu reminder"
              // Turning it on counts from now, so it doesn't pop up right away for a reminder time already passed.
              onChange={(on) => updateSettings(on ? { reminderEnabled: true, lastReminderShownAt: Date.now() } : { reminderEnabled: false })}
            />
          </div>
          {settings.reminderEnabled && (
            <>
              <PickerRow label="Day" value={weekdayName(settings.reminderWeekday)}>
                <select
                  className="settings-row__native"
                  aria-label="Reminder day"
                  value={settings.reminderWeekday}
                  onChange={(e) => updateSettings({ reminderWeekday: Number(e.target.value) })}
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {weekdayName(d)}
                    </option>
                  ))}
                </select>
              </PickerRow>
              <PickerRow label="Time" value={formatTime(settings.reminderTime)}>
                <input
                  className="settings-row__native"
                  type="time"
                  aria-label="Reminder time"
                  value={settings.reminderTime}
                  onChange={(e) => e.target.value && updateSettings({ reminderTime: e.target.value })}
                />
              </PickerRow>
            </>
          )}
        </Section>

        <Section label="Categories">
          <Link to="/settings/categories" className="settings-row">
            <span className="settings-row__label t-body-item">Manage categories</span>
            <span className="settings-row__value">
              <span className="stripes" aria-hidden>
                {categories?.map((c) => <span key={c.id} className={`stripes__bar ${categoryClass(colorOf(c))}`} />)}
              </span>
              <span className="t-body">{categories?.length ?? ''}</span>
              <Icon name="chevron-right" size={18} />
            </span>
          </Link>
        </Section>

        <VersionSection />

        <DeveloperSection />
      </div>
    </main>
  );
}

const builtAt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Which version this phone runs, and a manual update check (Home Screen apps can hold on to an old copy). */
function VersionSection() {
  const [state, setState] = useState<'idle' | 'checking' | UpdateResult>('idle');
  async function check() {
    setState('checking');
    try {
      setState(await checkForUpdate());
    } catch {
      setState('offline');
    }
  }
  const status = {
    idle: undefined,
    checking: 'Checking…',
    reloading: 'Updating…',
    current: 'You have the newest version.',
    offline: 'Couldn’t check. Are you online?',
  }[state];
  return (
    <Section label="App version" footer={status}>
      <div className="settings-row">
        <span className="settings-row__label t-body-item">
          {appBuild} · {builtAt.format(appBuiltAt)}
        </span>
        <button
          type="button"
          className="text-button t-caption-strong"
          onClick={check}
          disabled={state === 'checking' || state === 'reloading'}
        >
          Check for updates
        </button>
      </div>
    </Section>
  );
}

/** Temporary while building (removed in M8): sample data, a fresh start, and the Style Guide. */
function DeveloperSection() {
  const counts = useLiveQuery(async () => ({
    categories: await db.categories.count(),
    items: await db.items.count(),
    picks: await db.picks.count(),
  }));
  const undo = useUndo();
  const [confirming, setConfirming] = useState<'sample' | 'clear' | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      if (confirming === 'sample') await undo.run('Loaded the sample meals', loadSampleData);
      else await undo.run('Cleared everything', clearAllData);
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  return (
    <section className="settings-section">
      <h2 className="settings-section__label t-label-section">Developer</h2>
      <div className="dev__card">
        <p className="t-caption dev__counts">
          {counts ? `${counts.categories} categories · ${counts.items} items · ${counts.picks} on This Week` : ' '}
        </p>
        {confirming ? (
          <div className="dev__row">
            <span className="t-caption">
              {confirming === 'sample'
                ? 'Replace everything with the sample meals?'
                : 'Delete all your meals, categories and this week’s plan? Only Dinner stays. Settings are kept.'}
            </span>
            <button
              type="button"
              className={`dev__button t-caption-strong${confirming === 'clear' ? ' dev__button--danger' : ''}`}
              onClick={run}
              disabled={busy}
            >
              {busy ? 'Working…' : confirming === 'sample' ? 'Replace' : 'Clear everything'}
            </button>
            <button type="button" className="dev__text t-caption-strong" onClick={() => setConfirming(null)}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="dev__row">
            <button type="button" className="dev__button t-caption-strong" onClick={() => setConfirming('sample')}>
              Load sample meals
            </button>
            <button type="button" className="dev__button dev__button--danger t-caption-strong" onClick={() => setConfirming('clear')}>
              Clear everything
            </button>
          </div>
        )}
        <Link to="/style-guide" className="dev__text t-caption-strong">
          Style Guide
        </Link>
      </div>
    </section>
  );
}
