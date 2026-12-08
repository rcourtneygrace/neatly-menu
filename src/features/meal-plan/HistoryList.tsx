import { useState } from "react";
import { useCatalog } from "../../data/hooks";
import { deleteFromHistory, saveFromHistory } from "../../data/history";
import { useSettings } from "../../data/settings";
import type { Item } from "../../data/types";
import { addPick, removePick, setNight } from "../../data/week";
import { historyTime, mealHistory } from "../../domain/mealHistory";
import { matchesSearch } from "../../domain/search";
import { Icon } from "../../ui";
import { SearchField, SectionLabel } from "../../ui/controls";
import { SwipeRow } from "../../ui/SwipeRow";
import { useUndo } from "../../ui/undoContext";
import { ItemFormSheet } from "../items/ItemFormSheet";
import { NotesSheet } from "../items/NotesSheet";
import { NightPickerSheet } from "./NightPickerSheet";
import { autoSlot } from "./nights";
import "./meal-history.css";

const shortDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

type SheetState =
  | { kind: "notes"; itemId: string }
  | { kind: "edit"; itemId: string }
  | { kind: "night"; item: Item }
  | null;

/**
 * Meal History rows: every dish that isn't on the Meal Plan (one-offs and removed meals), newest first.
 * + puts it on This Week, Save puts it back on the Meal Plan, swipe left deletes it for good.
 * With categoryId, only that category (e.g. inside Dinner).
 */
export function HistoryList({
  categoryId,
  emptyText,
}: {
  categoryId?: string;
  emptyText?: string;
}) {
  const catalog = useCatalog();
  const settings = useSettings();
  const undo = useUndo();
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<SheetState>(null);
  // Dishes put on This Week from here stay in the list (with a check) until you leave.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());

  if (!catalog || !settings) return null;
  const week = catalog.week;
  const all = mealHistory(
    [...catalog.itemsById.values()].filter(
      (i) => !categoryId || i.categoryId === categoryId,
    ),
    (i) => catalog.picksByItem.has(i.id) && !justAdded.has(i.id),
  );
  const list = all.filter(({ item }) => matchesSearch(item.name, query));
  const categoryOf = (id: string) =>
    catalog.categories.find((c) => c.id === id);

  async function toggle(item: Item) {
    if (catalog!.picksByItem.has(item.id)) {
      await removePick(week, item.id);
      return;
    }
    if (categoryOf(item.categoryId)?.isDinner) {
      const slot = autoSlot(catalog!, settings!.weeklyDinnerPlanner);
      if (slot === undefined) return setSheet({ kind: "night", item });
      await setNight(week, slot, item.id);
      setJustAdded((s) => new Set(s).add(item.id));
      return;
    }
    await addPick(week, item.id);
    setJustAdded((s) => new Set(s).add(item.id));
  }

  return (
    <>
      {all.length > 0 && (
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search your history"
        />
      )}
      <section className="add-list">
        {all.length > 0 && (
          <SectionLabel>
            {query ? `${list.length} found` : "Newest first"}
          </SectionLabel>
        )}
        {list.length > 0 ? (
          <ul className="add-rows">
            {list.map(({ item, olderIds }) => {
              const added = catalog.picksByItem.has(item.id);
              const category = categoryOf(item.categoryId);
              const when = `${item.removedAt ? "Removed" : "Added"} ${shortDate.format(historyTime(item))}`;
              return (
                <li key={item.id} className="history-row">
                  <SwipeRow
                    actionLabel="Delete"
                    actionA11yLabel={`Delete ${item.name} for good`}
                    onAction={() =>
                      undo.run(`Deleted ${item.name}`, () =>
                        deleteFromHistory(item.id, olderIds),
                      )
                    }
                  >
                    <div className="add-row">
                      <button
                        type="button"
                        className={`add-row__toggle${added ? " add-row__toggle--added" : ""}`}
                        aria-label={
                          added
                            ? `Remove ${item.name} from This Week`
                            : `Add ${item.name} to This Week`
                        }
                        onClick={() => toggle(item)}
                      >
                        <span className="add-row__circle">
                          <Icon name={added ? "check" : "plus"} size={14} />
                        </span>
                      </button>
                      <button
                        type="button"
                        className="add-row__name history-row__name"
                        onClick={() =>
                          setSheet({ kind: "notes", itemId: item.id })
                        }
                      >
                        <span className="t-body-item">{item.name}</span>
                        <span className="t-footer history-row__meta">
                          {categoryId
                            ? ""
                            : `${category?.name ?? "No category"} · `}
                          {added ? "On This Week" : when}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="history-row__save t-caption-strong"
                        aria-label={`Save ${item.name} to your Meal Plan`}
                        onClick={() =>
                          undo.run(
                            `${item.name} saved to ${category?.name ?? "your Meal Plan"}`,
                            () => saveFromHistory(item.id, olderIds),
                          )
                        }
                      >
                        <Icon name="bookmark-plus" size={18} />
                        Save
                      </button>
                    </div>
                  </SwipeRow>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="add-list__empty t-caption">
            {query
              ? "Nothing in your history matches."
              : (emptyText ??
                "Nothing here yet. One-offs you add to This Week, and meals you remove from your Meal Plan, show up here.")}
          </p>
        )}
        {list.length > 0 && (
          <p className="history-hint t-footer">
            + adds to This Week · Save puts it back on your Meal Plan · Swipe
            left to delete
          </p>
        )}
      </section>
      {sheet?.kind === "notes" && (
        <NotesSheet
          itemId={sheet.itemId}
          onClose={() => setSheet(null)}
          onEdit={() => setSheet({ kind: "edit", itemId: sheet.itemId })}
        />
      )}
      {sheet?.kind === "edit" && (
        <ItemFormSheet itemId={sheet.itemId} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === "night" && (
        <NightPickerSheet
          item={sheet.item}
          onClose={() => setSheet(null)}
          onPicked={() => setJustAdded((s) => new Set(s).add(sheet.item.id))}
        />
      )}
    </>
  );
}
