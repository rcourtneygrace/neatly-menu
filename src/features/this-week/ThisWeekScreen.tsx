import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWeekData } from '../../data/hooks';
import type { Category, Item, WeeklyPick } from '../../data/types';
import { clearWeek, clearNight, removePick } from '../../data/week';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { buildThisWeek, type NightSlot } from '../../domain/thisWeek';
import { nightDate } from '../../domain/week';
import { Icon, Wordmark } from '../../ui';
import { SwipeRow } from '../../ui/SwipeRow';
import { useUndo } from '../../ui/undoContext';
import { nightLabels, weekdayName, type NightLabels } from '../meal-plan/nights';
import { AddToCategorySheet } from './AddToCategorySheet';
import { DinnerExtrasSheet } from './DinnerExtrasSheet';
import { NightSheet } from './NightSheet';
import { NoteSheet } from './NoteSheet';
import { OneOffSheet } from './OneOffSheet';
import { QuickLook } from './QuickLook';
import './this-week.css';

type Overlay =
  | { kind: 'night'; night: number }
  | { kind: 'note'; night: number }
  | { kind: 'oneoff'; categoryId?: string; night?: number }
  | { kind: 'add'; categoryId: string }
  | { kind: 'look'; itemId: string; night?: number }
  /** Add sides, snacks… to a dinner; opened from its Quick-look, which comes back after. */
  | { kind: 'extras'; itemId: string; night: number; categoryId?: string }
  | null;

function isToday(week: string, night: number) {
  const d = nightDate(week, night);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

/** This Week tab (SPEC 5.1). View only: no checkboxes here. */
export function ThisWeekScreen() {
  const colorOf = useCategoryColor();
  const data = useWeekData();
  const undo = useUndo();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = useCallback(() => setOverlay(null), []);
  if (!data) return <main className="screen" />;

  const { settings, week } = data;
  const view = buildThisWeek({
    categories: data.categories,
    items: data.items,
    picks: data.picks,
    notes: data.notes,
  });
  const weekdays = settings.weeklyDinnerPlanner;
  const labelsFor = (night: number) => nightLabels(week, night, weekdays);
  const resetDay = weekdayName(settings.resetWeekday);

  const remove = (item: Item) => undo.run(`Removed ${item.name}`, () => removePick(week, item.id));

  return (
    <main className="screen this-week">
      <header className="this-week__header">
        <Wordmark />
        <div className="this-week__title-row">
          <h1 className="t-title-screen">This Week</h1>
        </div>
        <div className="this-week__subtitle-row">
          <p className="t-caption this-week__subtitle">Resets {resetDay}</p>
          <button
            type="button"
            className="text-button t-caption-strong"
            disabled={view.total === 0 && data.notes.length === 0}
            onClick={() => undo.run('Cleared this week', () => clearWeek(week))}
          >
            Clear Now
          </button>
        </div>
      </header>

      <div className="this-week__list">
        {view.dinner && (
          <section className={`dinner-card ${categoryClass(colorOf(view.dinner.category))}`} aria-labelledby="dinner-title">
            <div className="dinner-card__head">
              <span className="t-eyebrow dinner-card__eyebrow">This week’s plan</span>
              <h2 id="dinner-title" className="t-title-dinner">
                {view.dinner.category.name}
              </h2>
              <span className="t-caption dinner-card__summary">{view.dinner.planned} of 7 {weekdays ? 'nights' : 'dinners'} planned</span>
            </div>
            <ul className="nights">
              {view.dinner.nights.map((slot) => (
                <NightRow
                  key={slot.night}
                  slot={slot}
                  categories={data.categories}
                  labels={labelsFor(slot.night)}
                  today={weekdays && isToday(week, slot.night)}
                  onOpen={() => setOverlay({ kind: 'night', night: slot.night })}
                  onLook={(itemId) => setOverlay({ kind: 'look', itemId, night: slot.night })}
                  onNote={() => setOverlay({ kind: 'note', night: slot.night })}
                  onClear={() => {
                    return undo.run(`Cleared ${labelsFor(slot.night).long}`, () => clearNight(week, slot.night));
                  }}
                />
              ))}
            </ul>
            {view.dinner.noNight.length > 0 && (
              <div className="no-night">
                <h3 className="t-label-section no-night__label">{weekdays ? 'No night yet' : 'Not in the 7 yet'}</h3>
                <ul className="rows">
                  {view.dinner.noNight.map(({ item, pick }) => (
                    <PlanRow
                      key={pick.id}
                      item={item}
                      pick={pick}
                      onLook={() => setOverlay({ kind: 'look', itemId: item.id })}
                      onRemove={() => remove(item)}
                    />
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {view.dinner && view.groups.length > 0 && (
          <div className="section-break">
            <span className="section-break__label">Also this week</span>
            <span className="section-break__line" aria-hidden />
          </div>
        )}

        {view.groups.map((group) => (
          <CategoryGroup
            key={group.category.id}
            category={group.category}
            rows={group.rows}
            onAdd={() => setOverlay({ kind: 'add', categoryId: group.category.id })}
            onLook={(itemId) => setOverlay({ kind: 'look', itemId })}
            onRemove={remove}
          />
        ))}

        {!view.dinner && view.groups.length === 0 && (
          <div className="this-week__empty">
            <h2 className="t-title-popup">Nothing picked yet</h2>
            <p className="t-caption">Head to your Meal Plan to pick this week’s meals.</p>
            <Link to="/meal-plan" className="pill pill--filled">
              <span className="t-caption-strong pill__bold">Open Meal Plan</span>
            </Link>
          </div>
        )}
      </div>

      {overlay?.kind === 'night' && (
        <NightSheet
          night={overlay.night}
          onClose={close}
          onOneOff={() => setOverlay({ kind: 'oneoff', night: overlay.night, categoryId: view.dinner?.category.id })}
          onNote={() => setOverlay({ kind: 'note', night: overlay.night })}
        />
      )}
      {overlay?.kind === 'note' && <NoteSheet night={overlay.night} onClose={close} />}
      {overlay?.kind === 'oneoff' && <OneOffSheet categoryId={overlay.categoryId} night={overlay.night} onClose={close} />}
      {overlay?.kind === 'add' && (
        <AddToCategorySheet
          categoryId={overlay.categoryId}
          onClose={close}
          onOneOff={() => setOverlay({ kind: 'oneoff', categoryId: overlay.categoryId })}
        />
      )}
      {overlay?.kind === 'look' && (
        <QuickLook
          itemId={overlay.itemId}
          week={week}
          night={overlay.night}
          onClose={close}
          onChange={() => overlay.night !== undefined && setOverlay({ kind: 'night', night: overlay.night })}
          onAddExtras={(categoryId) =>
            overlay.night !== undefined && setOverlay({ kind: 'extras', itemId: overlay.itemId, night: overlay.night, categoryId })
          }
        />
      )}
      {overlay?.kind === 'extras' && (
        <DinnerExtrasSheet
          itemId={overlay.itemId}
          categoryId={overlay.categoryId}
          onClose={() => setOverlay({ kind: 'look', itemId: overlay.itemId, night: overlay.night })}
        />
      )}
    </main>
  );
}

function OneOffTag() {
  return <span className="tag t-tag">One-off</span>;
}

function NightRow({
  slot,
  categories,
  labels,
  today,
  onOpen,
  onLook,
  onNote,
  onClear,
}: {
  slot: NightSlot<Item, WeeklyPick, { id: string; night: number; text: string }>;
  categories: Category[];
  labels: NightLabels;
  today: boolean;
  onOpen: () => void;
  onLook: (itemId: string) => void;
  onNote: () => void;
  onClear: () => void;
}) {
  const { short, long, date } = labels;
  // Without weekdays the slot is just numbered.
  const day = (
    <span className={`night__day${today ? ' night__day--today' : ''}${date ? '' : ' night__day--number'}`} aria-hidden={!date}>
      <span className="night__dow">{short}</span>
      {date && <span className="night__date">{today ? 'Today' : date}</span>}
    </span>
  );

  if (slot.kind === 'open') {
    return (
      <li className="night">
        <button type="button" className="night__button" aria-label={`${labels.title}, no dinner planned. Plan dinner.`} onClick={onOpen}>
          {day}
          <span className="night__plan t-caption-strong">
            <Icon name="plus" size={14} />
            Plan dinner
          </span>
        </button>
      </li>
    );
  }

  const withExtras = slot.kind === 'dish' && slot.extras.length ? `, with ${slot.extras.map((e) => e.item.name).join(', ')}` : '';
  const label =
    slot.kind === 'dish'
      ? `${long}, ${slot.item.name}${slot.item.isOneOff ? ', one-off' : ''}${withExtras}`
      : `${long}, note: ${slot.note.text}`;
  return (
    <li className="night">
      <SwipeRow actionLabel="Clear" actionA11yLabel={`Clear ${long}`} onAction={onClear}>
        <button
          type="button"
          className="night__button"
          aria-label={label}
          onClick={() => (slot.kind === 'dish' ? onLook(slot.item.id) : onNote())}
        >
          {day}
          {slot.kind === 'dish' ? (
            <span className="night__dish">
              <span className="t-body-item">{slot.item.name}</span>
              {slot.item.isOneOff && <OneOffTag />}
              {slot.extras.length > 0 && <Extras extras={slot.extras} categories={categories} />}
            </span>
          ) : (
            <span className="night__note t-body">
              <Icon name="pencil" size={14} />
              {slot.note.text}
            </span>
          )}
        </button>
      </SwipeRow>
    </li>
  );
}

/** A dinner's sides, snacks… under its name: a dot in each one's category color, then the name. */
function Extras({ extras, categories }: { extras: { item: Item; pick: WeeklyPick }[]; categories: Category[] }) {
  const colorOf = useCategoryColor();
  return (
    <span className="night__extras" aria-hidden>
      {extras.map(({ item, pick }) => {
        const category = categories.find((c) => c.id === item.categoryId);
        return (
          <span key={pick.id} className={`night__extra t-caption ${category ? categoryClass(colorOf(category)) : ''}`}>
            <span className="night__extra-dot" />
            {item.name}
          </span>
        );
      })}
    </span>
  );
}

function PlanRow({
  item,
  pick,
  onLook,
  onRemove,
}: {
  item: Item;
  pick: WeeklyPick;
  onLook: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="row" data-pick={pick.id}>
      <SwipeRow actionLabel="Remove" actionA11yLabel={`Remove ${item.name} from This Week`} onAction={onRemove}>
        <button type="button" className="row__button" onClick={onLook}>
          <span className="t-body-item">{item.name}</span>
          {item.isOneOff && <OneOffTag />}
        </button>
      </SwipeRow>
    </li>
  );
}

function CategoryGroup({
  category,
  rows,
  onAdd,
  onLook,
  onRemove,
}: {
  category: Category;
  rows: { item: Item; pick: WeeklyPick }[];
  onAdd: () => void;
  onLook: (itemId: string) => void;
  onRemove: (item: Item) => void;
}) {
  const colorOf = useCategoryColor();
  return (
    <section className={`group ${categoryClass(colorOf(category))}`} aria-label={category.name}>
      <div className="group__head">
        <h2 className="group__name t-heading-group">{category.name}</h2>
        <span className="group__count t-caption-strong">{rows.length}</span>
        <button type="button" className="group__add t-caption-strong" aria-label={`Add to ${category.name}`} onClick={onAdd}>
          <Icon name="plus" size={14} />
          Add
        </button>
      </div>
      <ul className="rows">
        {rows.map(({ item, pick }) => (
          <PlanRow
            key={pick.id}
            item={item}
            pick={pick}
            onLook={() => onLook(item.id)}
            onRemove={() => onRemove(item)}
          />
        ))}
      </ul>
    </section>
  );
}
