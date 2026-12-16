import { useEffect } from 'react';
import { useCatalog, useItem } from '../../data/hooks';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { recipeDomain, recipeHref } from '../../domain/recipe';
import { isRichTextEmpty } from '../../domain/richText';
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

/**
 * Item card (SPEC 5.9): Edit · Done; the name, category, On This Week and tags; Open Recipe;
 * then an Ingredients card (with spices), a Prep ahead card and a Notes card. Empty cards are left out.
 */
export function NotesSheet({ itemId, onClose, onEdit }: { itemId: string; onClose: () => void; onEdit: () => void }) {
  const colorOf = useCategoryColor();
  const data = useItem(itemId);
  const catalog = useCatalog();
  // The item was deleted (e.g. from Edit Item): close.
  useEffect(() => {
    if (data === null) onClose();
  }, [data, onClose]);
  const picked = catalog?.picksByItem.has(itemId);
  const spices = data?.item.spices ?? [];
  const tags = data?.item.tags ?? [];
  const prep = data?.item.prep ?? [];
  const hasNotes = !!data && !isRichTextEmpty(data.item.notes);
  const hasIngredients = !!data && (data.ingredients.length > 0 || spices.length > 0);

  return (
    <Sheet
      title={data?.item.name ?? 'Item'}
      titleHidden
      onClose={onClose}
      leading={
        <button type="button" className="sheet__nav-button t-nav-action" onClick={onEdit}>
          Edit
        </button>
      }
      trailing={<SheetAction onClick={onClose}>Done</SheetAction>}
    >
      {data && (
        <div className="item-card">
          <div className="item-card__head">
            <h3 className="t-title-sheet-item">{data.item.name}</h3>
            <div className="item-card__meta">
              {data.category && (
                <span className={`item-card__cat t-caption-strong ${categoryClass(colorOf(data.category))}`}>{data.category.name}</span>
              )}
              {picked && (
                <span className="item-card__picked t-caption">
                  <Icon name="calendar" size={16} />
                  On This Week
                </span>
              )}
              {tags.map((t) => (
                <span key={t} className="item-card__tag t-footer">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {data.item.recipeUrl && <OpenRecipeButton url={data.item.recipeUrl} />}

          {hasIngredients && (
            <section className="item-card__card" aria-labelledby="item-card-ingredients">
              <h4 id="item-card-ingredients" className="item-card__heading">
                <span className="t-heading-detail">Ingredients</span>
                {data.ingredients.length > 0 && <span className="t-caption item-card__count">{data.ingredients.length}</span>}
              </h4>
              {data.ingredients.length > 0 && (
                <ul className="item-card__list t-body">
                  {data.ingredients.map((i) => (
                    <li key={i.id}>{i.text}</li>
                  ))}
                </ul>
              )}
              {spices.length > 0 && (
                <>
                  {data.ingredients.length > 0 && <div className="item-card__divider" aria-hidden />}
                  <h5 className="t-label-section item-card__label">Spices</h5>
                  <ul className="item-card__spices" aria-label="Spices">
                    {spices.map((s) => (
                      <li key={s} className="item-card__spice t-caption">
                        {s}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="t-footer item-card__hint">Check these off on your Shopping List.</p>
            </section>
          )}

          {prep.length > 0 && (
            <section className="item-card__card" aria-labelledby="item-card-prep">
              <h4 id="item-card-prep" className="item-card__heading">
                <span className="t-heading-detail">Prep ahead</span>
              </h4>
              <ul className="item-card__spices" aria-label="Prep ahead">
                {prep.map((p) => (
                  <li key={p} className="item-card__spice t-caption">
                    {p}
                  </li>
                ))}
              </ul>
              <p className="t-footer item-card__hint">Added to your Prep List the weeks this is planned.</p>
            </section>
          )}

          {hasNotes && (
            <section className="item-card__card" aria-labelledby="item-card-notes">
              <h4 id="item-card-notes" className="item-card__heading">
                <span className="t-heading-detail">Notes</span>
              </h4>
              <RichTextView value={data.item.notes!} />
            </section>
          )}

          {!data.item.recipeUrl && !hasIngredients && !prep.length && !hasNotes && (
            <p className="t-caption item-card__empty">No recipe link, ingredients or notes yet. Tap Edit to add them.</p>
          )}
        </div>
      )}
    </Sheet>
  );
}
