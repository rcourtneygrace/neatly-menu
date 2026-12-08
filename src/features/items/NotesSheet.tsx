import { useEffect } from 'react';
import { useCatalog, useItem } from '../../data/hooks';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { recipeDomain, recipeHref } from '../../domain/recipe';
import { isRichTextEmpty } from '../../domain/richText';
import { spiceLine } from '../../domain/spices';
import { Icon } from '../../ui/Icon';
import { RichTextView } from '../../ui/RichText';
import { Sheet, SheetAction } from '../../ui/Sheet';
import './notes-sheet.css';

/** Open Recipe button: shows the domain, opens the page in a new tab. */
export function OpenRecipeButton({ url }: { url: string }) {
  return (
    <a className="open-recipe" href={recipeHref(url)} target="_blank" rel="noopener noreferrer">
      <Icon name="book" size={20} />
      <span className="open-recipe__text">
        <span className="t-nav-title">Open Recipe</span>
        <span className="t-caption">{recipeDomain(url)}</span>
      </span>
      <Icon name="external" size={18} />
    </a>
  );
}

/** Notes view (SPEC 5.9): Edit · Notes · Done. */
export function NotesSheet({ itemId, onClose, onEdit }: { itemId: string; onClose: () => void; onEdit: () => void }) {
  const colorOf = useCategoryColor();
  const data = useItem(itemId);
  const catalog = useCatalog();
  // The item was deleted (e.g. from Edit Item): close.
  useEffect(() => {
    if (data === null) onClose();
  }, [data, onClose]);
  const picked = catalog?.picksByItem.has(itemId);

  return (
    <Sheet
      title="Notes"
      onClose={onClose}
      leading={
        <button type="button" className="sheet__nav-button t-nav-action" onClick={onEdit}>
          Edit
        </button>
      }
      trailing={<SheetAction onClick={onClose}>Done</SheetAction>}
    >
      {data && (
        <div className="notes-view">
          <div className="notes-view__head">
            <h3 className="t-title-sheet-item">{data.item.name}</h3>
            <div className="notes-view__meta">
              {data.category && (
                <span className={`notes-view__cat t-caption-strong ${categoryClass(colorOf(data.category))}`}>{data.category.name}</span>
              )}
              {picked && (
                <span className="notes-view__picked t-caption">
                  <Icon name="calendar" size={16} />
                  On This Week
                </span>
              )}
            </div>
          </div>

          {data.item.recipeUrl && <OpenRecipeButton url={data.item.recipeUrl} />}

          {data.ingredients.length > 0 && (
            <section className="notes-view__section">
              <h4 className="t-label-section notes-view__label">
                Ingredients <span className="notes-view__count">{data.ingredients.length}</span>
              </h4>
              <ul className="notes-view__ingredients t-body">
                {data.ingredients.map((i) => (
                  <li key={i.id}>{i.text}</li>
                ))}
              </ul>
              <p className="t-footer notes-view__hint">Check these off on your Shopping List.</p>
            </section>
          )}

          {!!data.item.spices?.length && (
            <section className="notes-view__section">
              <h4 className="t-label-section notes-view__label">Spices</h4>
              <p className="t-body">{spiceLine(data.item.spices)}</p>
            </section>
          )}

          {!isRichTextEmpty(data.item.notes) && (
            <section className="notes-view__section">
              <h4 className="t-label-section notes-view__label">Notes</h4>
              <RichTextView value={data.item.notes!} />
            </section>
          )}

          {!data.item.recipeUrl && data.ingredients.length === 0 && !data.item.spices?.length && isRichTextEmpty(data.item.notes) && (
            <p className="t-caption notes-view__empty">No notes, ingredients or recipe link yet. Tap Edit to add them.</p>
          )}
        </div>
      )}
    </Sheet>
  );
}
