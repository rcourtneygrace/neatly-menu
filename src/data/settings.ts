import { useLiveQuery } from 'dexie-react-hooks';
import { planFromNames } from '../domain/prepPlan';
import { DEFAULT_PREP, DEFAULT_SPICES } from '../domain/spices';
import { currentWeekKey } from '../domain/week';
import { db } from './db';
import type { DeviceSettings, Household, Settings } from './types';

export const DEFAULT_HOUSEHOLD_NAME = 'My household';

export function defaultDeviceSettings(now = Date.now()): DeviceSettings {
  return {
    id: 'app',
    appearance: 'system',
    lastResetAt: now,
    reminderEnabled: false,
    reminderWeekday: 6, // the day before the reset day
    reminderTime: '09:00',
    hideCheckedOnShoppingList: false,
  };
}

export function defaultHousehold(): Household {
  return { id: 'household', name: DEFAULT_HOUSEHOLD_NAME, weeklyDinnerPlanner: true, recipeAmounts: false, resetWeekday: 0, resetTime: '00:00', spices: [...DEFAULT_SPICES], tags: [], prepEnabled: false, prepResetWeekday: 0, prepPlan: planFromNames(DEFAULT_PREP) };
}

function merge(device: DeviceSettings, household: Household): Settings {
  const { id: _d, ...d } = device;
  const { id: _h, name, ...h } = household;
  void _d;
  void _h;
  return { ...d, ...h, householdName: name };
}

export async function getSettings(): Promise<Settings> {
  const [device, household] = await Promise.all([db.settings.get('app'), db.household.get('household')]);
  return merge({ ...defaultDeviceSettings(), ...device }, { ...defaultHousehold(), ...household, spices: household?.spices ?? [...DEFAULT_SPICES], tags: household?.tags ?? [], prepPlan: household?.prepPlan ?? planFromNames(DEFAULT_PREP) });
}

const HOUSEHOLD_KEYS = ['weeklyDinnerPlanner', 'recipeAmounts', 'resetWeekday', 'resetTime', 'spices', 'tags', 'prepEnabled', 'prepResetWeekday', 'prepPlan', 'prepThisWeek'] as const;

/** Saves changes: household settings go to the shared household, the rest stay on this phone. */
export async function updateSettings(changes: Partial<Settings>): Promise<void> {
  const shared: Partial<Household> = {};
  const own: Partial<DeviceSettings> = {};
  for (const [k, v] of Object.entries(changes)) {
    if (k === 'householdName') shared.name = String(v).trim() || DEFAULT_HOUSEHOLD_NAME;
    else if ((HOUSEHOLD_KEYS as readonly string[]).includes(k)) (shared as Record<string, unknown>)[k] = v;
    else (own as Record<string, unknown>)[k] = v;
  }
  await db.transaction('rw', db.settings, db.household, async () => {
    if (Object.keys(own).length) {
      await db.settings.put({ ...defaultDeviceSettings(), ...(await db.settings.get('app')), ...own });
    }
    if (Object.keys(shared).length) {
      await db.household.put({ ...defaultHousehold(), ...(await db.household.get('household')), ...shared });
    }
  });
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings);
}

/** Key of the week we are in now. */
export async function getCurrentWeek(now = new Date()): Promise<string> {
  const s = await getSettings();
  return currentWeekKey(now, s.resetWeekday, s.resetTime);
}
