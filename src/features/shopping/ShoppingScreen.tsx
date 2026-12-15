import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShoppingData } from '../../data/hooks';
import { updateSettings } from '../../data/settings';
import { setPickChecks } from '../../data/shopping';
import type { Category, Item, WeeklyPick } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { buildShoppingList, toggleDish, toggleIngredient, toggleMeal, type CheckMode, type DishState, type ShopDish } from '../../domain/shopping';
import { spiceLine } from '../../domain/spices';
import { nightDate } from '../../domain/week';
import { Icon, Wordmark } from '../../ui';
import { Pill } from '../../ui/controls';
import { nightLabels } from '../meal-plan/nights';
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
    if (fold && fold.state === d.meal.state) return fold.collapsed;
    return d.meal.state === 'all';
  }

  function progress(d: Dish) {
    const parts: string[] = [];
    const extras = d.extras.length;
    if (!d.ingredients.length && !extras) parts.push(d.state === 'all' ? 'Got it' : 'No ingredients · check when bought');
    else parts.push(d.meal.state === 'all' ? 'Got everything' : `${d.meal.done} of ${d.meal.total}`);
    const have = [d, ...d.extras].reduce((n, x) => n + x.have.size, 0);
    if (have) parts.push(`${have} already have`);
    if (d.pick.night !== undefined && settings.weeklyDinnerPlanner)
      parts.push(isToday(week, d.pick.night) ? 'Tonight' : nightLabels(week, d.pick.night).long);
    if (extras) parts.push(`with ${extras} ${extras === 1 ? 'extra' : 'extras'}`);
    if (d.item.isOneOff) parts.push('One-off');
    return parts.join(' · ');
  }

  const groups = list.groups
    .map((g) => ({ ...g, shown: hideChecked ? g.dishes.filter((d) => d.meal.state !== 'all') : g.dishes }))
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
            categories={data.categories}
            count={g.dishes.length}
            dishes={g.shown}
            hideChecked={hideChecked}
            mode={mode}
            isCollapsed={isCollapsed}
            progress={progress}
            onFold={(d, collapsed) => setFolds((f) => ({ ...f, [d.pick.id]: { collapsed, state: d.meal.state } }))}
          />
        ))}
      </div>
    </main>
  );
}

function ShopGroupCard({
  category,
  categories,
  count,
  dishes,
  hideChecked,
  mode,
  isCollapsed,
  progress,
  onFold,
}: {
  category: Category;
  categories: Category[];
  count: number;
  dishes: Dish[];
  hideChecked: boolean;
  mode: CheckMode;
  isCollapsed: (d: Dish) => boolean;
  progress: (d: Dish) => string;
  onFold: (d: Dish, collapsed: boolean) => void;
}) {
  const colorOf = useCategoryColor();
  return (
    <section className={`group ${categoryClass(colorOf(category))}`} aria-label={category.name}>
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
          categories={categories}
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
  categories,
  collapsed,
  hideChecked,
  mode,
  progress,
  onFold,
}: {
  dish: Dish;
  categories: Category[];
  collapsed: boolean;
  hideChecked: boolean;
  mode: CheckMode;
  progress: string;
  onFold: (collapsed: boolean) => void;
}) {
  const colorOf = useCategoryColor();
  const { item, pick, ingredients, extras } = dish;
  const state = dish.meal.state;
  const hasIngredients = ingredients.length > 0;
  const visible = (d: Dish) => (hideChecked ? d.ingredients.filter((i) => !d.checked.has(i.id)) : d.ingredients);
  const rows = visible(dish);
  // Extras still shown: with Hide checked, fully checked ones go.
  const shownExtras = hideChecked ? extras.filter((x) => x.state !== 'all') : extras;
  const hasList = hasIngredients || extras.length > 0;
  const listId = `dish-${pick.id}`;
  const label =
    hasIngredients || extras.length
      ? state === 'all'
        ? `Uncheck everything for ${item.name}`
        : `Check everything for ${item.name}`
      : `${item.name}, ${state === 'all' ? 'checked' : 'not checked'}`;

  function toggleAll() {
    tap();
    if (extras.length) for (const w of toggleMeal(dish, mode)) void setPickChecks(w.pickId, w.changes);
    else void setPickChecks(pick.id, toggleDish(dish, mode));
  }

  const ingredientRow = (d: Dish, ing: { id: string; text: string }) => (
    <IngredientRow
      key={`${d.pick.id}-${ing.id}`}
      text={ing.text}
      bought={d.bought.has(ing.id)}
      have={d.have.has(ing.id)}
      onToggle={() => {
        tap();
        void setPickChecks(d.pick.id, toggleIngredient(d, ing.id, mode));
      }}
    />
  );

  return (
    <div className="dish">
      <div className={`dish__row${state === 'all' ? ' dish__row--done' : ''}`}>
        <button
          type="button"
          className="dish__check"
          aria-label={label}
          aria-pressed={hasList ? (state === 'partial' ? 'mixed' : state === 'all') : state === 'all'}
          onClick={toggleAll}
        >
          <span className={`dish__circle dish__circle--${state}`}>
            {state === 'partial' && <Icon name="minus" size={14} />}
            {state === 'all' && <Icon name="check" size={15} />}
          </span>
        </button>
        <div
          className="dish__text"
          aria-label={hasList ? `${item.name}, ${dish.meal.done} of ${dish.meal.total} checked` : undefined}
        >
          <span className="dish__name">{item.name}</span>
          <span className="dish__progress t-footer">{progress}</span>
          {!!item.spices?.length && <span className="dish__progress t-footer">Spices: {spiceLine(item.spices)}</span>}
        </div>
        {hasList && (rows.length > 0 || shownExtras.length > 0) && (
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
      {hasList && (
        <div className={`dish__ingredients${collapsed ? ' dish__ingredients--collapsed' : ''}`} id={listId}>
          <ul className="ingredient-list">
            {rows.map((ing) => ingredientRow(dish, ing))}
            {/* Extras (owner request 2026-12-14): a small heading and its ingredients, or one line if it has none. */}
            {shownExtras.map((x) => {
              const category = categories.find((c) => c.id === x.item.categoryId);
              const dot = category ? categoryClass(colorOf(category)) : '';
              if (!x.ingredients.length) {
                return (
                  <IngredientRow
                    key={x.pick.id}
                    text={x.item.name}
                    bought={x.pick.dishChecked}
                    have={false}
                    dotClass={dot}
                    onToggle={() => {
                      tap();
                      void setPickChecks(x.pick.id, { dishChecked: !x.pick.dishChecked });
                    }}
                  />
                );
              }
              return [
                <li key={x.pick.id} className="extra-head" aria-hidden>
                  <span className={`extra-head__dot ${dot}`} />
                  <span className="t-caption-strong">{x.item.name}</span>
                </li>,
                ...visible(x).map((ing) => ingredientRow(x, ing)),
              ];
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** One checkbox line: an ingredient, or an extra with no ingredients (with its category dot). */
function IngredientRow({
  text,
  bought,
  have,
  dotClass,
  onToggle,
}: {
  text: string;
  bought: boolean;
  have: boolean;
  dotClass?: string;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={bought || have}
        aria-label={have ? `${text}, already have it` : undefined}
        className={`ingredient${bought ? ' ingredient--checked' : ''}${have ? ' ingredient--have' : ''}`}
        onClick={onToggle}
      >
        <span className="ingredient__box">{(bought || have) && <Icon name="check" size={13} />}</span>
        <span className="ingredient__text t-body">{text}</span>
        {dotClass !== undefined && <span className={`extra-head__dot ${dotClass}`} aria-hidden />}
      </button>
    </li>
  );
}
