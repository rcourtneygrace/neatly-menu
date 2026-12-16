import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './sheet.css';

interface SheetProps {
  onClose: () => void;
  /** Visible title in the nav bar. */
  title: string;
  /** Left nav button (default Cancel). Pass null for none. */
  leading?: ReactNode | null;
  /** Right nav button (Save, Done, Add). */
  trailing?: ReactNode;
  /** Buttons that stay at the bottom while the content scrolls. */
  footer?: ReactNode;
  /** Keeps the title for screen readers but hides it (the item card shows the name large instead). */
  titleHidden?: boolean;
  /** Full height, so screens inside it don't make it jump (New Item / Edit Item). */
  tall?: boolean;
  /** No nav bar: just the grabber (the content has its own title and buttons; Prep List counts). */
  bare?: boolean;
  /**
   * A screen inside the sheet (e.g. New Item › Ingredients). Changing it swaps the content with a slide:
   * 'push' comes in from the right, 'pop' from the left.
   */
  screen?: { key: string; motion?: 'push' | 'pop' };
  children: ReactNode;
}

/**
 * Bottom sheet (SPEC 5: grabber; dismiss by Cancel, swipe down, or tapping the dimmed area).
 * Rendered while open; unmount to close.
 */
export function Sheet({ onClose, title, leading, trailing, footer, titleHidden, tall, bare, screen, children }: SheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);

  // The latest onClose, so the effect below runs once: re-running it on every redraw would pull focus
  // out of the field being typed in.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    // Focus the sheet, unless a field inside it already took focus (autoFocus).
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  // A new screen: if nothing on it took focus (autoFocus), focus the sheet so VoiceOver reads the new title.
  const screenKey = screen?.key;
  const firstScreen = useRef(true);
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    if (!panel.current?.contains(document.activeElement) || document.activeElement === document.body) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [screenKey]);

  // Swipe down on the grabber / nav bar to close.
  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    drag.current = { startY: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current || !panel.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.startY);
    panel.current.style.transform = `translateY(${drag.current.dy}px)`;
  }
  function onPointerUp() {
    if (!drag.current || !panel.current) return;
    const { dy } = drag.current;
    drag.current = null;
    if (dy > 90) onClose();
    else panel.current.style.transform = '';
  }

  // Drawn on <body>, outside the scrolling page: iPhone Safari keeps anything fixed inside a
  // scroll area under the tab bar, whatever its z-index.
  return createPortal(
    <div className="sheet-layer" role="presentation">
      <div className="sheet-scrim" onClick={onClose} aria-hidden />
      <div ref={panel} className={`sheet${tall ? ' sheet--tall' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div
          className="sheet__top"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="sheet__grabber" aria-hidden />
          {bare && (
            <h2 id={titleId} className="visually-hidden">
              {title}
            </h2>
          )}
          <div className="sheet__nav" hidden={bare}>
            <div className="sheet__nav-side">
              {leading === undefined ? (
                <button type="button" className="sheet__nav-button t-nav-action" onClick={onClose}>
                  Cancel
                </button>
              ) : (
                leading
              )}
            </div>
            <h2 id={bare ? undefined : titleId} className={`sheet__title t-nav-title${titleHidden ? ' sheet__title--hidden' : ''}`}>
              {title}
            </h2>
            <div className="sheet__nav-side sheet__nav-side--end">{trailing}</div>
          </div>
        </div>
        <div
          key={screenKey}
          className={`sheet__body${footer ? ' sheet__body--with-footer' : ''}${screen?.motion ? ` sheet__body--${screen.motion}` : ''}`}
        >
          {children}
        </div>
        {footer && <div className="sheet__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Bold nav action (Save, Done, Add). */
export function SheetAction({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="sheet__nav-button sheet__nav-button--strong t-nav-action-strong" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
