import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkInvariants } from '../domain/invariants';
import { db } from './db';
import { createItem, deleteItem } from './items';
import { ensureSeeded } from './seed';
import { getSettings, updateSettings } from './settings';
import { applyRemote, getSyncState, joinHousehold, parseInvite, startSharing, syncNow } from './sync';
import { resetDb, snapshot } from './testUtils';
import { restoreSnapshot, takeSnapshot } from './undo';
import { addPick, setNight } from './week';

const W = '2026-11-29T00:00';

/** In-memory stand-in for server/src/index.js (same rules: newest "at" wins, seq orders changes). */
function fakeServer() {
  const households = new Map<string, string>();
  const rows = new Map<string, { tbl: string; id: string; data: unknown; deleted: boolean; at: string; seq: number }>();
  let seq = 0;
  const fetchImpl = async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (path === '/households') {
      const id = 'a'.repeat(32);
      const secret = 'b'.repeat(64);
      households.set(id, secret);
      return respond({ key: `${id}.${secret}` });
    }
    const auth = String((init.headers as Record<string, string>).Authorization ?? '').replace('Bearer ', '');
    const [id, secret] = auth.split('.');
    if (households.get(id) !== secret) return respond({ error: 'not allowed' }, 401);
    const body = JSON.parse(String(init.body));
    for (const c of body.changes) {
      const k = `${c.tbl}|${c.id}`;
      const old = rows.get(k);
      if (!old || c.at > old.at) rows.set(k, { tbl: c.tbl, id: c.id, data: c.deleted ? null : c.data, deleted: c.deleted, at: c.at, seq: ++seq });
    }
    const out = [...rows.values()].filter((r) => r.seq > body.since).sort((a, b) => a.seq - b.seq);
    return respond({
      changes: out.map((r) => ({ tbl: r.tbl, id: r.id, at: r.at, deleted: r.deleted, data: r.data, seq: r.seq })),
      cursor: out.length ? out[out.length - 1].seq : body.since,
      more: false,
    });
  };
  return { fetchImpl, rows, push: (c: { tbl: string; id: string; data: unknown; deleted?: boolean; at: string }) =>
    rows.set(`${c.tbl}|${c.id}`, { ...c, deleted: !!c.deleted, seq: ++seq }) };
}

let server: ReturnType<typeof fakeServer>;

beforeEach(async () => {
  await resetDb();
  await ensureSeeded();
  server = fakeServer();
  vi.stubGlobal('fetch', vi.fn(server.fetchImpl));
});
afterEach(() => vi.unstubAllGlobals());

async function dinner() {
  return (await db.categories.filter((c) => c.isDinner).first())!.id;
}

/** Another phone: wipe this one and join with the key. */
async function becomeSecondPhone(key: string) {
  await resetDb();
  await ensureSeeded();
  await joinHousehold(key);
}

describe('household sharing', () => {
  it('parses invite links', () => {
    const key = `${'a'.repeat(32)}.${'b'.repeat(64)}`;
    expect(parseInvite(`https://rcourtneygrace.github.io/neatly-menu/#/join/${key}`)).toBe(key);
    expect(parseInvite('nope')).toBeNull();
  });

  it('a second phone that joins gets the same meals, plan and household, but not this phone’s own settings', async () => {
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner(), ingredients: ['Limes'] });
    await setNight(W, 2, tacos.id);
    await updateSettings({ householdName: 'Raphael household', resetWeekday: 1, appearance: 'dark' });
    const before = await snapshot();
    const key = await startSharing();
    expect(server.rows.size).toBeGreaterThan(0);

    await becomeSecondPhone(key);
    expect(await snapshot()).toEqual(before);
    const s = await getSettings();
    expect(s.householdName).toBe('Raphael household');
    expect(s.resetWeekday).toBe(1);
    expect(s.appearance).toBe('system'); // appearance stays per phone
    expect(checkInvariants(await snapshot())).toEqual([]);
  });

  it('edits go out, and the other phone’s edits come in', async () => {
    const key = await startSharing();
    const wraps = await createItem({ name: 'Wraps', categoryId: await dinner() });
    await syncNow();
    expect(server.rows.get(`items|${wraps.id}`)?.data).toMatchObject({ name: 'Wraps' });

    server.push({ tbl: 'items', id: wraps.id, at: new Date(Date.now() + 1000).toISOString(), data: { ...wraps, name: 'Turkey Wraps' } });
    await syncNow();
    expect((await db.items.get(wraps.id))!.name).toBe('Turkey Wraps');
    expect((await getSyncState()).key).toBe(key);
  });

  it('deletes travel too, including undo of an add', async () => {
    await startSharing();
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner() });
    const undo = await takeSnapshot();
    const pick = await addPick(W, tacos.id);
    await syncNow();
    expect(server.rows.get(`picks|${pick.id}`)?.deleted).toBe(false);
    await restoreSnapshot(undo); // undo "add"
    await syncNow();
    expect(server.rows.get(`picks|${pick.id}`)?.deleted).toBe(true);

    await deleteItem(tacos.id);
    await syncNow();
    expect(server.rows.get(`items|${tacos.id}`)?.deleted).toBe(true);
  });

  it('two phones planning the same night: the newer dinner wins', async () => {
    const d = await dinner();
    const tacos = await createItem({ name: 'Tacos', categoryId: d });
    const salmon = await createItem({ name: 'Salmon', categoryId: d });
    const mine = await setNight(W, 2, tacos.id);
    // The other phone put Salmon on the same night, later.
    await applyRemote([
      {
        tbl: 'picks',
        id: 'theirs',
        at: new Date().toISOString(),
        deleted: false,
        data: { id: 'theirs', itemId: salmon.id, weekStart: W, night: 2, addedAt: 1, checkedIngredientIds: [], dishChecked: false, changedAt: (mine.changedAt ?? 0) + 1000 },
      },
    ]);
    const picks = await db.picks.toArray();
    expect(picks.map((p) => p.itemId)).toEqual([salmon.id]);
    expect(checkInvariants(await snapshot())).toEqual([]);

    // An older plan for that night arriving late is ignored.
    await applyRemote([
      {
        tbl: 'picks',
        id: 'old',
        at: new Date().toISOString(),
        deleted: false,
        data: { id: 'old', itemId: tacos.id, weekStart: W, night: 2, addedAt: 1, checkedIngredientIds: [], dishChecked: false, changedAt: 5 },
      },
    ]);
    expect((await db.picks.toArray()).map((p) => p.itemId)).toEqual([salmon.id]);
  });

  it('a wrong invite does not wipe this phone', async () => {
    const tacos = await createItem({ name: 'Tacos', categoryId: await dinner() });
    await expect(joinHousehold(`${'c'.repeat(32)}.${'d'.repeat(64)}`)).rejects.toThrow('not allowed');
    expect(await db.items.get(tacos.id)).toBeDefined();
  });
});
