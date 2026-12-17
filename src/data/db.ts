import Dexie, { type EntityTable } from 'dexie';
import { planFromNames, type PrepPlanItem } from '../domain/prepPlan';
import { DEFAULT_PREP, OLD_SEASON_TAGS } from '../domain/spices';
import { installOutbox, markRemote, type OutboxEntry } from './outbox';
import type { Category, DeviceSettings, Household, Ingredient, Item, NightNote, WeeklyPick } from './types';

export class MenuDB extends Dexie {
  categories!: EntityTable<Category, 'id'>;
  items!: EntityTable<Item, 'id'>;
  ingredients!: EntityTable<Ingredient, 'id'>;
  picks!: EntityTable<WeeklyPick, 'id'>;
  nightNotes!: EntityTable<NightNote, 'id'>;
  /** This phone's own settings (one row, "app"). Not synced. */
  settings!: EntityTable<DeviceSettings, 'id'>;
  /** The household's shared settings (one row, "household"). Synced. */
  household!: EntityTable<Household, 'id'>;
  /** Sync bookkeeping: rows changed on this phone and not yet sent, and the sync state. */
  syncOutbox!: EntityTable<OutboxEntry, 'key'>;
  syncMeta!: EntityTable<{ key: string; value: unknown }, 'key'>;

  constructor(name = 'neatly-menu') {
    super(name);
    // Only indexed fields are listed. Add new versions below; never edit a shipped one.
    this.version(1).stores({
      categories: 'id, sortOrder',
      items: 'id, categoryId, isOneOff',
      ingredients: 'id, itemId, [itemId+sortOrder]',
      picks: 'id, itemId, weekStart, &[weekStart+itemId]',
      nightNotes: 'id, weekStart, &[weekStart+night]',
      settings: 'id',
    });
    // v2: household sharing. Planner and reset schedule move from this phone's settings to the shared household.
    this.version(2)
      .stores({ household: 'id', syncOutbox: 'key', syncMeta: 'key' })
      .upgrade(async (tx) => {
        markRemote(tx); // moving data around isn't a change to send anywhere
        const old = (await tx.table('settings').get('app')) as Record<string, unknown> | undefined;
        if (old) {
          await tx.table('household').put({
            id: 'household',
            name: 'My household',
            weeklyDinnerPlanner: old.weeklyDinnerPlanner ?? true,
            resetWeekday: old.resetWeekday ?? 0,
            resetTime: old.resetTime ?? '00:00',
          });
          const { weeklyDinnerPlanner: _p, resetWeekday: _w, resetTime: _t, showNotesOnThisWeek: _n, ...rest } = old;
          void _p;
          void _w;
          void _t;
          void _n;
          await tx.table('settings').put(rest);
        }
      });
    // v3: tags start empty (owner request 2026-12-07). Drop the four seasons a household got by default,
    // unless a dish already uses one of them.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        markRemote(tx); // every phone does the same, so there's nothing to send
        const household = (await tx.table('household').get('household')) as { tags?: string[] } | undefined;
        if (household?.tags?.join() !== OLD_SEASON_TAGS.join()) return;
        const used = await tx
          .table('items')
          .filter((i: { tags?: string[] }) => !!i.tags?.length)
          .count();
        if (!used) await tx.table('household').update('household', { tags: [] });
      });
    // v4: extras on a dinner (sides, snacks…, owner request 2026-12-14). An extra is a pick with `withPickId`, so the
    // same item can be picked more than once a week: [weekStart+itemId] is no longer unique.
    this.version(4).stores({ picks: 'id, itemId, weekStart, [weekStart+itemId], withPickId' });
    // v5: Prep v3 (owner request 2026-12-17). Prep no longer lives on items: every prep name stored so far
    // (the household's Prep ahead list and names picked on dishes) moves into the Prep plan, then the old
    // fields go (item.prep, prep counts and the old week's check-offs). Ids come from the names, so every
    // phone ends up with the same plan.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        markRemote(tx); // every phone does the same, so there's nothing to send
        type OldHousehold = { prep?: string[]; prepStock?: unknown; prepWeek?: unknown; prepPlan?: PrepPlanItem[] };
        const household = (await tx.table('household').get('household')) as OldHousehold | undefined;
        const onItems: string[] = [];
        await tx
          .table('items')
          .filter((i: { prep?: string[] }) => 'prep' in i)
          .modify((i: { prep?: string[] }) => {
            onItems.push(...(i.prep ?? []));
            delete i.prep;
          });
        if (household) {
          const { prep, prepStock: _s, prepWeek: _w, ...rest } = household;
          void _s;
          void _w;
          const plan = rest.prepPlan ?? planFromNames([...(prep ?? DEFAULT_PREP), ...onItems]);
          await tx.table('household').put({ ...rest, prepPlan: plan });
        }
        const device = (await tx.table('settings').get('app')) as { hideDoneOnPrepList?: boolean } | undefined;
        if (device && 'hideDoneOnPrepList' in device) {
          delete device.hideDoneOnPrepList;
          await tx.table('settings').put(device);
        }
      });
    installOutbox(this);
  }
}

export const db = new MenuDB();

export function newId(): string {
  return crypto.randomUUID();
}
