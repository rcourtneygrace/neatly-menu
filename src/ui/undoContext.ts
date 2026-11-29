import { createContext, useContext } from 'react';

export interface UndoApi {
  /** Runs an action that can be undone, then shows the banner with `message`. */
  run<T>(message: string, action: () => Promise<T>): Promise<T>;
}

export const UndoContext = createContext<UndoApi | null>(null);

export function useUndo(): UndoApi {
  const api = useContext(UndoContext);
  if (!api) throw new Error('useUndo needs <UndoProvider>');
  return api;
}
