import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { restoreSnapshot, takeSnapshot, type Snapshot } from '../data/undo';
import { UndoContext } from './undoContext';
import './undo.css';

const SHOW_MS = 5000;

export function UndoProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<{ id: number; message: string; snapshot: Snapshot } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const nextId = useRef(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setEntry(null);
  }, []);

  const run = useCallback(
    async <T,>(message: string, action: () => Promise<T>): Promise<T> => {
      const snapshot = await takeSnapshot();
      const result = await action();
      window.clearTimeout(timer.current);
      const id = ++nextId.current;
      setEntry({ id, message, snapshot });
      timer.current = window.setTimeout(() => setEntry((e) => (e?.id === id ? null : e)), SHOW_MS);
      return result;
    },
    [],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function undo() {
    if (!entry) return;
    const { snapshot } = entry;
    dismiss();
    await restoreSnapshot(snapshot);
  }

  return (
    <UndoContext.Provider value={{ run }}>
      {children}
      <div className="undo-region" aria-live="polite">
        {entry && (
          <div className="undo-banner" key={entry.id}>
            <p className="undo-banner__message t-body">{entry.message}</p>
            <button type="button" className="undo-banner__action" onClick={undo}>
              Undo
            </button>
          </div>
        )}
      </div>
    </UndoContext.Provider>
  );
}
