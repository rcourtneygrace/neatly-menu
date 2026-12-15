/**
 * When two phones in a household plan the same week at once (SPEC 4 rules, shared):
 * - one meal is on This Week only once,
 * - each night holds one thing (a dinner or a note),
 * - an extra (side, snack…) is on a given dinner only once; it never clashes with other picks of the same item.
 * An incoming pick or note that clashes with what this phone has: the newer one wins (ties: larger id),
 * on every phone, so all phones end up the same without sending anything extra.
 */

interface PlanPick {
  id: string;
  itemId: string;
  weekStart: string;
  night?: number;
  changedAt?: number;
  addedAt?: number;
  withPickId?: string;
}
interface PlanNote {
  id: string;
  weekStart: string;
  night: number;
  changedAt?: number;
}

const when = (r: { changedAt?: number; addedAt?: number }) => r.changedAt ?? r.addedAt ?? 0;

function newer(a: { id: string; changedAt?: number; addedAt?: number }, b: { id: string; changedAt?: number; addedAt?: number }) {
  return when(a) > when(b) || (when(a) === when(b) && a.id > b.id);
}

export interface Resolution {
  /** Ignore the incoming row: something here is newer. */
  skip: boolean;
  /** Local rows the incoming row replaces. */
  removePicks: string[];
  removeNotes: string[];
}

export function resolveIncoming(
  incoming: { kind: 'pick'; row: PlanPick } | { kind: 'note'; row: PlanNote },
  localPicks: PlanPick[],
  localNotes: PlanNote[],
): Resolution {
  const { row } = incoming;
  const week = row.weekStart;
  const night = row.night;
  const extraOn = incoming.kind === 'pick' ? incoming.row.withPickId : undefined;
  const clashPicks = localPicks.filter((p) => {
    if (p.id === row.id || p.weekStart !== week) return false;
    if (extraOn !== undefined) return p.withPickId === extraOn && p.itemId === (row as PlanPick).itemId;
    if (p.withPickId) return false;
    return (incoming.kind === 'pick' && p.itemId === incoming.row.itemId) || (night !== undefined && p.night === night);
  });
  const clashNotes = localNotes.filter((n) => n.id !== row.id && n.weekStart === week && night !== undefined && n.night === night);
  const clashes = [...clashPicks, ...clashNotes];
  if (clashes.some((c) => newer(c, row))) return { skip: true, removePicks: [], removeNotes: [] };
  return { skip: false, removePicks: clashPicks.map((p) => p.id), removeNotes: clashNotes.map((n) => n.id) };
}
