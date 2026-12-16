import { useEffect, useId, useRef, useState } from 'react';
import type { Category } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { Icon } from '../../ui/Icon';
import { useCategoryColor } from '../../ui/useCategoryColor';

/**
 * Category field on New Item / Edit Item (SPEC 5.9): a dropdown with each category's color,
 * a check on the selected one, and "+ New category" at the bottom.
 * The menu opens 6pt under the field, inside the sheet.
 */
export function CategoryDropdown({
  categories,
  value,
  onChange,
  onNewCategory,
}: {
  categories: Category[];
  value?: string;
  onChange: (id: string) => void;
  onNewCategory: () => void;
}) {
  const colorOf = useCategoryColor();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const menuId = useId();
  const selected = categories.find((c) => c.id === value);

  useEffect(() => {
    if (!open) return;
    // Show the whole menu, and focus the selected option for keyboards and VoiceOver.
    menu.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    menu.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function pick(id: string) {
    onChange(id);
    close();
  }

  function onMenuKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      // Close only the menu, not the sheet.
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      close();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...(menu.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }
  }

  return (
    <div className="cat-dropdown" ref={wrap}>
      <span id={labelId} className="field__label t-label-section">
        Category
      </span>
      <button
        ref={button}
        type="button"
        className={`cat-dropdown__field${open ? ' cat-dropdown__field--open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Category, ${selected?.name ?? 'none'}`}
        onClick={() => setOpen((o) => !o)}
      >
        {selected && <span className={`cat-dropdown__swatch ${categoryClass(colorOf(selected))}`} aria-hidden />}
        <span className="cat-dropdown__name t-body-item">{selected?.name ?? 'Choose a category'}</span>
        <Icon name="chevron-down" size={18} className="cat-dropdown__chevron" />
      </button>
      {open && (
        <div ref={menu} id={menuId} className="cat-dropdown__menu" role="listbox" aria-labelledby={labelId} onKeyDown={onMenuKey}>
          {categories.map((c) => {
            const on = c.id === value;
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={on}
                className={`cat-dropdown__option t-body${on ? ' cat-dropdown__option--on' : ''}`}
                onClick={() => pick(c.id)}
              >
                <span className={`cat-dropdown__swatch ${categoryClass(colorOf(c))}`} aria-hidden />
                <span className="cat-dropdown__name">{c.name}</span>
                {on && <Icon name="check" size={16} className="cat-dropdown__check" />}
              </button>
            );
          })}
          <div className="cat-dropdown__divider" aria-hidden />
          <button
            type="button"
            className="cat-dropdown__option cat-dropdown__new t-body"
            onClick={() => {
              setOpen(false);
              onNewCategory();
            }}
          >
            <Icon name="plus" size={14} />
            New category
          </button>
        </div>
      )}
    </div>
  );
}
