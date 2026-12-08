import { useState } from 'react';
import { useCatalog } from '../../data/hooks';
import { createItem } from '../../data/items';
import { useSettings } from '../../data/settings';
import type { RichText } from '../../data/types';
import { addPick, setNight } from '../../data/week';
import { isRichTextEmpty, normalizeRichText } from '../../domain/richText';
import { Icon } from '../../ui';
import { CategoryPill, Field, TextInput } from '../../ui/controls';
import type { IngredientRow } from '../../ui/ingredientRows';
import { IngredientsField } from '../../ui/IngredientsField';
import { RichTextEditor } from '../../ui/RichText';
import { SpicesField } from '../../ui/SpicesField';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { Switch } from '../../ui/Switch';
import { useUndo } from '../../ui/undoContext';
import { nightLabels } from '../meal-plan/nights';
import '../items/item-form.css';
import './this-week-sheets.css';

/** Add a one-off (SPEC 5.6): a dish just for this week, optionally kept on the Meal Plan. */
export function OneOffSheet({ categoryId, night, onClose }: { categoryId?: string; night?: number; onClose: () => void }) {
  const catalog = useCatalog();
  const settings = useSettings();
  const undo = useUndo();
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categoryId);
  const [recipeUrl, setRecipeUrl] = useState('');
  const [rows, setRows] = useState<IngredientRow[]>([]);
  const [spices, setSpices] = useState<string[]>([]);
  const [notes, setNotes] = useState<RichText>();
  const [keep, setKeep] = useState(false);
  if (!catalog || !settings) return null;

  const canAdd = name.trim().length > 0 && !!category;
  const chosen = catalog.categories.find((c) => c.id === category);
  // A slot only applies to Dinner.
  const useNight = night !== undefined && !!chosen?.isDinner;
  const labels = night !== undefined ? nightLabels(catalog.week, night, settings.weeklyDinnerPlanner) : undefined;

  async function add() {
    if (!canAdd || !category) return;
    await undo.run(`${name.trim()} added for this week`, async () => {
      const item = await createItem({
        name,
        categoryId: category,
        recipeUrl,
        notes: notes && !isRichTextEmpty(notes) ? normalizeRichText(notes) : undefined,
        ingredients: rows.map((r) => r.text),
        spices,
        isOneOff: !keep,
      });
      if (useNight) await setNight(catalog!.week, night!, item.id);
      else await addPick(catalog!.week, item.id);
    });
    onClose();
  }

  const count = rows.filter((r) => r.text.trim()).length;

  return (
    <Sheet
      title="Add a one-off"
      onClose={onClose}
      trailing={
        <SheetAction onClick={add} disabled={!canAdd}>
          Add
        </SheetAction>
      }
    >
      <div className="item-form">
        <p className="tw-sheet__help t-caption">
          {useNight && labels
            ? `${labels.date ? `For ${labels.title}` : `As ${labels.long.toLowerCase()}, this week`} only, unless you save it to your Meal Plan.`
            : 'Just for this week, unless you save it to your Meal Plan.'}
        </p>
        <Field label="Name" htmlFor="oneoff-name">
          <TextInput id="oneoff-name" value={name} onChange={setName} placeholder="Spinach Lasagna" autoFocus />
        </Field>
        <Field label="Category">
          <div className="cat-pills">
            {catalog.categories.map((c) => (
              <CategoryPill key={c.id} category={c} selected={c.id === category} onSelect={() => setCategory(c.id)} />
            ))}
          </div>
        </Field>
        <Field label="Recipe link" note="(optional)" htmlFor="oneoff-recipe">
          <TextInput
            id="oneoff-recipe"
            type="url"
            inputMode="url"
            icon="link"
            value={recipeUrl}
            onChange={setRecipeUrl}
            placeholder="Paste a link to the recipe"
          />
        </Field>
        <Field label="Ingredients" note={`(optional)${count ? ` · ${count}` : ''}`}>
          <IngredientsField rows={rows} onChange={setRows} recipeUrl={recipeUrl} recipeInputId="oneoff-recipe" />
        </Field>
        <Field label="Spices" note={`(optional)${spices.length ? ` · ${spices.length}` : ''}`}>
          <SpicesField value={spices} onChange={setSpices} />
        </Field>
        <Field label="Notes" note="(optional)">
          <RichTextEditor onChange={setNotes} label="Notes" />
        </Field>
        <div className="keep-row">
          <Icon name="bookmark-plus" size={20} />
          <div className="keep-row__text">
            <span className="t-nav-title">Save to my Meal Plan</span>
            <span className="t-caption keep-row__help">Keep it for future weeks. Off means this week only.</span>
          </div>
          <Switch checked={keep} onChange={setKeep} label="Save to my Meal Plan" />
        </div>
      </div>
    </Sheet>
  );
}
