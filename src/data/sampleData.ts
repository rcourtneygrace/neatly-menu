/**
 * Sample meals matching the Figma screens (SPEC M2). Loaded from Settings → Developer, or in tests.
 * Replaces everything on the phone.
 */
import type { CategoryColorKey } from '../domain/categoryColors';
import { db, newId } from './db';
import { createItem } from './items';
import { ensureSeeded } from './seed';
import { getCurrentWeek } from './settings';
import { addPick, setNight, setNightNote } from './week';

interface SampleItem {
  name: string;
  ingredients?: string[];
  oneOff?: boolean;
  recipeUrl?: string;
}

const CATEGORIES: { name: string; colorKey: CategoryColorKey; items: SampleItem[] }[] = [
  {
    name: 'Dinner',
    colorKey: 'pink',
    items: [
      {
        name: 'Chicken Tacos',
        ingredients: ['Chicken thighs', 'Limes', 'Cotija', 'Street taco corn tortillas', 'Mild salsa verde'],
      },
      { name: 'Sheet-Pan Salmon', ingredients: ['Salmon fillets', 'Asparagus', 'Lemons', 'Garlic'] },
      { name: 'Lemon Garlic Chicken', ingredients: ['Chicken thighs', 'Lemons', 'Garlic'] },
      { name: 'Pasta Night' },
      { name: 'Shrimp Stir-Fry' },
      { name: 'Burger Night' },
      { name: 'Chicken Alfredo' },
      { name: 'Beef Chili' },
      { name: 'Fajitas' },
      { name: 'Homemade Pizza' },
      { name: 'Teriyaki Bowls' },
      { name: 'Chicken Pot Pie' },
      { name: 'Spinach Lasagna', oneOff: true, ingredients: ['Lasagna noodles', 'Ricotta', 'Frozen spinach', 'Provolone'] },
    ],
  },
  {
    name: 'Lunch',
    colorKey: 'amber',
    items: [
      { name: 'Turkey Wraps', ingredients: ['Sliced turkey', 'Flour tortillas', 'Provolone'] },
      { name: 'Tomato Soup & Grilled Cheese' },
      { name: 'Chicken Caesar Salad' },
      { name: 'Leftovers' },
    ],
  },
  {
    name: 'Snacks',
    colorKey: 'mint',
    items: [
      { name: 'Greek Yogurt Cups' },
      { name: 'Trail Mix' },
      { name: 'Hummus & Veggies', ingredients: ['Roasted red pepper hummus', 'Baby carrots'] },
      { name: 'Apples & Peanut Butter' },
    ],
  },
  { name: 'Breakfast', colorKey: 'lavender', items: [{ name: 'Overnight Oats' }, { name: 'Scrambled Eggs & Toast' }] },
  { name: 'Drinks', colorKey: 'sky', items: [{ name: 'Sparkling Water' }, { name: 'Cold Brew' }] },
  { name: 'Sides', colorKey: 'orange', items: [{ name: 'Roasted Potatoes' }, { name: 'Caesar Salad Kit' }] },
];

/** This Week in Figma: Sun–Sat dinners with Tuesday open and a Friday note, plus lunch and snacks. */
const NIGHTS: (string | { note: string } | null)[] = [
  'Chicken Tacos',
  'Sheet-Pan Salmon',
  null,
  'Lemon Garlic Chicken',
  'Spinach Lasagna',
  { note: 'Birthday dinner out' },
  'Pasta Night',
];
const ALSO_THIS_WEEK = ['Turkey Wraps', 'Tomato Soup & Grilled Cheese', 'Greek Yogurt Cups', 'Trail Mix', 'Hummus & Veggies'];

/** Deletes every catalog and week row by id (not clear()), so a shared household hears about it. */
async function deleteAllRows(): Promise<void> {
  for (const table of [db.picks, db.nightNotes, db.ingredients, db.items, db.categories]) {
    await table.bulkDelete((await table.toCollection().primaryKeys()) as string[]);
  }
}

export async function loadSampleData(): Promise<void> {
  await db.transaction('rw', [db.categories, db.items, db.ingredients, db.picks, db.nightNotes], async () => {
    await deleteAllRows();
  });
  await ensureSeeded();
  const dinner = (await db.categories.filter((c) => c.isDinner).first())!;

  const itemIds = new Map<string, string>();
  for (const [index, cat] of CATEGORIES.entries()) {
    let categoryId = dinner.id;
    if (index > 0) {
      categoryId = newId();
      await db.categories.add({ id: categoryId, name: cat.name, colorKey: cat.colorKey, sortOrder: index, isDinner: false });
    }
    for (const it of cat.items) {
      const item = await createItem({
        name: it.name,
        categoryId,
        isOneOff: it.oneOff,
        ingredients: it.ingredients,
        recipeUrl: it.recipeUrl,
      });
      itemIds.set(it.name, item.id);
    }
  }

  const week = await getCurrentWeek();
  for (const [night, entry] of NIGHTS.entries()) {
    if (typeof entry === 'string') await setNight(week, night, itemIds.get(entry)!);
    else if (entry) await setNightNote(week, night, entry.note);
  }
  for (const name of ALSO_THIS_WEEK) await addPick(week, itemIds.get(name)!);
}

/** Developer: empty the Meal Plan and This Week, back to a fresh start (just the Dinner category). Settings stay. */
export async function clearAllData(): Promise<void> {
  await db.transaction('rw', [db.categories, db.items, db.ingredients, db.picks, db.nightNotes], async () => {
    await deleteAllRows();
  });
  await ensureSeeded();
}
