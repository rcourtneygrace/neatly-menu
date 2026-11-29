import { useRef, useState, type ReactNode } from 'react';
import './swipe-row.css';

const ACTION_WIDTH = 88;

/**
 * Row with a swipe-left action (SPEC 5.1.1 / 5.1.3). The action is also a real button
 * that screen readers and keyboards reach, so swiping is never the only way.
 */
export function SwipeRow({
  children,
  actionLabel,
  actionA11yLabel,
  onAction,
  className,
}: {
  children: ReactNode;
  actionLabel: string;
  actionA11yLabel: string;
  onAction: () => void;
  className?: string;
}) {
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; base: number; locked?: 'x' | 'y' } | null>(null);
  const moved = useRef(false);
  const latest = useRef(0);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, base: open ? -ACTION_WIDTH : 0 };
    moved.current = false;
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      d.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.locked === 'x') {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDragging(true);
      }
    }
    if (d.locked !== 'x') return;
    moved.current = true;
    latest.current = Math.max(-ACTION_WIDTH * 1.3, Math.min(0, d.base + dx));
    setOffset(latest.current);
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d || d.locked !== 'x') return;
    const shouldOpen = latest.current < -ACTION_WIDTH / 2;
    setOpen(shouldOpen);
    setOffset(shouldOpen ? -ACTION_WIDTH : 0);
  }

  return (
    <div className={`swipe-row${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="swipe-row__action t-caption-strong"
        aria-label={actionA11yLabel}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        onClick={() => {
          setOpen(false);
          setOffset(0);
          onAction();
        }}
      >
        {actionLabel}
      </button>
      <div
        className={`swipe-row__content${dragging ? '' : ' swipe-row__content--settle'}`}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          // A swipe (or a tap while open) doesn't open the row.
          if (moved.current || open) {
            e.stopPropagation();
            e.preventDefault();
            moved.current = false;
            if (open) {
              setOpen(false);
              setOffset(0);
            }
          }
        }}
      >
        {children}
      </div>
      <button type="button" className="visually-hidden" onClick={onAction}>
        {actionA11yLabel}
      </button>
    </div>
  );
}
