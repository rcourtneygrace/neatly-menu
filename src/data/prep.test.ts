import { beforeEach, describe, expect, it } from 'vitest';
import { createCategory } from './categories';
import { db } from './db';
import { createItem } from './items';
import { checkOffPrep, setOnHand, setPrepAmount, uncheckAllPrep } from './prep';
import { runResetIfDue } from './reset';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { resetDb } from './testUtils';
import { addPick, setNight } from './week';

const LAST_WEEK = '2026-11-29T00:00';
const THIS_WEEK = '2026-12-06T00:00';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
  await updateSettings({ lastResetAt: new Date(2026, 10, 29, 0, 0).getTime(), resetWeekday: 0, resetTime: '00:00' });
});

describe('Prep List data', () => {
  it('saves what was made beyond this week for next week, and uses up stock', async () => {
    const dinner = (await db.categories.filter((c) => c.isDinner).first())!.id;
    const tacos = await createItem({ name: 'Tacos', categoryId: dinner, prep: ['Shredded chicken', 'Cooked rice'] });
    const fajitas = await createItem({ name: 'Fajitas', categoryId: dinner, prep: ['Shredded chicken'] });
    await setNight(LAST_WEEK, 1, tacos.id);
    await setNight(LAST_WEEK, 2, fajitas.id);
    await setOnHand('Cooked rice', 3);
    await setPrepAmount(LAST_WEEK, 'Shredded chicken', 8);
    await checkOffPrep(LAST_WEEK, 'Shredded chicken', 8);

    expect(await runResetIfDue(new Date(2026, 11, 6, 7, 0))).toBe(true);
    const s = await getSettings();
    expect(s.prepStock).toEqual({ 'Shredded chicken': 6, 'Cooked rice': 2 });
  });

  it('keeps check-offs per week and clears them with Uncheck all', async () => {
    await checkOffPrep(THIS_WEEK, 'Salad bags', 5);
    expect((await getSettings()).prepWeek).toEqual({ weekStart: THIS_WEEK, made: { 'Salad bags': 5 }, amounts: {} });
    await uncheckAllPrep(THIS_WEEK);
    expect((await getSettings()).prepWeek?.made).toEqual({});
    // A new week starts fresh.
    await checkOffPrep('2026-12-13T00:00', 'Quinoa', 1);
    expect((await getSettings()).prepWeek).toEqual({ weekStart: '2026-12-13T00:00', made: { Quinoa: 1 }, amounts: {} });
  });

  it('Ran out removes the count', async () => {
    await setOnHand('Quinoa', 4);
    await setOnHand('Quinoa', 0);
    expect((await getSettings()).prepStock).toEqual({});
  });

  it('counts picks in any category: two lunches use two salad bags', async () => {
    const lunch = (await createCategory('Lunch', 'amber')).id;
    const salad = await createItem({ name: 'Salad lunch', categoryId: lunch, prep: ['Salad bags'] });
    const wrap = await createItem({ name: 'Wrap lunch', categoryId: lunch, prep: ['Salad bags'] });
    await addPick(LAST_WEEK, salad.id);
    await addPick(LAST_WEEK, wrap.id);
    await setOnHand('Salad bags', 5);
    expect(await runResetIfDue(new Date(2026, 11, 6, 7, 0))).toBe(true);
    expect((await getSettings()).prepStock).toEqual({ 'Salad bags': 3 });
  });
});
