import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWeekData } from '../../data/hooks';
import { updateSettings } from '../../data/settings';
import type { Category, Item, WeeklyPick } from '../../data/types';
import { clearWeek, clearNight, removePick } from '../../data/week';
import { categoryClass } from '../../domain/categoryColors';
import { isRichTextEmpty } from '../../domain/richText';
import { buildThisWeek, type NightSlot } from '../../domain/thisWeek';
import { nightDate } from '../../domain/week';
import { Icon, Wordmark } from '../../ui';
import { Pill } from '../../ui/controls';
import { RichTextView } from '../../ui/RichText';
import { SwipeRow } from '../../ui/SwipeRow';
import { useUndo } from '../../ui/undoContext';
import { nightLabels, weekdayName } from '../meal-plan/nights';
import { AddToCategorySheet } from './AddToCategorySheet';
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
  | null;

function isToday(week: string, night: number) {
  const d = nightDate(week, night);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

/** This Week tab (SPEC 5.1). View only: no checkboxes here. */
export function ThisWeekScreen() {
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
    planner: settings.weeklyDinnerPlanner,
  });
  const showNotes = settings.showNotesOnThisWeek;
  const resetDay = weekdayName(settings.resetWeekday);

  const remove = (item: Item) => undo.run(`Removed ${item.name}`, () => removePick(week, item.id));

  return (
    <main className="screen this-week">
      <header className="this-week__header">
        <Wordmark />
        <div className="this-week__title-row">
          <h1 className="t-title-screen">This Week</h1>
          <Pill icon="notes" pressed={showNotes} onClick={() => updateSettings({ showNotesOnThisWeek: !showNotes })}>
            {showNotes ? 'Hide notes' : 'Show notes'}
          </Pill>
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
          <section className={`dinner-card ${categoryClass(view.dinner.category.colorKey)}`} aria-labelledby="dinner-title">
            <div className="dinner-card__head">
              <span className="t-eyebrow dinner-card__eyebrow">This week’s plan</span>
              <h2 id="dinner-title" className="t-title-dinner">
                {view.dinner.category.name}
              </h2>
              <span className="t-caption dinner-card__summary">{view.dinner.planned} of 7 nights planned</span>
            </div>
            <ul className="nights">
              {view.dinner.nights.map((slot) => (
                <NightRow
                  key={slot.night}
                  slot={slot}
                  week={week}
                  showNotes={showNotes}
                  onOpen={() => setOverlay({ kind: 'night', night: slot.night })}
                  onLook={(itemId) => setOverlay({ kind: 'look', itemId, night: slot.night })}
                  onNote={() => setOverlay({ kind: 'note', night: slot.night })}
                  onClear={() => {
                    const { long } = nightLabels(week, slot.night);
                    return undo.run(`Cleared ${long}`, () => clearNight(week, slot.night));
                  }}
                />
              ))}
            </ul>
            {view.dinner.noNight.length > 0 && (
              <div className="no-night">
                <h3 className="t-label-section no-night__label">No night yet</h3>
                <ul className="rows">
                  {view.dinner.noNight.map(({ item, pick }) => (
                    <PlanRow
                      key={pick.id}
                      item={item}
                      pick={pick}
                      showNotes={showNotes}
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
            showNotes={showNotes}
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
        />
      )}
    </main>
  );
}

function ItemNotes({ item }: { item: Item }) {
  if (isRichTextEmpty(item.notes)) return null;
  return (
    <div className="row-notes">
      <RichTextView value={item.notes!} />
    </div>
  );
}

function OneOffTag() {
  return <span className="tag t-tag">One-off</span>;
}

function NightRow({
  slot,
  week,
  showNotes,
  onOpen,
  onLook,
  onNote,
  onClear,
}: {
  slot: NightSlot<Item, WeeklyPick, { id: string; night: number; text: string }>;
  week: string;
  showNotes: boolean;
  onOpen: () => void;
  onLook: (itemId: string) => void;
  onNote: () => void;
  onClear: () => void;
}) {
  const { short, long, date } = nightLabels(week, slot.night);
  const today = isToday(week, slot.night);
  const day = (
    <span className={`night__day${today ? ' night__day--today' : ''}`}>
      <span className="night__dow">{short}</span>
      <span className="night__date">{today ? 'Today' : date}</span>
    </span>
  );

  if (slot.kind === 'open') {
    return (
      <li className="night">
        <button type="button" className="night__button" aria-label={`${long}, ${date}, no dinner planned. Plan dinner.`} onClick={onOpen}>
          {day}
          <span className="night__plan t-caption-strong">
            <Icon name="plus" size={14} />
            Plan dinner
          </span>
        </button>
      </li>
    );
  }

  const label = slot.kind === 'dish' ? `${long}, ${slot.item.name}${slot.item.isOneOff ? ', one-off' : ''}` : `${long}, note: ${slot.note.text}`;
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
            </span>
          ) : (
            <span className="night__note t-body">
              <Icon name="pencil" size={14} />
              {slot.note.text}
            </span>
          )}
        </button>
      </SwipeRow>
      {showNotes && slot.kind === 'dish' && <ItemNotes item={slot.item} />}
    </li>
  );
}

function PlanRow({
  item,
  pick,
  showNotes,
  onLook,
  onRemove,
}: {
  item: Item;
  pick: WeeklyPick;
  showNotes: boolean;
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
      {showNotes && <ItemNotes item={item} />}
    </li>
  );
}

function CategoryGroup({
  category,
  rows,
  showNotes,
  onAdd,
  onLook,
  onRemove,
}: {
  category: Category;
  rows: { item: Item; pick: WeeklyPick }[];
  showNotes: boolean;
  onAdd: () => void;
  onLook: (itemId: string) => void;
  onRemove: (item: Item) => void;
}) {
  return (
    <section className={`group ${categoryClass(category.colorKey)}`} aria-label={category.name}>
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
            showNotes={showNotes}
            onLook={() => onLook(item.id)}
            onRemove={() => onRemove(item)}
          />
        ))}
      </ul>
    </section>
  );
}
