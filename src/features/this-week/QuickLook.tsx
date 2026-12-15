import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCatalog, useItem } from '../../data/hooks';
import { clearNight, saveToMealPlan } from '../../data/week';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { isRichTextEmpty } from '../../domain/richText';
import { spiceLine } from '../../domain/spices';
import { Icon } from '../../ui';
import { RichTextView } from '../../ui/RichText';
import { useUndo } from '../../ui/undoContext';
import { OpenRecipeButton } from '../items/NotesSheet';
import { useNightLabels } from '../meal-plan/nights';
import './quick-look.css';

/**
 * Quick-look (SPEC 5.5): centered card over a dimmed page. For a Dinner night it offers Change and Clear night,
 * and lists the dinner's extras (sides, snacks…) with "Add from your plan".
 */
export function QuickLook({
  itemId,
  week,
  night,
  onClose,
  onChange,
  onAddExtras,
}: {
  itemId: string;
  week: string;
  /** Set when opened from a Dinner slot. */
  night?: number;
  onClose: () => void;
  onChange?: () => void;
  /** Opens the extras picker (at a category's list when given). Dinner nights only. */
  onAddExtras?: (categoryId?: string) => void;
}) {
  const colorOf = useCategoryColor();
  const data = useItem(itemId);
  const catalog = useCatalog();
  const undo = useUndo();
  const nightLabels = useNightLabels();
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);
  const [justSaved, setJustSaved] = useState(false);

  // Runs once (latest onClose via a ref), so a redraw doesn't move focus.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (data === null) onClose();
  }, [data, onClose]);

  if (!data) return null;
  const { item, ingredients, category } = data;
  const labels = night !== undefined ? nightLabels(night) : undefined;
  const eyebrow = labels?.date ? `${category?.name ?? 'Dinner'} · ${labels.long}` : (category?.name ?? '');
  const showSave = item.isOneOff || justSaved;
  const dinnerPick = night !== undefined ? catalog?.picksByItem.get(item.id) : undefined;
  const onNight = dinnerPick?.night === night ? dinnerPick : undefined;
  const categoryOrder = (id: string) => catalog?.categories.findIndex((c) => c.id === id) ?? 0;
  const extras = (onNight && catalog?.extrasByPick.get(onNight.id)) || [];
  const extraRows = extras
    .map((pick) => ({ pick, item: catalog!.itemsById.get(pick.itemId) }))
    .filter((r): r is { pick: typeof r.pick; item: NonNullable<typeof r.item> } => !!r.item)
    .sort((a, b) => categoryOrder(a.item.categoryId) - categoryOrder(b.item.categoryId) || a.pick.addedAt - b.pick.addedAt);

  async function save() {
    await saveToMealPlan(item.id);
    setJustSaved(true);
  }

  async function clear() {
    if (night === undefined || !labels) return;
    await undo.run(`Cleared ${labels.long}`, () => clearNight(week, night));
    onClose();
  }

  // On <body>, so the tab bar never covers it (see Sheet).
  return createPortal(
    <div className="quick-look-layer" role="presentation">
      <div className="quick-look-scrim" onClick={onClose} aria-hidden />
      <div
        ref={card}
        className={`quick-look ${category ? categoryClass(colorOf(category)) : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="quick-look__head">
          <div className="quick-look__titles">
            <span className="quick-look__eyebrow t-eyebrow">{eyebrow}</span>
            <h2 id={titleId} className="t-title-popup">
              {item.name}
            </h2>
            {item.isOneOff && <span className="tag t-tag quick-look__tag">One-off · this week only</span>}
          </div>
          <button type="button" className="quick-look__close" aria-label="Close" onClick={onClose}>
            <span className="quick-look__close-circle">
              <Icon name="x" size={16} />
            </span>
          </button>
        </div>

        <div className="quick-look__body">
          {!isRichTextEmpty(item.notes) && <RichTextView value={item.notes!} />}
          {ingredients.length > 0 && (
            <ul className="quick-look__ingredients t-body" aria-label="Ingredients">
              {ingredients.map((i) => (
                <li key={i.id}>{i.text}</li>
              ))}
            </ul>
          )}
          {!!item.spices?.length && (
            <p className="t-body">
              <strong>Spices:</strong> {spiceLine(item.spices)}
            </p>
          )}
          {isRichTextEmpty(item.notes) && ingredients.length === 0 && !item.spices?.length && !item.recipeUrl && (
            <p className="t-caption quick-look__muted">No notes or ingredients.</p>
          )}
        </div>

        {onNight && onAddExtras && (
          <section className="quick-look__extras" aria-label="Add more items">
            <h3 className="t-label-section quick-look__muted">Add more items</h3>
            {extraRows.map(({ item: extra, pick }) => {
              const extraCategory = catalog!.categories.find((c) => c.id === extra.categoryId);
              return (
                <button
                  key={pick.id}
                  type="button"
                  className={`extra-slot ${extraCategory ? categoryClass(colorOf(extraCategory)) : ''}`}
                  aria-label={`${extraCategory?.name ?? ''}: ${extra.name}. Change ${extraCategory?.name.toLowerCase() ?? 'extras'}`}
                  onClick={() => onAddExtras(extra.categoryId)}
                >
                  <span className="extra-slot__text">
                    <span className="extra-slot__kind t-tag">{extraCategory?.name}</span>
                    <span className="t-body-item">{extra.name}</span>
                  </span>
                  <Icon name="chevron-right" size={16} />
                </button>
              );
            })}
            <button type="button" className="extra-slot extra-slot--add t-body-item" onClick={() => onAddExtras()}>
              <Icon name="plus" size={16} />
              Add from your plan
            </button>
          </section>
        )}

        <div className="quick-look__actions">
          {item.recipeUrl && <OpenRecipeButton url={item.recipeUrl} />}
          {showSave &&
            (item.isOneOff ? (
              <>
                <button type="button" className="soft-button quick-look__save t-nav-title" onClick={save}>
                  <Icon name="bookmark-plus" size={20} />
                  Save to my Meal Plan
                </button>
                <p className="t-footer quick-look__muted quick-look__center">
                  Adds it to {category?.name ?? 'its category'} so you can pick it again in future weeks.
                </p>
              </>
            ) : (
              <p className="quick-look__saved t-caption-strong" role="status">
                <Icon name="check" size={18} />
                Saved to Meal Plan
              </p>
            ))}
          {night !== undefined && (
            <div className="quick-look__night">
              <button type="button" className="text-button t-caption-strong" onClick={onChange}>
                Change
              </button>
              <button type="button" className="text-button quick-look__clear t-caption-strong" onClick={clear}>
                Clear night
              </button>
            </div>
          )}
          <button type="button" className="quick-look__done t-nav-action-strong" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
