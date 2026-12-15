import { useState, type ReactNode } from 'react';
import { RECIPE_SORTS, sortName, type RecipeSort } from '../../domain/recipeBox';
import { Icon } from '../../ui';
import { SearchField, SectionLabel } from '../../ui/controls';
import { NamesSheet } from '../../ui/SpicesField';
import './meal-history.css';

/**
 * One toolbar row (SPEC 6.4.1): search, then sort and tags as icon buttons. Used by the Recipe Box and every
 * category's list. Tags are the household's one shared list.
 */
export function RecipeTools({
  query,
  onQuery,
  sort,
  onSort,
  tags,
  showSearch,
}: {
  query: string;
  onQuery: (q: string) => void;
  sort: RecipeSort;
  onSort: (s: RecipeSort) => void;
  tags: string[];
  /** Search and sort only when there is something to search. */
  showSearch: boolean;
}) {
  const [editTags, setEditTags] = useState(false);
  return (
    <>
      <div className="recipe-tools">
        {showSearch && <SearchField value={query} onChange={onQuery} placeholder="Search" />}
        {showSearch && (
          <label className="icon-tool" title="Sort">
            <Icon name="reorder" size={20} />
            <select
              className="icon-tool__select"
              aria-label={`Sort: ${sortName(sort)}`}
              value={sort}
              onChange={(e) => onSort(e.target.value as RecipeSort)}
            >
              {RECIPE_SORTS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className={`icon-tool${tags.length ? '' : ' icon-tool--wide t-caption-strong'}`}
          title={tags.length ? 'Edit tags' : undefined}
          aria-label={tags.length ? 'Edit tags' : undefined}
          onClick={() => setEditTags(true)}
        >
          <Icon name="tag" size={20} />
          {!tags.length && 'Make tags'}
        </button>
      </div>
      {editTags && <NamesSheet list="tags" onClose={() => setEditTags(false)} />}
    </>
  );
}

/** The list's heading: "A–Z · 12", or "3 found" while searching. By tag shows section headings instead. */
export function SortHeading({ count, query, sort }: { count: number; query: string; sort: RecipeSort }): ReactNode {
  if (!count || (!query && sort === 'tag')) return null;
  return (
    <SectionLabel>{query ? `${count} found${sort === 'tag' ? '' : ` · ${sortName(sort)}`}` : `${sortName(sort)} · ${count}`}</SectionLabel>
  );
}
