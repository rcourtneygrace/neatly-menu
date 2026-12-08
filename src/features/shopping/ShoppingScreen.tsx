import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShoppingData } from '../../data/hooks';
import { updateSettings } from '../../data/settings';
import { setPickChecks, uncheckAll } from '../../data/shopping';
import type { Category, Item, WeeklyPick } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { buildShoppingList, toggleDish, toggleIngredient, type CheckMode, type DishState, type ShopDish } from '../../domain/shopping';
import { spiceLine } from '../../domain/spices';
import { nightDate } from '../../domain/week';
import { Icon, Wordmark } from '../../ui';
import { Pill } from '../../ui/controls';
import { useUndo } from '../../ui/undoContext';
import { nightLabels, weekdayName } from '../meal-plan/nights';
import './shopping.css';

type Dish = ShopDish<Item, WeeklyPick>;

const tap = () => navigator.vibrate?.(10);

function isToday(week: string, night: number) {
  const d = nightDate(week, night);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

/** Shopping List tab (SPEC 5.7): the only place things get checked off. */
export function ShoppingScreen() {
  const data = useShoppingData();
  const undo = useUndo();
  // Collapse choices per dish, remembered only for the state they were made in (all-checked dishes fold by themselves).
  const [folds, setFolds] = useState<Record<string, { collapsed: boolean; state: DishState }>>({});
  if (!data) return <main className="screen" />;

  const { settings, week } = data;
  const list = buildShoppingList({
    categories: data.categories,
    items: data.items,
    picks: data.picks,
    ingredientsByItem: data.ingredientsByItem,
  });
  const hideChecked = settings.hideCheckedOnShoppingList;
  const mode: CheckMode = settings.shoppingCheckMode ?? 'buy';

  function isCollapsed(d: Dish) {
    const fold = folds[d.pick.id];
    if (fold && fold.state === d.state) return fold.collapsed;
    return d.state === 'all';
  }

  function progress(d: Dish) {
    const parts: string[] = [];
    if (!d.ingredients.length) parts.push(d.state === 'all' ? 'Got it' : 'No ingredients · check when bought');
    else parts.push(d.state === 'all' ? 'Got everything' : `${d.done} of ${d.total}`);
    if (d.have.size) parts.push(`${d.have.size} already have`);
    if (d.pick.night !== undefined && settings.weeklyDinnerPlanner)
      parts.push(isToday(week, d.pick.night) ? 'Tonight' : nightLabels(week, d.pick.night).long);
    if (d.item.isOneOff) parts.push('One-off');
    return parts.join(' · ');
  }

  const groups = list.groups
    .map((g) => ({ ...g, shown: hideChecked ? g.dishes.filter((d) => d.state !== 'all') : g.dishes }))
    .filter((g) => g.shown.length > 0);

  return (
    <main className="screen shopping">
      <header className="shopping__header">
        <Wordmark />
        <div className="shopping__title-row">
          <h1 className="t-title-screen">Shopping List</h1>
          <Pill pressed={hideChecked} onClick={() => updateSettings({ hideCheckedOnShoppingList: !hideChecked })}>
            {hideChecked ? 'Show checked' : 'Hide checked'}
          </Pill>
        </div>
        <div className="shopping__subtitle-row">
          <p className="t-caption shopping__subtitle">
            {list.done} of {list.total} checked · resets {weekdayName(settings.resetWeekday)}
          </p>
          <button
            type="button"
            className="text-button t-caption-strong"
            disabled={list.done === 0}
            onClick={() => undo.run('Unchecked everything', () => uncheckAll(week))}
          >
            Uncheck all
          </button>
        </div>
        {/* What a tap marks: bought (blue check) or already have (green check). */}
        <div className={`segmented shopping__mode shopping__mode--${mode}`} role="radiogroup" aria-label="Tap to mark">
          {(
            [
              ['have', 'Already have'],
              ['buy', 'Buying'],
            ] as const
          ).map(([m, text]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              className="segmented__option t-body-item"
              onClick={() => updateSettings({ shoppingCheckMode: m })}
            >
              <span className={`shopping__mode-dot shopping__mode-dot--${m}`} aria-hidden>
                <Icon name="check" size={11} />
              </span>
              {text}
            </button>
          ))}
        </div>
      </header>

      <div className="shopping__list">
        {list.groups.length === 0 && (
          <div className="shopping__empty">
            <h2 className="t-title-popup">Nothing to shop for yet</h2>
            <p className="t-caption">Plan a few meals on This Week and they’ll show up here.</p>
            <Link to="/this-week" className="pill pill--filled">
              <span className="t-caption-strong pill__bold">Open This Week</span>
            </Link>
          </div>
        )}
        {list.groups.length > 0 && groups.length === 0 && (
          <div className="shopping__empty">
            <h2 className="t-title-popup">All checked off</h2>
            <p className="t-caption">Everything on your list is checked.</p>
          </div>
        )}
        {groups.map((g) => (
          <ShopGroupCard
            key={g.category.id}
            category={g.category}
            count={g.dishes.length}
            dishes={g.shown}
            hideChecked={hideChecked}
            mode={mode}
            isCollapsed={isCollapsed}
            progress={progress}
            onFold={(d, collapsed) => setFolds((f) => ({ ...f, [d.pick.id]: { collapsed, state: d.state } }))}
          />
        ))}
      </div>
    </main>
  );
}

function ShopGroupCard({
  category,
  count,
  dishes,
  hideChecked,
  mode,
  isCollapsed,
  progress,
  onFold,
}: {
  category: Category;
  count: number;
  dishes: Dish[];
  hideChecked: boolean;
  mode: CheckMode;
  isCollapsed: (d: Dish) => boolean;
  progress: (d: Dish) => string;
  onFold: (d: Dish, collapsed: boolean) => void;
}) {
  return (
    <section className={`group ${categoryClass(category.colorKey)}`} aria-label={category.name}>
      <div className="group__head">
        <h2 className="group__name t-heading-group">{category.name}</h2>
        <span className="group__count t-caption-strong">
          {count} {count === 1 ? 'dish' : 'dishes'}
        </span>
      </div>
      {dishes.map((d) => (
        <DishBlock
          key={d.pick.id}
          dish={d}
          collapsed={isCollapsed(d)}
          hideChecked={hideChecked}
          mode={mode}
          progress={progress(d)}
          onFold={(c) => onFold(d, c)}
        />
      ))}
    </section>
  );
}

function DishBlock({
  dish,
  collapsed,
  hideChecked,
  mode,
  progress,
  onFold,
}: {
  dish: Dish;
  collapsed: boolean;
  hideChecked: boolean;
  mode: CheckMode;
  progress: string;
  onFold: (collapsed: boolean) => void;
}) {
  const { item, pick, ingredients, state } = dish;
  const hasIngredients = ingredients.length > 0;
  const rows = hideChecked ? ingredients.filter((i) => !dish.checked.has(i.id)) : ingredients;
  const listId = `dish-${pick.id}`;
  const label = hasIngredients
    ? state === 'all'
      ? `Uncheck all ingredients for ${item.name}`
      : `Check all ingredients for ${item.name}`
    : `${item.name}, ${state === 'all' ? 'checked' : 'not checked'}`;

  return (
    <div className="dish">
      <div className={`dish__row${state === 'all' ? ' dish__row--done' : ''}`}>
        <button
          type="button"
          className="dish__check"
          aria-label={label}
          aria-pressed={hasIngredients ? (state === 'partial' ? 'mixed' : state === 'all') : state === 'all'}
          onClick={() => {
            tap();
            void setPickChecks(pick.id, toggleDish(dish, mode));
          }}
        >
          <span className={`dish__circle dish__circle--${state}`}>
            {state === 'partial' && <Icon name="minus" size={14} />}
            {state === 'all' && <Icon name="check" size={15} />}
          </span>
        </button>
        <div
          className="dish__text"
          aria-label={hasIngredients ? `${item.name}, ${dish.done} of ${dish.total} ingredients checked` : undefined}
        >
          <span className="dish__name">{item.name}</span>
          <span className="dish__progress t-footer">{progress}</span>
          {!!item.spices?.length && <span className="dish__progress t-footer">Spices: {spiceLine(item.spices)}</span>}
        </div>
        {hasIngredients && rows.length > 0 && (
          <button
            type="button"
            className="dish__fold"
            aria-expanded={!collapsed}
            aria-controls={listId}
            aria-label={collapsed ? `Show ingredients for ${item.name}` : `Hide ingredients for ${item.name}`}
            onClick={() => onFold(!collapsed)}
          >
            <Icon name={collapsed ? 'chevron-right' : 'chevron-down'} size={18} />
          </button>
        )}
      </div>
      {hasIngredients && (
        <div className={`dish__ingredients${collapsed ? ' dish__ingredients--collapsed' : ''}`} id={listId}>
          <ul className="ingredient-list">
            {rows.map((ing) => {
              const bought = dish.bought.has(ing.id);
              const have = dish.have.has(ing.id);
              return (
                <li key={ing.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={bought || have}
                    aria-label={have ? `${ing.text}, already have it` : undefined}
                    className={`ingredient${bought ? ' ingredient--checked' : ''}${have ? ' ingredient--have' : ''}`}
                    onClick={() => {
                      tap();
                      void setPickChecks(pick.id, toggleIngredient(dish, ing.id, mode));
                    }}
                  >
                    <span className="ingredient__box">{(bought || have) && <Icon name="check" size={13} />}</span>
                    <span className="ingredient__text t-body">{ing.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
