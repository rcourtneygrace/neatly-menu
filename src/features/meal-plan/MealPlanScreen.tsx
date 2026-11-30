import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../../data/hooks';
import { useSettings } from '../../data/settings';
import { categoryClass } from '../../domain/categoryColors';
import { mealHistory } from '../../domain/mealHistory';
import { Icon, Wordmark } from '../../ui';
import { Pill } from '../../ui/controls';
import { CategoryFormSheet } from '../categories/CategoryFormSheet';
import { ItemFormSheet } from '../items/ItemFormSheet';
import { plannedNights } from './nights';
import './meal-plan.css';
import './meal-history.css';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Meal Plan tab (SPEC 5.8). */
export function MealPlanScreen() {
  const catalog = useCatalog();
  const settings = useSettings();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<'item' | 'category' | null>(null);
  if (!catalog || !settings) return <main className="screen" />;

  const planner = settings.weeklyDinnerPlanner;
  const dinner = catalog.categories.find((c) => c.isDinner);
  const tiles = catalog.categories.filter((c) => !(planner && c.isDinner));
  const dinnerPicks = dinner ? (catalog.pickedByCategory.get(dinner.id) ?? []) : [];
  const nights = plannedNights(dinnerPicks, catalog.notes);
  const historyCount = mealHistory([...catalog.itemsById.values()], (i) => catalog.picksByItem.has(i.id)).length;

  return (
    <main className="screen meal-plan">
      <div className="meal-plan__top">
        <Wordmark />
        <div className="meal-plan__title-row">
          <h1 className="t-title-screen">Meal Plan</h1>
          <Pill icon="reorder" onClick={() => navigate('/meal-plan/reorder')}>
            Reorder
          </Pill>
        </div>
        <p className="meal-plan__subtitle t-caption">Pick a category to add to this week · {catalog.picksByItem.size} picked</p>
        {planner && dinner && (
          <Link to={`/meal-plan/category/${dinner.id}`} className={`dinner-tile ${categoryClass(dinner.colorKey)}`}>
            <div className="dinner-tile__top">
              <div className="dinner-tile__name">
                <span className="t-title-dinner">{dinner.name}</span>
                <span className="t-caption dinner-tile__count">{plural(catalog.itemsByCategory.get(dinner.id)?.length ?? 0, 'item')}</span>
              </div>
              <Icon name="chevron-right" size={20} />
            </div>
            {nights > 0 ? (
              <span className="status status--on t-caption-strong">
                <Icon name="check" size={15} />
                {nights} of 7 nights planned
              </span>
            ) : (
              <span className="status t-caption">No nights planned yet</span>
            )}
          </Link>
        )}
      </div>

      <div className="meal-plan__content">
        <h2 className="t-label-section meal-plan__label">{planner ? 'Other meals' : 'Your meals'}</h2>
        <div className="cat-grid">
          {tiles.map((c) => {
            const count = catalog.itemsByCategory.get(c.id)?.length ?? 0;
            const picked = catalog.pickedByCategory.get(c.id)?.length ?? 0;
            return (
              <Link key={c.id} to={`/meal-plan/category/${c.id}`} className={`cat-card ${categoryClass(c.colorKey)}`}>
                <span className="cat-card__head">
                  <span className="cat-card__name t-heading-card">{c.name}</span>
                  <span className="cat-card__count t-caption">{plural(count, 'item')}</span>
                </span>
                {picked > 0 ? (
                  <span className="status status--on t-caption-strong">
                    <Icon name="check" size={15} />
                    {picked} this week
                  </span>
                ) : (
                  <span className="status cat-card__none t-caption">None this week</span>
                )}
              </Link>
            );
          })}
          <button type="button" className="cat-card cat-card--new" onClick={() => setSheet('category')}>
            <Icon name="plus" size={22} />
            <span className="t-caption-strong">New category</span>
          </button>
        </div>

        <Link to="/meal-plan/history" className="history-link">
          <Icon name="calendar" size={22} className="history-link__icon" />
          <span className="history-link__text">
            <span className="t-body-item">Meal History</span>
            <span className="t-footer history-link__sub">
              {historyCount
                ? `${historyCount} ${historyCount === 1 ? 'dish' : 'dishes'} you’ve made before`
                : 'One-offs and meals you remove land here'}
            </span>
          </span>
          <Icon name="chevron-right" size={20} className="history-link__chevron" />
        </Link>
      </div>

      <button type="button" className="fab" aria-label="New item" onClick={() => setSheet('item')}>
        <Icon name="plus" size={26} />
      </button>

      {sheet === 'item' && <ItemFormSheet onClose={() => setSheet(null)} />}
      {sheet === 'category' && <CategoryFormSheet onClose={() => setSheet(null)} />}
    </main>
  );
}
