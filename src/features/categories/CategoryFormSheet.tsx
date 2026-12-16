import { useMemo, useState } from 'react';
import { createCategory, deleteCategory, updateCategory } from '../../data/categories';
import { useCatalog } from '../../data/hooks';
import type { Category } from '../../data/types';
import { CATEGORY_COLORS, suggestColor, type CategoryColorKey } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { CategoryHeaderPreview, CategoryPill, ColorPicker, DangerButton, DinnerBrandColor, Field, TextInput } from '../../ui/controls';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { useUndo } from '../../ui/undoContext';
import './category-form.css';

/**
 * New / Edit Category sheet (SPEC 5.10): name, 20 colors, light + dark preview, Delete.
 * Deleting a category with items asks whether to move them or delete them.
 */
export function CategoryFormSheet({
  category,
  onClose,
  onDeleted,
  onCreated,
}: {
  category?: Category;
  onClose: () => void;
  onDeleted?: () => void;
  /** New category only: called with it once saved (New Item selects it). */
  onCreated?: (category: Category) => void;
}) {
  const catalog = useCatalog();
  const undo = useUndo();
  const [name, setName] = useState(category?.name ?? '');
  const [colorKey, setColorKey] = useState<CategoryColorKey | undefined>(category?.colorKey);
  const [deleting, setDeleting] = useState(false);
  const [moveTo, setMoveTo] = useState<string>();

  const color = colorKey ?? (catalog ? suggestColor(catalog.categories) : 'slate');
  // Dinner always has the brand color (render-time; the stored color is left as it was).
  const colorOf = useCategoryColor();
  const shown = colorOf({ colorKey: color, isDinner: category?.isDinner });
  const brandDinner = shown !== color;
  const itemCount = category ? (catalog?.itemsByCategory.get(category.id)?.length ?? 0) : 0;
  const others = useMemo(() => catalog?.categories.filter((c) => c.id !== category?.id) ?? [], [catalog, category]);
  const nameOk = name.trim().length > 0;
  const plural = itemCount === 1 ? 'item' : 'items';

  async function save() {
    if (!nameOk) return;
    if (category) await updateCategory(category.id, { name, colorKey: color });
    else onCreated?.(await createCategory(name, color));
    onClose();
  }

  async function remove(options: { moveTo?: string }) {
    if (!category) return;
    const target = others.find((c) => c.id === options.moveTo);
    const message = target ? `Deleted ${category.name}, moved its ${plural} to ${target.name}` : `Deleted ${category.name}`;
    await undo.run(message, () => deleteCategory(category.id, options));
    onClose();
    onDeleted?.();
  }

  if (deleting && category) {
    return (
      <Sheet title={`Delete ${category.name}`} onClose={onClose} leading={<BackButton onClick={() => setDeleting(false)} />}>
        <div className="cat-form">
          <p className="t-body">
            {category.name} has {itemCount} {plural}. Move {itemCount === 1 ? 'it' : 'them'} to another category, or delete{' '}
            {itemCount === 1 ? 'it' : 'them'} too.
          </p>
          <Field label={`Move ${itemCount} ${plural} to`}>
            <div className="cat-pills">
              {others.map((c) => (
                <CategoryPill key={c.id} category={c} selected={moveTo === c.id} onSelect={() => setMoveTo(c.id)} />
              ))}
            </div>
          </Field>
          <button type="button" className="primary-button t-nav-title" disabled={!moveTo} onClick={() => remove({ moveTo })}>
            Move and delete {category.name}
          </button>
          <DangerButton onClick={() => remove({})}>
            Delete {category.name} and its {itemCount} {plural}
          </DangerButton>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={category ? 'Edit Category' : 'New Category'}
      onClose={onClose}
      trailing={
        <SheetAction onClick={save} disabled={!nameOk}>
          Done
        </SheetAction>
      }
    >
      <div className="cat-form">
        <Field label="Name" htmlFor="category-name">
          <TextInput id="category-name" value={name} onChange={setName} placeholder="Lunch, Snacks, Drinks…" autoFocus={!category} onEnter={save} />
        </Field>
        {brandDinner ? (
          <Field label="Color">
            <DinnerBrandColor />
          </Field>
        ) : (
          <Field label="Color" aside={<span className="t-caption-strong cat-form__color-name">{CATEGORY_COLORS[color].name}</span>}>
            <ColorPicker value={color} onChange={setColorKey} />
          </Field>
        )}
        <Field label="Preview">
          <div className="cat-form__previews">
            <CategoryHeaderPreview name={name.trim()} colorKey={shown} mode="light" />
            <CategoryHeaderPreview name={name.trim()} colorKey={shown} mode="dark" />
          </div>
        </Field>
        {category &&
          (category.isDinner ? (
            <p className="cat-form__footer t-footer">
              Dinner can be renamed, but it can’t be deleted.
            </p>
          ) : (
            <div className="cat-form__delete">
              <DangerButton onClick={() => (itemCount ? setDeleting(true) : remove({}))}>Delete Category</DangerButton>
              {itemCount > 0 && (
                <p className="cat-form__footer t-footer">
                  You’ll choose whether to move its {itemCount} {plural} or delete them.
                </p>
              )}
            </div>
          ))}
      </div>
    </Sheet>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="sheet__nav-button t-nav-action" onClick={onClick}>
      Back
    </button>
  );
}
