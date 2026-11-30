import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { deleteFromHistory, moveToHistory, saveFromHistory } from './history';
import { createItem } from './items';
import { ensureSeeded } from './seed';
import { resetDb } from './testUtils';
import { addPick } from './week';

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
});

async function dinner() {
  return (await db.categories.filter((c) => c.isDinner).first())!.id;
}

describe('Meal History', () => {
  it('removing a Meal Plan item keeps it (with ingredients) in history and takes it off This Week', async () => {
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner(), ingredients: ['Limes'] });
    await addPick('2026-12-06T00:00', tacos.id);
    await moveToHistory(tacos.id);
    const item = (await db.items.get(tacos.id))!;
    expect(item.isOneOff).toBe(true);
    expect(item.removedAt).toBeGreaterThan(0);
    expect(await db.ingredients.count()).toBe(1);
    expect(await db.picks.count()).toBe(0);
  });

  it('saving puts it back on the Meal Plan and removes older copies', async () => {
    const d = await dinner();
    const old = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil'] });
    const latest = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil', 'Limes'] });
    await moveToHistory(latest.id);
    await saveFromHistory(latest.id, [old.id]);
    const item = (await db.items.get(latest.id))!;
    expect(item.isOneOff).toBe(false);
    expect(item.removedAt).toBeUndefined();
    expect(await db.items.get(old.id)).toBeUndefined();
    expect(await db.ingredients.count()).toBe(2);
  });

  it('deleting removes it for good, with copies, ingredients and picks', async () => {
    const d = await dinner();
    const old = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil'] });
    const latest = await createItem({ name: 'Pho', categoryId: d, isOneOff: true });
    await addPick('2026-12-13T00:00', old.id);
    await deleteFromHistory(latest.id, [old.id]);
    expect(await db.items.count()).toBe(0);
    expect(await db.ingredients.count()).toBe(0);
    expect(await db.picks.count()).toBe(0);
  });
});
