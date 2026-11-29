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

/** Light / Dark / System (SPEC 5.10): sets color-scheme on <html>, which every color token follows. */
export function useAppearance(appearance: Appearance | undefined) {
  useEffect(() => {
    const value = appearance === 'light' ? 'light' : appearance === 'dark' ? 'dark' : 'light dark';
    document.documentElement.style.colorScheme = value;
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      if (appearance === 'light') meta.content = '#ffffff';
      else if (appearance === 'dark') meta.content = '#0f172a';
      else meta.content = meta.media.includes('dark') ? '#0f172a' : '#ffffff';
    }
  }, [appearance]);
}
