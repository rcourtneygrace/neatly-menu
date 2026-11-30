import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { createItem } from './items';
import { deleteOneOff, saveOneOff } from './oneOffs';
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

describe('past one-offs', () => {
  it('saving one puts it on the Meal Plan and removes older copies', async () => {
    const d = await dinner();
    const old = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil'] });
    const latest = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil', 'Limes'] });
    await saveOneOff(latest.id, [old.id]);
    expect((await db.items.get(latest.id))!.isOneOff).toBe(false);
    expect(await db.items.get(old.id)).toBeUndefined();
    expect(await db.ingredients.count()).toBe(2);
  });

  it('deleting one removes it, its copies, ingredients and picks', async () => {
    const d = await dinner();
    const old = await createItem({ name: 'Pho', categoryId: d, isOneOff: true, ingredients: ['Basil'] });
    const latest = await createItem({ name: 'Pho', categoryId: d, isOneOff: true });
    await addPick('2026-12-13T00:00', old.id);
    await deleteOneOff(latest.id, [old.id]);
    expect(await db.items.count()).toBe(0);
    expect(await db.ingredients.count()).toBe(0);
    expect(await db.picks.count()).toBe(0);
  });
});
