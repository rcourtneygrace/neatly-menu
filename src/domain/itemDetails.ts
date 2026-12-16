import type { RichText } from '../data/types';
import { recipeDomain } from './recipe';
import { isRichTextEmpty } from './richText';

/** The detail cards on New Item / Edit Item (SPEC 5.9). */
export type DetailKey = 'recipe' | 'ingredients' | 'prep' | 'notes' | 'tags';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What a detail card shows on its right; '' means empty (the card shows "+ Add"). */
export function detailSummary(
  key: DetailKey,
  draft: { recipeUrl: string; ingredients: string[]; spices: string[]; prep?: string[]; notes?: RichText; tags: string[] },
): string {
  switch (key) {
    case 'recipe':
      return draft.recipeUrl.trim() ? recipeDomain(draft.recipeUrl.trim()) : '';
    case 'ingredients': {
      const n = draft.ingredients.filter((t) => t.trim()).length;
      const parts = [n ? count(n, 'ingredient', 'ingredients') : '', draft.spices.length ? count(draft.spices.length, 'spice', 'spices') : ''];
      return parts.filter(Boolean).join(' · ');
    }
    case 'prep':
      return (draft.prep ?? []).join(', ');
    case 'notes':
      return isRichTextEmpty(draft.notes) ? '' : 'Added';
    case 'tags':
      return draft.tags.join(', ');
  }
}

/** VoiceOver label for a card: "Ingredients, 4 ingredients, 4 spices" or "Notes, empty". */
export function detailLabel(title: string, summary: string): string {
  return `${title}, ${summary || 'empty'}`;
}
