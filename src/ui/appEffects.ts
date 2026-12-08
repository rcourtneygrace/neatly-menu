import { useEffect } from 'react';
import { runResetIfDue } from '../data/reset';
import type { Appearance } from '../data/types';

/** Weekly reset check (SPEC 6.1): on launch, on every return to the app, and once a minute while open. */
export function useWeeklyReset() {
  useEffect(() => {
    const check = () => void runResetIfDue().catch((err) => console.error('Reset failed', err));
    check();
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);
}

/**
 * Light / Dark / System (SPEC 5.10): sets <html data-theme="light|dark">, which tokens.css follows;
 * System removes it so the phone's dark mode decides.
 */
export function useAppearance(appearance: Appearance | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    if (appearance === 'light' || appearance === 'dark') root.dataset.theme = appearance;
    else delete root.dataset.theme;
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      if (appearance === 'light') meta.content = '#ffffff';
      else if (appearance === 'dark') meta.content = '#1c1e1b';
      else meta.content = meta.media.includes('dark') ? '#1c1e1b' : '#ffffff';
    }
  }, [appearance]);
}
