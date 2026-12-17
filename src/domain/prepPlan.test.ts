import { describe, expect, it } from 'vitest';
import { addNameError, entriesFor, planFromNames, prepIdFor, prepRows, prepWeekKey, setPicked, toggleEntry } from './prepPlan';

const plan = planFromNames(['Salad bags', 'Bulk rice', 'Chicken cutlets', 'Overnight oats', 'Roasted veggies']);
const id = (name: string) => prepIdFor(name);

describe('Prep plan', () => {
  it('is unique (ignoring case and spaces) and alphabetical', () => {
    expect(planFromNames(['Salad bags', ' salad   BAGS ', 'Bulk rice', '']).map((p) => p.name)).toEqual(['Bulk rice', 'Salad bags']);
  });

  it('gives the same id for the same name on every phone', () => {
    expect(prepIdFor('Hard-boiled eggs')).toBe('prep-hard-boiled-eggs');
    expect(prepIdFor('  hard-boiled   EGGS')).toBe('prep-hard-boiled-eggs');
  });

  it('refuses duplicates, but a rename may keep its own name', () => {
    expect(addNameError(plan, 'salad  bags')).toBe('That’s already in your Prep plan');
    expect(addNameError(plan, 'Salad Bags', id('Salad bags'))).toBeNull();
    expect(addNameError(plan, 'Quinoa')).toBeNull();
    expect(addNameError(plan, '  ')).toBe('Type a name first.');
  });
});

describe("this week's list", () => {
  it('keeps the order picked, with checked rows at the bottom', () => {
    const entries = [
      { id: id('Salad bags'), checked: false },
      { id: id('Roasted veggies'), checked: true },
      { id: id('Bulk rice'), checked: false },
    ];
    expect(prepRows(plan, entries).map((r) => r.name)).toEqual(['Salad bags', 'Bulk rice', 'Roasted veggies']);
    // Unchecking moves it back to its place.
    expect(prepRows(plan, toggleEntry(entries, id('Roasted veggies'))).map((r) => r.name)).toEqual(['Salad bags', 'Roasted veggies', 'Bulk rice']);
  });

  it('drops items removed from the plan and shows renames', () => {
    const renamed = plan.filter((p) => p.name !== 'Bulk rice').map((p) => (p.name === 'Salad bags' ? { ...p, name: 'Salad jars' } : p));
    const rows = prepRows(renamed, [{ id: id('Salad bags'), checked: false }, { id: id('Bulk rice'), checked: false }]);
    expect(rows).toEqual([{ id: id('Salad bags'), name: 'Salad jars', checked: false }]);
  });

  it('Add sets the list to exactly what is picked, keeping checks', () => {
    const entries = [
      { id: id('Salad bags'), checked: true },
      { id: id('Bulk rice'), checked: false },
    ];
    expect(setPicked(entries, [id('Salad bags'), id('Overnight oats'), id('Chicken cutlets')], plan)).toEqual([
      { id: id('Salad bags'), checked: true },
      { id: id('Chicken cutlets'), checked: false },
      { id: id('Overnight oats'), checked: false },
    ]);
  });

  it('clears at 12:00 AM on the prep reset day', () => {
    // Sunday reset: Saturday 11:59 PM is still the week of Sunday Dec 13; Sunday 12:00 AM starts Dec 20.
    const before = prepWeekKey(new Date(2026, 11, 19, 23, 59), 0);
    const after = prepWeekKey(new Date(2026, 11, 20, 0, 0), 0);
    expect(before).not.toBe(after);
    const state = { week: before, entries: [{ id: id('Quinoa'), checked: false }] };
    expect(entriesFor(state, before)).toHaveLength(1);
    expect(entriesFor(state, after)).toEqual([]);
    // A Wednesday reset day is its own schedule.
    expect(prepWeekKey(new Date(2026, 11, 16, 0, 0), 3)).not.toBe(prepWeekKey(new Date(2026, 11, 15, 23, 59), 3));
  });
});
