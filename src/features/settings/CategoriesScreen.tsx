import { useState } from 'react';
import { useCategories } from '../../data/hooks';
import type { Category } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { Icon } from '../../ui';
import { PushHeader } from '../../ui/controls';
import { CategoryFormSheet } from '../categories/CategoryFormSheet';
import '../meal-plan/meal-plan.css';
import './settings.css';

/** Settings › Categories (SPEC 5.10): tinted cards with ✎ Edit, plus New category. */
export function CategoriesScreen() {
  const colorOf = useCategoryColor();
  const categories = useCategories();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  return (
    <main className="screen">
      <PushHeader
        backTo="/settings"
        backLabel="Settings"
        title="Categories"
        subtitle="Tap a category to rename it, change its color, or delete it."
      />
      <div className="categories__grid cat-grid">
        {categories?.map((c) => (
          <button key={c.id} type="button" className={`cat-card cat-card--edit ${categoryClass(colorOf(c))}`} onClick={() => setEditing(c)}>
            <span className="cat-card__edit t-caption-strong">
              <Icon name="pencil" size={15} />
              Edit
            </span>
            <span className="cat-card__name t-heading-card">{c.name}</span>
          </button>
        ))}
        <button type="button" className="cat-card cat-card--new cat-card--edit" onClick={() => setEditing('new')}>
          <Icon name="plus" size={22} />
          <span className="t-caption-strong">New category</span>
        </button>
      </div>
      {editing && <CategoryFormSheet category={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </main>
  );
}
