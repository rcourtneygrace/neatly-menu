import { useLiveQuery } from 'dexie-react-hooks';
import { currentWeekKey } from '../domain/week';
import { db } from './db';
import type { Settings } from './types';

export function defaultSettings(now = Date.now()): Settings {
  return {
    id: 'app',
    appearance: 'system',
    weeklyDinnerPlanner: true,
    resetWeekday: 0,
    resetTime: '00:00',
    lastResetAt: now,
    reminderEnabled: false,
    reminderWeekday: 6, // the day before the reset day
    reminderTime: '09:00',
    showNotesOnThisWeek: false,
    hideCheckedOnShoppingList: false,
  };
}

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('app')) ?? defaultSettings();
}

export async function updateSettings(changes: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...changes });
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(() => db.settings.get('app'));
}

/** Key of the week we are in now. */
export async function getCurrentWeek(now = new Date()): Promise<string> {
  const s = await getSettings();
  return currentWeekKey(now, s.resetWeekday, s.resetTime);
}
