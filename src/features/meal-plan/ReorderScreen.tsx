import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { reorderCategories } from '../../data/categories';
import { useCatalog } from '../../data/hooks';
import { useSettings } from '../../data/settings';
import type { Category } from '../../data/types';
import { categoryClass } from '../../domain/categoryColors';
import { useCategoryColor } from '../../ui/useCategoryColor';
import { Icon, Wordmark } from '../../ui';
import { Pill } from '../../ui/controls';
import './reorder.css';

const plural = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

/** Reorder categories (SPEC 5.8). Dinner is locked first. Saved on every drop. */
export function ReorderScreen() {
  const colorOf = useCategoryColor();
  const catalog = useCatalog();
  const settings = useSettings();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Category[] | null>(null);
  const [dragging, setDragging] = useState<{ id: string; offset: number } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const drag = useRef<{ id: string; startY: number; startIndex: number; rowHeight: number } | null>(null);

  const locked = catalog?.categories.find((c) => c.isDinner);

  useEffect(() => {
    if (catalog && !drag.current) setOrder(catalog.categories.filter((c) => c.id !== locked?.id));
  }, [catalog, locked]);

  if (!catalog || !settings || !order) return <main className="screen" />;

  async function save(next: Category[]) {
    setOrder(next);
    await reorderCategories([...(locked ? [locked.id] : []), ...next.map((c) => c.id)]);
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= order!.length) return;
    const next = [...order!];
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    void save(next);
    setAnnouncement(`${row.name} moved to position ${target + 1 + (locked ? 1 : 0)}`);
  }

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    const row = e.currentTarget.closest('li');
    if (!row) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, startY: e.clientY, startIndex: order!.findIndex((c) => c.id === id), rowHeight: row.offsetHeight + 8 };
    setDragging({ id, offset: 0 });
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    const current = order!.findIndex((c) => c.id === d.id);
    const wanted = Math.max(0, Math.min(order!.length - 1, d.startIndex + Math.round(dy / d.rowHeight)));
    if (wanted !== current) {
      const next = [...order!];
      const [row] = next.splice(current, 1);
      next.splice(wanted, 0, row);
      setOrder(next);
    }
    setDragging({ id: d.id, offset: dy - (wanted - d.startIndex) * d.rowHeight });
  }

  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    setDragging(null);
    void save(order!);
  }

  return (
    <main className="screen reorder">
      <header className="reorder__header">
        <Wordmark />
        <div className="reorder__title-row">
          <h1 className="t-title-screen">Meal Plan</h1>
          <Pill variant="filled" onClick={() => navigate('/meal-plan')}>
            Done
          </Pill>
        </div>
        <p className="reorder__subtitle t-caption">
          {locked
            ? `${locked.name} always stays first. Drag the rest to set their order on Meal Plan and This Week.`
            : 'Drag to set the order on Meal Plan and This Week.'}
        </p>
      </header>

      <ol className="reorder__list">
        {locked && (
          <li className={`reorder-row reorder-row--locked ${categoryClass(colorOf(locked))}`}>
            <span className="reorder-row__name">{locked.name}</span>
            <span className="t-caption reorder-row__meta">Always first</span>
          </li>
        )}
        {order.map((c, i) => (
          <li
            key={c.id}
            className={`reorder-row ${categoryClass(colorOf(c))}${dragging?.id === c.id ? ' reorder-row--dragging' : ''}`}
            style={dragging?.id === c.id ? { transform: `translateY(${dragging.offset}px)` } : undefined}
          >
            <span className="reorder-row__name">{c.name}</span>
            <span className="t-caption reorder-row__meta">{plural(catalog.itemsByCategory.get(c.id)?.length ?? 0)}</span>
            <button type="button" className="visually-hidden" onClick={() => move(i, -1)} disabled={i === 0}>
              Move {c.name} up
            </button>
            <button type="button" className="visually-hidden" onClick={() => move(i, 1)} disabled={i === order.length - 1}>
              Move {c.name} down
            </button>
            <button
              type="button"
              className="reorder-row__handle"
              aria-hidden
              tabIndex={-1}
              onPointerDown={(e) => onPointerDown(e, c.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <Icon name="drag" size={20} />
            </button>
          </li>
        ))}
      </ol>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </main>
  );
}
