# Menu by Tidy Folk (was Neatly Menu) — Functional Spec for Claude Code

**Version:** 4.1 (web) · **Date:** 2026-11-29 · **Platform:** installable web app (PWA), iPhone Safari first, portrait
**Design source of truth:** Figma — https://www.figma.com/design/2NCfltueMKHTOB3BIM4df2/Neatly-Menu
(pages: **Screens** — current screens grouped in sections; **Components**; **Design Specs** — tokens and rules).
If this document and Figma disagree on looks, Figma wins. If they disagree on behavior, this document wins.

---

## 1. What the app is

Menu by Tidy Folk is a personal, on-device meal catalog for weekly grocery planning.

- **Meal Plan** is the permanent catalog of meals and snacks the user likes, organized into categories.
- **This Week** is the plan for the current week. Dinner is planned night by night (Sunday–Saturday). Other categories are simple lists.
- **Shopping List** is derived from This Week. It is the only place things get checked off: each dish with its ingredients.
- Everything resets weekly on a day the user chooses.

It is not a recipe manager, not a grocery-store integration, and it uses **no AI**. Ingredient import is plain text formatting and reading structured data a recipe page already publishes.

---

## 2. Tech stack and project rules

- **React + TypeScript + Vite** web app, installable as a PWA (`vite-plugin-pwa`), same setup as Neatly Household. Hash routing (`#/meal-plan`) so it works on GitHub Pages.
- **Dexie** (IndexedDB) for storage. Data lives on the phone; a household can optionally be shared between phones through the small server in `server/` (invite link, same design as Neatly Household). No accounts.
- The only network use is "Get from recipe" (6.6), through a small Cloudflare Worker in `recipe-worker/` that fetches the page and returns its HTML (browsers can't read other sites directly).
- No third-party dependencies beyond Household's set unless a step below says so.
- Fonts: **Figtree** via `@fontsource-variable/figtree` for everything you read, and **Fraunces** via `@fontsource-variable/fraunces` (opsz axis, roman + italic) for titles, headings, section labels and the wordmark (9.3). Both are SIL Open Font License; the license ships in each package.
- Text must scale: sizes in `rem`, no fixed heights that clip text.
- Colors are CSS custom properties in `src/styles/tokens.css` for light and dark (9.1–9.2). Category colors are referenced by **key**, never stored as hex on a record.
- Keep components small; put logic (reset, shopping derivation, parsing) in `src/domain/` as plain TypeScript with Vitest tests.

---

## 3. Navigation

Four tabs, in this order:

| Tab | Icon | Purpose |
|---|---|---|
| This Week | `calendar.badge.checkmark` | The plan. View only — no checkboxes. |
| Shopping List | `basket` | Check off ingredients and dishes. |
| Meal Plan | `square.grid.2x2` | The catalog. Add, edit, organize items and categories. |
| Settings | `slider.horizontal.3` | Appearance, dinner planner, reset, reminder, categories. |

Default tab on launch: **This Week**. Use the custom line icons from Figma (exported as SVG); the names in the table are only hints.

---

## 4. Data model (Dexie)

```ts
interface Category {
  id: string;               // crypto.randomUUID()
  name: string;
  colorKey: CategoryColorKey; // one of the 20 palette keys, e.g. "pink"
  sortOrder: number;
  isDinner: boolean;        // exactly one category is the Dinner category
}

interface Item {
  id: string;
  name: string;
  categoryId: string;
  recipeUrl?: string;
  notes?: RichText;         // small JSON doc: paragraphs/bullets with bold, italic, links
  spices?: string[];        // spice names picked from the household's list
  isOneOff: boolean;        // true = this week only, hidden from Meal Plan
  createdAt: number;
}

interface Ingredient {      // own table, ordered by sortOrder; deleted with its item
  id: string;
  itemId: string;
  text: string;             // stored word for word
  sortOrder: number;
}

interface WeeklyPick {      // an item on This Week
  id: string;
  itemId: string;
  weekStart: string;        // ISO local date-time of the current week's start (see 6.1)
  night?: number;           // 0...6, Dinner only; offset from weekStart
  withPickId?: string;      // set on an extra (5.5.1): the dinner pick it goes with
  addedAt: number;
  checkedIngredientIds: string[]; // Shopping List checks
  dishChecked: boolean;     // used only when the item has no ingredients
}

interface NightNote {       // "Birthday dinner out"
  id: string;
  weekStart: string;
  night: number;            // 0...6
  text: string;
}

// Settings: one row in a `settings` table (localStorage only for per-device conveniences)
appearance: 'system' | 'light' | 'dark'   // default 'system'
weeklyDinnerPlanner: boolean              // default true
resetWeekday: number                      // 0=Sunday … 6=Saturday (JS Date.getDay), default 0
resetTime: string                         // "HH:mm", default "00:00"
lastResetAt: number
reminderEnabled: boolean                  // default false
reminderWeekday: number                   // default: day before resetWeekday
reminderTime: string                      // default "09:00"
lastReminderShownAt?: number
hideCheckedOnShoppingList: boolean        // default false
spices: string[]                          // household's spice list, shared; starts with 30 (src/domain/spices.ts)
```

Invariants:
- Exactly one `Category` has `isDinner == true`. On first launch create it: name "Dinner", colorKey "pink", sortOrder 0. It can be renamed but not recolored: it is always drawn in the Tidy Folk brand blue (9.2.1), and its stored colorKey is ignored. It can never be deleted (owner decision 2026-11-29). It always keeps its 7 dinner spots, with the planner on or off (owner decision 2026-12-07, see 6.2).
- Per week, each night (0–6) holds **at most one** thing: either one Dinner `WeeklyPick` with that `night`, or one `NightNote`, or nothing.
- An item is either on This Week (has a `WeeklyPick` for the current week) or not. Never two picks of the same item in one week — extras (5.5.1) aside: an item can also be an extra on any number of dinners, once per dinner.
- One-off items (`isOneOff == true`) never appear in Meal Plan lists.

---

## 5. Screens and behavior

Screen names match the Figma frames. "Sheet" = bottom sheet with grabber; dismiss by Cancel, swipe down, or tapping the dimmed area.

### 5.1 This Week (tab 1)

**Header (fixed while the list scrolls):** centered wordmark (TF monogram + "Menu") · title "This Week" · subtitle "Resets Sunday" (uses the reset weekday name) · **Clear Now** text button (right).

**Body scrolls as one page.** Category groups never scroll on their own and are never clipped.

**When `weeklyDinnerPlanner` is on:**

1. **Dinner card (always first).** White card, 1.5 pt outline in the Dinner category's accent color, 20 pt corners, soft shadow. Header: eyebrow "MAIN MEAL" (accent color), title "Dinner" (28 pt bold), summary "6 of 7 nights planned".
2. **Seven night rows, in week order** starting at the reset weekday (default Sun → Sat). Each row: day column (e.g. "Tue" + "Dec 1"; today shows "Mon" + "Today" in accent blue), then exactly one of:
   - **Dish:** item name; if one-off, a small "One-off" tag under it.
   - **Note:** pencil icon + note text in italics.
   - **Open:** "+ Plan dinner" in accent blue.
   - Rows are separated by thin dividers.
3. **Section break:** a large gap (~50 pt), then "ALSO THIS WEEK" (bold, small caps style) followed by a full-width 2 pt line.
4. **Other categories**, in the user's category order, as tinted groups (see 5.1.3).

**When `weeklyDinnerPlanner` is off** (owner decision 2026-12-07): everything above still applies (Dinner card first, 7 rows, dishes, one-offs, notes, Night and Note sheets), but the rows have no weekdays: they are numbered 1–7 and called "Dinner 1"…"Dinner 7" in sheet titles and messages; the summary reads "2 of 7 dinners planned".

#### 5.1.1 Night row interactions
- **Tap an open night** → **Night sheet** (5.2) for that night.
- **Tap a dish night** → **Quick-look** (5.5).
- **Tap a note night** → **Note sheet** (5.3) prefilled, with a "Remove note" text button.
- **Swipe left on a filled night** → "Clear" action. Clears the night (the pick is removed from This Week, or the note deleted). Show the undo banner.

#### 5.1.2 Show notes
Removed (owner decision 2026-11-29). Notes are seen in Quick-look.

#### 5.1.3 Other category groups
Group = rounded card. Header bar in the category's tint with name (19 pt bold), count, and **+ Add** pill. Rows: item name (and "One-off" tag if applicable). Tap row → Quick-look. Swipe left → Remove from This Week (undo banner). **+ Add** → **Add to ‹Category› sheet** (5.4).

#### 5.1.4 Clear Now
Removes all picks and notes for the current week and clears Shopping List checks. One-offs are kept (Meal History, 6.4.1). Shows the undo banner (undo restores everything exactly).

#### 5.1.5 Undo banner
Dark rounded banner above the tab bar for ~5 s: message + **Undo**. Used for: clear a night, remove a pick, delete an item, Clear Now, set a night ("Shrimp Stir-Fry on Tuesday"), add a one-off ("Spinach Lasagna added for this week").

### 5.2 Night sheet — "Tuesday, Dec 1"
Opened from an open night (or from Quick-look → Change, see 5.5).
- Nav: **Cancel** · title "‹Weekday›, ‹Mon› ‹d›".
- Two buttons side by side: **+ Add a one-off** (→ 5.6 with this night preselected) and **✎ Write a note** (→ 5.3).
- Search field "Search your dinners" (filters by name, case-insensitive, diacritic-insensitive).
- "FROM YOUR MENU": all non-one-off items in the Dinner category, alphabetical. Items already on another night are shown muted with "on Wed" on the right; picking one **moves** it to this night.
- **Tap an item** → assigns it to this night, closes the sheet, shows undo banner "‹Item› on ‹Weekday›".

### 5.3 Note sheet — "Friday, Dec 4"
- Nav: **Cancel** · title · **Save** (disabled when empty).
- Helper: "Write a note instead of a dinner."
- Single-line text field (max 60 characters), auto-focused.
- Quick picks (tap fills the field): **Eating out**, **Takeout**, **Leftovers**, **Nothing planned**.
- Footer: "Notes don't add anything to your Shopping List."
- When editing an existing note, show a **Remove note** text button.

### 5.4 Add to ‹Category› sheet (non-Dinner categories)
- Nav: **Cancel** · "Add to ‹Category›" · **Done**.
- Search field; **+ Add a one-off ‹category›** button; "FROM YOUR MENU" list of that category's items with a **+** per row.
- Tap **+** → adds to This Week (the + fills and morphs into a check, ~450 ms). Tap again → removes. Multiple selections allowed. Counter "2 added · 9 not picked".

### 5.5 Quick-look (pop-up card)
Opened by tapping any item row on This Week.
- Dimmed background; centered card (20 pt corners).
- Header: eyebrow "‹CATEGORY›" or "DINNER · THURSDAY" in the category accent color, item name (22 pt bold), close ✕.
- If one-off: tag "One-off · this week only".
- Notes (rich text), then ingredients as a bulleted list if any.
- **Open Recipe** button if `recipeUrl` exists (shows domain; opens in a new tab).
- If one-off: **Save to my Meal Plan** button (bookmark-plus icon) with helper "Adds it to ‹Category› so you can pick it again in future weeks." → sets `isOneOff = false`; button changes to a "Saved to Meal Plan" confirmation state.
- For a Dinner night: **Add more items** (5.5.1), then **Change** (→ Night sheet for that night) and **Clear night** text buttons.
- **Done**.

#### 5.5.1 Extras on a dinner (owner request 2026-12-14; Figma "Dinner sheet · add sides & extras")
Sides, snacks, drinks… from other categories that go with one dinner.
- **Quick-look of a Dinner night:** divider, label "Add more items", one tinted card per extra (its category name in caps, item name, chevron → that category's checklist), then a dashed **+ Add from your plan** card.
- **Add to ‹Dinner› sheet:** Cancel · "Add to ‹Dish›" · Done (shown once something changed). "What are you adding?" then every non-Dinner category in category order: swatch, name, "1 added · 7 items", chevron.
- **‹Category› page:** Back · category name · Done. Search "Search your ‹category›", label "Pick as many as you like", the category's Meal Plan items (plus any one-off already on this dinner), round check per row. Taps apply at once; Done keeps them, Cancel restores the week as it was when the sheet opened. Closing goes back to the Quick-look.
- **This Week:** under the dinner's name, each extra as a dot in its category color + name, wrapping. Extras are not listed in their category's group and not counted.
- **Shopping List** (tucked in, owner request 2026-12-14, to keep the list from getting crowded): extras sit inside their dinner's block, after its ingredients. An extra with ingredients gets a small heading (category dot + name) with its ingredient rows under it; an extra with none is one checkbox line (name + dot). Each extra keeps its own checks. The dinner's circle and progress count the dinner and its extras together ("3 of 11 · Tuesday · with 2 extras"); tapping the circle checks the rest of all of them, or clears them all; the dish folds when all are done. Hide checked hides done extras. The group's "n dishes" counts dinners only.
- **Rules:** an extra follows its dish. Moving the dish to another night brings its extras; Clear night, Change (another dinner), a note on that night, or deleting the dinner removes them. The same item can go with several dinners and also be on This Week by itself. Stored as a `WeeklyPick` with `withPickId`.

### 5.6 Add a one-off sheet
- Nav: **Cancel** · "Add a one-off" · **Add** (disabled until name + category set).
- Helper: "For Thursday, Dec 3 only, unless you save it to your Meal Plan." (or "Just for this week, unless you save it to your Meal Plan." when no night).
- Fields: Name · Category pills (preselected from context) · Recipe link (optional) · Ingredients (optional, same component as 5.9) · Notes (optional) · **Save to my Meal Plan** switch (default off).
- On Add: create `Item(isOneOff: !switch)`, create the `WeeklyPick` (with the night if opened from a night). Undo banner "‹Name› added for this week".

### 5.7 Shopping List (tab 2)
**Header (fixed):** wordmark · "Shopping List" · **Hide checked** pill (toggle, persisted) · the Already have / Buying switch, with 12px below it before the divider. (The "8 of 24 checked · resets Sunday · Uncheck all" line was removed at the owner's request, 2026-12-07; checks still clear at the weekly reset.)

**Buying / Already have** (owner request 2026-12-07; replaced a swipe version the same day): a switch under the header — **Already have** (green check, token `--have-fill`) first, then **Buying** (blue check), in the order you shop; saved per phone (`DeviceSettings.shoppingCheckMode`, default Buying). Tapping an ingredient checks it in the current mode; tapping a checked one (either color) unchecks it. The dish circle checks the rest in the current mode. Both count as done; the dish line adds "· n already have". Uncheck all clears both. Stored as `WeeklyPick.haveIngredientIds` (never also in `checkedIngredientIds`).

**Derivation:** from this week's `WeeklyPick`s. Same grouping and order as This Week (Dinner first in night order, then the other categories in category order). `NightNote`s are excluded.

**Per category:** tinted header with name and "‹n› dishes" (no + Add).
**Per dish:**
- Dish row: round "check all" control with three states — **None** (empty circle), **Partial** (dash), **All** (filled check) — then dish name (17 pt semibold) and progress line: "2 of 4 · Sunday", "1 of 3 · Thursday · One-off", or "Got everything". A chevron collapses/expands ingredients.
- Ingredient rows (indented): rounded-square checkbox + ingredient text. Checked = struck through and muted; rows don't move when checked.
- Tapping the dish circle: if not all checked → check all; if all checked → uncheck all.
- When all are checked the dish collapses automatically (user can expand).
- Dish with no ingredients: one row, circle toggles `dishChecked`, progress "No ingredients · check when bought".
- **Do not merge** identical ingredients across dishes; each dish keeps its own list.
- **Hide checked** hides fully checked dishes and checked ingredient rows.

Checks are stored on the `WeeklyPick`. Editing an item's ingredients removes checks for deleted ingredients and leaves others intact.

### 5.7.1 Prep List (optional tab)
Figma "Prep v3 · your own prep schedule" (owner request 2026-12-17; replaces the earlier prep designs). Prep isn't tied to items: items carry no prep at all.
- **Two lists:** the **Prep plan**, the household's saved library of things they might prep (never cleared; names unique ignoring case and extra spaces; starts with 15 common items), and **this week's prep**, picked from it (one entry per item, checked or not; no amounts, dates or recipe links).
- **Settings › Prep** (under Dinner): **Prep List** switch, off by default ("Plan batch prep on its own schedule, separate from your weekly meals."), and when on a **Prep reset day** row (default Sunday, same picker as Reset day). Footer on: "On: adds a Prep List tab that clears on your prep reset day. Off: the tab is hidden, and nothing you’ve added is lost." Footer off: "Turn on to add a Prep List tab for batch prep on your own schedule." Off hides the tab and keeps all data; turning Prep off while on the tab goes to Settings.
- **Tab bar:** Prep on → This Week · Shopping List · **Prep List** (clipboard) · Meal Plan · Settings, equal widths. Prep off → the usual 4 tabs.
- **Prep tab:** "Prep List", a **Prep plan** pill (soft accent), "Resets ‹prep reset day›". One card of 56 pt rows: 24 pt checkbox and name. Tap toggles; checked rows are struck through and move to the bottom, unchecking moves them back. Last row **+ Add more**. Footer: "Check things off as you prep. The list clears on your prep reset day."
- **Empty:** a card with a clipboard icon, "Nothing to prep this week", "Tap Add to pick what you want to prep this week." and **Add**.
- **Add to this week** (sheet, like the Spices picker): "Tap what you want to prep this week. To add or change items, use Prep plan." Every Prep plan item as a pill, alphabetical; this week's items start picked. Pick-only: no text field, no Edit. **Add** sets this week's list to exactly what's picked (kept items keep their place and check; new ones go at the end); swiping down closes without changes. An empty Prep plan shows "Your Prep plan is empty" with Edit Prep plan.
- **Prep plan** (sheet): Close · Prep plan · **Edit**; "Everything you might prep. Tap Edit to add, rename or remove items."; a read-only list, alphabetical, 48 pt rows.
- **Edit Prep plan:** Cancel · Edit Prep plan · **Done**. "Add something new" field + **Add** (return adds too; duplicate → "That’s already in your Prep plan"). Rows rename inline (tap the name) and have a remove ✕. Done saves everything; Cancel throws it all away. Renames show on this week's list; removed items leave it.
- **Reset:** this week's list clears at 12:00 AM on the prep reset day, separately from the Weekly Reset (5.8). Changing the prep reset day moves the current list to the new schedule instead of clearing it.
- Stored on the shared household row (`prepEnabled`, `prepResetWeekday`, `prepPlan`, `prepThisWeek`), so it syncs with no server change. Database v5 moved every earlier prep name (the household Prep ahead list and names on items) into the Prep plan and removed `item.prep`, the on-hand counts and the old week's check-offs.

### 5.8 Meal Plan (tab 3; 4 with Prep on)
**Fixed top area:** wordmark · "Meal Plan" · **Reorder** pill · subtitle "Pick a category to add to this week · 11 picked" · and, when the planner is on, the **pinned Dinner card**: white, raised, pink top band (6 pt), eyebrow "MAIN MEAL · ALWAYS FIRST", "Dinner" (28 pt), "15 items", status "✓ 6 of 7 nights planned", chevron. Tap → Category screen for Dinner.

**Scrolling area:** "OTHER MEALS" label, then a 2-column grid of category cards (tint background, left-aligned): name (20 pt bold) → "9 items" → status line always present ("✓ 2 this week" in accent or "None this week"). Last tile: dashed "New category". Floating **+** (58 pt) → New Item sheet.

The pinned Dinner card shows with the planner on or off (off: "2 of 7 dinners planned").

**Reorder screen:** list of categories as tinted rows with drag handles; **Done** pill. Dinner is always shown first, locked (white row, pink left bar, "Always first", no handle). Order drives Meal Plan, This Week and Shopping List.

**Category screen** (tap a card): back "‹ Meal Plan", color stripe + category title, subtitle "12 to choose from · 3 this week".
- "ON THIS WEEK" box: chips of this category's picks; tap a chip (with ✕) to remove it from This Week; **Clear** link removes all of this category's picks.
- "ADD TO THIS WEEK" list: rows with **+** (add), tap row → Item card, pencil → Edit Item.
- Dinner with the planner off: tapping **+** puts it in the first open spot of the 7 (undo banner); if all 7 are taken, the picker below opens as "Replace which dinner?" with chips 1–7.
- Dinner with the planner on: tapping **+** opens a compact night picker (7 night chips; taken nights show their dinner and are replaced on selection, with undo). This picker is **not yet drawn in Figma** — reuse the night-chip styling from the Figma "Which night?" history (chips 81×56, selected = accent fill).

### 5.8.2 Batch import (owner request 2026-12-17)
Add many dishes to **one category** at a time, usually from a list an AI writes. Categories can't be mixed in one import.
- **Where:** **Import** at the top right of the category screen, across from "‹ Meal Plan". On Dinner it follows the tab: Staples adds staples; Recipe Box adds to the Recipe Box.
- **Sheet "Import to ‹Category›"**: 1. **Get your list from an AI**: **Copy prompt** copies a prompt that names the category, lists the household's tags and spices, tells the AI to ask a few questions first, then to answer only in the format (if copying fails the prompt is shown to copy by hand). 2. **Paste what it gives you**: a text box and a **Paste** button; "Found 4 dishes." **Check 4 dishes** goes on.
- **Format** (plain labeled text; only the name line is required): `# Name`, then optional `Recipe:`, `Tags:` and `Spices:` (commas), `Ingredients:` (one per line, any bullet), `Notes:` (lines starting "- " become bullets). Text before the first `# `, code fences and **bold** labels are ignored; text after a closing code fence is ignored.
- **Check your list:** each dish with a summary ("4 ingredients · 1 spice · 2 tags · notes") and a tick; tap to leave one out. A name already in the category (or repeated in the paste) starts left out with "Already in ‹Category›". New tags and spices are shown ("New tag: Quick") and added to the household lists on import. **Import 4 dishes** saves them all; undo banner. Up to 100 dishes per paste.
- Ingredients follow Settings › Add recipe amounts, as in Paste a list.

### 5.9 Items — New Item / Edit Item / Item card / Paste ingredients
**New Item** (from Meal Plan +) and **Edit Item** (from pencil or Item card → Edit): one full-height sheet (Figma "New Item · calmer layouts").
- **Nav:** Cancel · New Item / Edit Item · **Save**. Save is disabled until Name has text and is the only thing that writes the item; Cancel (or swiping the sheet down) drops every change, detail screens included.
- **Name:** borderless Fraunces 28 field with an underline, placeholder "Name this item", focused on New Item.
- **Category:** a dropdown row (color dot, name, chevron). Its menu opens 6 pt under the field: 44 pt options with a check on the selected one, a divider, then **+ New category**, which opens the New Category sheet and selects what it makes. Default: the category the user came from, else Dinner. VoiceOver: "Category, Dinner, pop-up button".
- **Add details** (optional): four cards, **Recipe link · Ingredients · Notes · Tags**. Empty cards show "+ Add"; filled cards show a summary and a chevron: the recipe's domain; "4 ingredients · 4 spices"; "Added"; tag names with commas. Each card is one button for VoiceOver ("Ingredients, 4 ingredients · 4 spices, button"; "Notes, empty, button").
- Edit only, below the cards: **Move to Staples** (Recipe Box dishes) and the remove button (Remove from Meal Plan / Remove from This Week / Delete forever; undo banner).
- **Detail screens** slide in inside the same sheet: ‹ New Item (or ‹ Edit Item) · title · **Done**. Back and Done both return to the main screen keeping the changes in the draft; nothing is saved until Save.
  - **Recipe link:** one field with a link icon and a clear ✕, focused on open; helper "Paste a link to the recipe. On the Ingredients screen you can pull the ingredient list straight from it."
  - **Ingredients:** a list card of rows (editable text + ✕), "+ Add ingredient" (return adds the next row); **Paste a list** and **Get from recipe** (disabled with no recipe link); helper text. Below, **Spices**: a list card of the dish's spices with ✕ and "+ Add spice", which opens the Spices sheet (chips, "Add another spice", Edit to rename or delete; changes apply to the household list and every dish using the spice). Spices stay separate from ingredients: not checked off, not counted in progress. Blank ingredient rows are dropped.
  - **Notes:** the rich text editor (Bold, Italic, Bulleted list, Link), about 380 pt tall, focused on open; helper "Anything to remember when you make it." Stored as `RichText` JSON (never raw HTML); rendered without `dangerouslySetInnerHTML`.
  - **Tags:** "New tag" field with **+ Add** (adds it to the household's tags and turns it on for this dish); "Your tags" chips (44 pt; on = soft accent fill, accent border and a check); helper "Tap to add or remove. Tags help you sort your lists, like Fall or Kids."
- Add a one-off (This Week) keeps its own form with the ingredients field and Spices line.

**Item card** (tap item name in Meal Plan): Edit · Done. Name (30 pt); a row with the category pill, "On This Week" if picked, and tag pills; **Open Recipe** button; an **Ingredients** card (count, bullets, then a Spices label with pills, then "Check these off on your Shopping List."); a **Notes** card. Empty cards are left out; when there's nothing at all it says "No recipe link, ingredients or notes yet. Tap Edit to add them."

**Paste ingredients sheet:** Cancel · "Paste ingredients" · **Add ‹n›**. Text area prefilled from the clipboard if it contains text; live preview "WILL ADD · 5 ingredients" listing cleaned lines; footer "Bullets, numbers, headings like "Ingredients" and blank lines are removed. Each remaining line becomes one ingredient, word for word."; primary button **Add ‹n› ingredients** appends to the item.

### 5.10 Settings (tab 4; 5 with Prep on)
Sections, in order:
1. **Appearance** — segmented Light / Dark / System.
2. **Dinner** — **Weekly dinner planner** switch with subtitle "Plan dinner night by night, Sunday to Saturday." Footer: "Dinner always has 7 spots at the top of This Week, for dishes, one-offs or notes. On: each spot is a night, Sunday to Saturday. Off: just 7 dinners for the week, no days."
3. **Weekly Reset** — Reset day (default Sunday), Reset time (default 12:00 AM). Footer: "This Week clears automatically and everything goes back to your Meal Plan."
4. **Reminder** — Menu reminder switch (default off), Day (default the day before reset), Time (default 9:00 AM). Footer shows the reminder text and "Shows when you open Menu by Tidy Folk."
5. **Categories** — "Manage categories" row with color stripes and count → Categories screen.

**Categories screen:** "‹ Settings", "Categories", subtitle "Tap a category to rename it, change its color, or delete it." 2-column grid of tinted cards with "✎ Edit" (no item counts) + dashed "New category".
**Edit Category sheet:** Cancel · Edit Category · Done; Name; Color (selected color name on the right) with a 5×4 grid of the 20 swatches (selected = dark check + ring; for Dinner a read-only "Tidy Folk blue" row instead, 9.2.1); Preview rows for light and dark mode; **Delete Category** (red) with "You'll choose whether to move its ‹n› items or delete them." Deleting prompts: move items to another category, or delete them. The last category can only be deleted if empty. The Dinner category can never be deleted (no Delete button; footer explains it can be renamed but not deleted).

---

## 6. Business rules

### 6.1 Week and weekly reset
- `weekStart` = most recent occurrence of `resetWeekday` at `resetTime`, local time zone. Nights 0–6 are offsets from `weekStart` (default Sun–Sat).
- At reset: delete all `WeeklyPick`s and `NightNote`s of the previous week and clear Shopping List state. Items are never deleted; unsaved one-offs stay hidden from Meal Plan and live in Meal History (6.4.1).
- Run the reset on launch, on every return to the app (`visibilitychange` → visible), and once a minute while open: if `now >= nextReset(after: lastResetAt)`, reset and set `lastResetAt`. There is no background task on the web.
- Changing reset day/time recomputes `weekStart` for display; it does not trigger a reset by itself.

### 6.2 Weekly dinner planner
- Owner decision 2026-12-07: the switch only decides whether Dinner's 7 spots are weekdays. Dinner stays special either way (card first, 7 spots, one-offs, notes; never a normal category).
- On (default): the spots are the nights of the week (Sun–Sat from the reset day).
- Off: the same 7 spots, numbered "Dinner 1"–"Dinner 7", no days or dates, no "Today".
- Switching keeps everything: spot n is night n in storage, so a dinner on Tuesday becomes Dinner 3 and back.
- Dinner picks with no `night` (made by older versions, when off meant "normal category") are listed under the Dinner card in a muted "No night yet" ("Not in the 7 yet" when off) sub-list until assigned.

### 6.3 Nights
- One thing per night. Assigning an item to a taken night replaces what was there (undo banner restores it).
- Moving an item that is on another night clears that other night.

### 6.4 One-offs
- Created only from "Add a one-off". Show the "One-off" tag everywhere on This Week, Quick-look and Shopping List.
- "Save to my Meal Plan" (switch at creation or button in Quick-look) sets `isOneOff = false`; it then appears in Meal Plan under its category.
- Unsaved one-offs are kept (not deleted at the reset or by Clear Now); they live in Meal History (6.4.1).

### 6.4.1 Recipe Box (was "Meal History")
- Renamed to **Recipe Box** (owner request 2026-12-07). Same contents: every dish not on the Meal Plan (one-offs and removed meals). Code and the `#/meal-plan/history` route keep the old name.
- **Tags** (owner request 2026-12-07): the household's own list, starting empty (the four seasons the first version added are removed by the v3 upgrade if no dish used them); add, rename and delete like spices (5.9). Unlike spices, tags keep the household's own order (owner request 2026-12-07): new tags go last, and in Edit tags you drag a tag by its ≡ handle (left of the name), like Reorder; that order is the order of the By tag sections. A dish's tags are set in New/Edit Item ("Tags" field, after Notes).
- **Sort** (owner request 2026-12-07): one toolbar row — the search field ("Search") fills it, then two 44 pt icon buttons: **sort** (up/down arrows; native picker) and **tags** (tag icon; opens Edit tags; reads "Make tags" with text while there are none). The current sort shows as the list heading ("A–Z · 12"); By tag shows the section headings instead. Options: **By tag** (default) — a section per tag, in the household's tag order, dishes A–Z inside, then **Other** for dishes with no tag; a dish with two tags is in both sections; empty sections are hidden. **A–Z**. **Newest first**. **Fewest ingredients** (rows show "3 ingredients") for easy nights. The choice is remembered on this phone (`recipeBoxSort`, not synced). Rows show their tags after the date.
- **On every category list** (owner request 2026-12-14): Dinner › Staples and every other category's list have the same toolbar (search, sort, tags) and the same sorts, over the dishes still to add. Same shared tag list. Their sort is remembered on this phone separately from the Recipe Box's (`staplesSort`, default **A–Z**, so the list looks as before until you change it); with A–Z and no search the heading stays "Your staples" / "Add to this week". Other categories still have no Recipe Box tab.
- **+ follows the tab** (owner request 2026-12-07): on Dinner › Staples the + makes a staple ("New Item"); on Dinner › Recipe Box it makes a meal straight into the Recipe Box ("New in Recipe Box"; saved with `isOneOff = true`, not on This Week).
- **On This Week box folds** (owner request 2026-12-07, every category screen): its title "› On This Week · 3" is a button that folds and unfolds the chips (chevron turns; Clear hides while folded). Open by default; the choice is remembered on this phone (`onThisWeekCollapsed`).
- **Inside Dinner** (owner request 2026-12-07): Meal Plan › Dinner shows the **On This Week** box first, then a two-way switch **Staples · 13** | **Recipe Box · 4**. Staples is the normal category screen ("Your staples"); Recipe Box is the same list as the Meal History screen, only Dinner dishes, without the category name. Other categories don't have it yet.
A record of every dish that isn't on the Meal Plan: one-offs, and meals removed from the Meal Plan. Nothing is deleted unless deleted from Meal History itself.
- **Removing** an item (Edit Item → **Remove from Meal Plan**, or **Remove from This Week** for a one-off on This Week) takes it off the Meal Plan and This Week, sets `isOneOff = true` and `removedAt`, and keeps its ingredients and notes. Undo banner. For a dish already in history the button is **Delete forever**.
- **Screen:** `#/meal-plan/history` (all categories). Since 2026-12-07 there is no link to it under the category grid (owner request); Dinner's history is inside Dinner, and every add sheet has "Add a meal from your history". Search; rows newest first (by `removedAt`, else `createdAt`) showing only the meal's name — no date, category, tags or counts underneath (owner request 2026-12-07). Per row: **+** puts it on This Week (Dinner: Night picker when the planner is on, first open spot when off), **✎ Edit** opens Edit Item, which for a Recipe Box meal has a **Move to Staples** button above Delete forever (saves the edits, `isOneOff = false`, older copies removed, undo banner; owner request 2026-12-07 — replaced the row's Save button), tap opens notes, swipe left deletes for good (undo banner). Dishes on This Week are left out (except ones added from this screen, until you leave).
- **Add sheets:** Add to ‹Category› and the Night sheet end with an **Add a meal from your history** button (shown when that category has history). It opens a "Your history" sheet on top: search plus that category's history, newest first. Tapping one adds it to This Week (Night sheet: sets the night and closes both) without putting it back on the Meal Plan. One-offs written this week aren't listed.
- The same name in the same category shows once (newest); Save/Delete also remove the older copies. A name already on the Meal Plan in that category is left out.
- Deleting a category without moving its items still deletes them (history needs a category).

### 6.5 Ingredient paste parser (pure function, unit tested)
`parseIngredientLines(text: string): string[]`
1. Normalize line endings; split on newlines.
2. For each line: trim whitespace; remove one leading list marker: `•`, `·`, `-`, `–`, `—`, `*`, `▪`, `◦`, `[ ]`, `[x]`, `☐`, `✓`, or numbering `1.`, `1)`, `(1)`, `a.`, followed by spaces.
3. Drop the line if empty, or if it equals "ingredients" / "ingredients:" (case-insensitive), or if it ends with ":" and has ≤ 40 characters (section headings like "For the sauce:").
4. Keep everything else **exactly as written** (no rewording, no unit conversion, no merging).

Test cases (input → output):
- `"INGREDIENTS\n1. 2 lb chicken thighs\n• 3 limes, juiced\n- 1 cup crumbled cotija\n\n* 12 street taco tortillas\nSalsa verde (mild)"` → `["2 lb chicken thighs","3 limes, juiced","1 cup crumbled cotija","12 street taco tortillas","Salsa verde (mild)"]`
- `"For the sauce:\n(1) 2 tbsp soy sauce"` → `["2 tbsp soy sauce"]`
- `"   \n\n"` → `[]`

### 6.6 Get from recipe (no AI)
1. Requires `recipeUrl`; if missing, the button prompts "Add a recipe link first" and focuses the field.
2. The app calls the recipe Worker (`recipe-worker/`, Cloudflare): `GET /?url=<recipe url>`. The Worker accepts only `http(s)` URLs, fetches the page with a 10 s timeout and a normal browser User-Agent, refuses responses over 5 MB, and returns the HTML with CORS headers for the app's origin. It stores nothing.
3. In the app (pure function in `src/domain/`, unit tested): find every `<script type="application/ld+json">` block; parse JSON. Handle a single object, an array, and an `@graph` array.
4. Find the object whose `@type` is `"Recipe"` or an array containing `"Recipe"`. Read `recipeIngredient` (array of strings); fall back to `ingredients` if present.
4a. **No JSON-LD** (owner request 2026-12-07: blogs put the recipe below a long story): read the page itself (`src/domain/recipeHtml.ts`). Candidates, in this order: microdata (`itemprop="recipeIngredient"`), recipe-card plugins (WP Recipe Maker, Tasty, Mediavine Create, `.ingredients li`…), and the list under any "Ingredients" heading — read until an "Instructions / Directions / Method…" heading, the next heading of the same or higher level, or the first full-sentence step. Sub-headings ("For the sauce") are skipped. Notes and servings lines are dropped. Each candidate is scored (lines with amounts/units count, prose counts against); the best wins, the lower one on a tie. Still no AI and nothing stored.
5. Decode HTML entities, trim whitespace, drop empties.
5b. **Leave some out** (owner request 2026-12-07): every line in the preview is a toggle — filled check = will be added; tap to leave it out (empty circle, crossed off, muted); tap again to bring it back. Header reads "WILL ADD 3 of 5 · tap one to leave it out"; Add counts only checked lines.
5a. **Add recipe amounts** (Settings › Recipes, household setting, default **off**; owner request 2026-12-07): when off, each imported line (Get from recipe and Paste a list) is cut down to what to buy (`src/domain/ingredientName.ts`): parentheses, everything after the first comma, "to taste"/"optional", then leading amounts, ranges, units, sizes and "of" are removed and the first letter capitalized; the fraction slash (1⁄2), "1 & 1/2", "1 and 1/2", ranges like "1 1/2 - 2", "Name: amount", a leading "uncooked" and trailing * are handled too — "1.5 to 2 cups orzo, uncooked" → "Orzo". A line that would end up empty is kept whole. The preview shows the cut-down names. Typing an ingredient by hand is never changed. Show the same preview sheet as Paste ("WILL ADD · ‹n› ingredients", source line "From ‹domain›") and add on confirm.
6a. If the site refuses the server (it answers 401/402/403/429; some big recipe publishers block servers at times): "‹domain› doesn't let apps read its recipes. Open the recipe, copy the ingredients, then paste them here." with **Open recipe** and **Paste a list**.
6. If no list is found or the request fails: message "Couldn't find an ingredient list on this page. You can paste it instead." with a **Paste a list** button.
Use `DOMParser` / regex; no HTML-parsing dependency.

### 6.7 Reminder (in-app)
Web apps on iPhone can't schedule local notifications, so the reminder is a banner inside the app: when the reminder is on and the app is opened (or returned to) at or after this week's reminder day and time, show "Time to pick your menu for the week!" with **Open Meal Plan** and a dismiss ✕, once per week (`lastReminderShownAt`). No permission prompt.

### 6.8 Undo
Keep the last undoable action in memory with a ~5 s expiry; undo restores the affected records exactly (including night assignments and shopping checks).

---

## 7. Components (build once, reuse)

| Component | Figma name | Notes |
|---|---|---|
| Wordmark | Wordmark | Tidy Folk TF monogram (28 tall, ~41 wide) + "Menu" (Brand/Wordmark, text/primary), 7 apart, centered. Monogram layers: T text/primary, F accent/text, leaf brand/leaf, so it follows dark mode. One accessible name: "Menu by Tidy Folk". Source SVGs in `branding/`. |
| Tab bar | Tab bar | Fixed bottom bar with safe-area padding; match Figma colors/labels/icons. |
| Dinner card | Dinner (main) · Sun–Sat | Outline in Dinner accent, shadow, eyebrow, 7 night rows. |
| Night row | Night · ‹Day› · … | Day column 46 pt + content; states: dish, one-off, note, open, highlighted. |
| Category group | Group · ‹Name› + Category header | Tinted header (name, count, + Add toggleable). |
| Plan row | Item · ‹Name› | Name only; tap → Quick-look; swipe → remove. |
| Add item row | Meal Plan / Add item row | States Idle / Added (+ morphs to check). |
| Category card | Meal Plan / Category card | Picked / None status line. |
| Shopping dish row | Shopping / Dish row | None / Partial / All. |
| Shopping ingredient row | Shopping / Ingredient row | Unchecked / Checked. |
| Undo banner | Undo banner | Message + Undo. |
| Pill button | Pill · … | 36 px, fully rounded; filled (accent text color bg) or soft (surface bg). |
| Section break | Section break · Also this week | Label + 2 pt full-width line, ~50 pt above. |

---

## 8. Accessibility (WCAG 2.1 AA)

- Contrast ≥ 4.5:1 for text, ≥ 3:1 for large text and meaningful non-text marks, in light and dark. The palette in 9.2 meets this when used as specified.
- Color is never the only signal (names on categories, strikethrough on checked rows, check marks on selected pills/swatches, "One-off" text tag).
- Tap targets ≥ 44×44 px.
- Screen-reader labels (`aria-label`, roles, live region for the undo banner), e.g. "Tuesday, December 1, no dinner planned. Plan dinner." · "Friday, note: Birthday dinner out" · "Chicken Tacos, 2 of 4 ingredients checked" · "Check all ingredients for Chicken Tacos" · "Cotija, not checked" · "Remove Turkey Wraps from This Week". Every swipe action also has a visible or screen-reader-reachable button. Reorder offers move up / move down buttons.
- Text zoom: sizes in `rem`; rows and cards grow; text wraps, never truncates to a single line in lists.
- `prefers-reduced-motion`: replace the + morph and collapse animations with fades.
- Haptics: `navigator.vibrate(10)` where supported (not on iPhone); no fallback needed.

---

## 9. Design tokens

### 9.1 App colors (Light / Dark)
Tidy Folk brand colors (rebrand 2026-12-08). Neutral shadows use ink #1C1E1B; the FAB shadow uses #186AA6.

| Token | Light | Dark | Use |
|---|---|---|---|
| bg/page | #FFFFFF | #1C1E1B | Screen background, Dinner card |
| bg/surface | #F4F6F8 | #33362F | Rows, inputs, groups |
| bg/raised | #FFFFFF | #3C403A | Chips, expanded notes, + Add pill |
| border/divider | #E4E7E1 | #3C403A | Dividers, borders |
| border/strong | #6B7069 | #A3A79F | Dashed tiles, unchecked controls, section line |
| text/primary | #1C1E1B | #F4F6F8 | Primary text |
| text/secondary | #5A5F58 | #B9BDB6 | Secondary text on white |
| text/on-tint | #3C403A | #C9CDC6 | Secondary text on tints |
| text/checked | #6B7069 | #A3A79F | Checked rows (struck through) |
| accent/fill | #186AA6 | #0877C8 | FAB, checks, switches (fills and large text only) |
| accent/text | #0C5388 | #A9CBE6 | Links, text buttons, small blue icons, primary buttons |
| accent/soft | #DDE6ED | #0C3051 | Soft buttons, tags, pressed rows |
| accent/on | #FFFFFF | #FFFFFF | Text/icons on accent |
| banner/bg | #1C1E1B | #F4F6F8 | Undo banner |
| banner/text | #F4F6F8 | #1C1E1B | Undo banner text |
| banner/action | #A9CBE6 | #0C5388 | "Undo" |
| danger/bg | #FAECE4 | #FAECE4 | Delete buttons |
| danger/text | #914328 | #914328 | Delete buttons |
| control/off | #D9DDD6 | #5A5F58 | Switch off, grabber |
| scrim | #0C3051 @ 40–55% | #0C3051 @ 40–66% | Behind sheets and Quick-look |
| brand/leaf | #7FA7C9 | #CFE0EE | Logo leaf only |

### 9.2 Category palette (20 colors)
Roles: **swatch** = color picker only · **tint** = light-mode card/header background · **accent** = light-mode stripes, selected borders, Dinner outline, eyebrows · **dark text** = category name and accents in dark mode. In dark mode, cards use #33362F and headers use #3C403A; the name uses dark text. In light mode the name is #1C1E1B.

| Key | Name | Swatch | Tint | Accent | Dark text |
|---|---|---|---|---|---|
| red | Red | #F87171 | #FEE2E2 | #DC2626 | #FCA5A5 |
| orange | Orange | #FB923C | #FFEDD5 | #C2410C | #FDBA74 |
| amber | Amber | #FBBF24 | #FEF3C7 | #B45309 | #FCD34D |
| yellow | Yellow | #FDE047 | #FEF9C3 | #A16207 | #FDE047 |
| lime | Lime | #A3E635 | #ECFCCB | #4D7C0F | #BEF264 |
| green | Green | #4ADE80 | #DCFCE7 | #15803D | #86EFAC |
| mint | Mint | #34D399 | #D1FAE5 | #047857 | #6EE7B7 |
| teal | Teal | #2DD4BF | #CCFBF1 | #0F766E | #5EEAD4 |
| aqua | Aqua | #22D3EE | #CFFAFE | #0E7490 | #67E8F9 |
| sky | Sky | #38BDF8 | #E0F2FE | #0369A1 | #7DD3FC |
| blue | Blue | #60A5FA | #DBEAFE | #2563EB | #93C5FD |
| periwinkle | Periwinkle | #818CF8 | #E0E7FF | #4F46E5 | #A5B4FC |
| lavender | Lavender | #A78BFA | #EDE9FE | #7C3AED | #C4B5FD |
| purple | Purple | #C084FC | #F3E8FF | #9333EA | #D8B4FE |
| orchid | Orchid | #E879F9 | #FAE8FF | #C026D3 | #F0ABFC |
| pink | Pink | #F472B6 | #FCE7F3 | #DB2777 | #F9A8D4 |
| rose | Rose | #FB7185 | #FFE4E6 | #E11D48 | #FDA4AF |
| caramel | Caramel | #D9A066 | #F3E8DC | #9A5B2E | #E2BE9A |
| sand | Sand | #D6C7B0 | #F5F5F4 | #78716C | #D6D3D1 |
| slate | Slate | #94A3B8 | #E2E8F0 | #64748B | #CBD5E1 |

### 9.2.1 Dinner brand color
A fixed set `dinner`, not in the color picker and never stored on a record.

| Role | Light | Dark |
|---|---|---|
| swatch | #186AA6 | #186AA6 |
| card / tint | #ECF1F6 | #33362F |
| header | #DDE6ED | #3C403A |
| name | #1C1E1B | #A9CBE6 |
| accent | #0C5388 | #A9CBE6 |

The Dinner category is **always** drawn with this set (Dinner card, eyebrow, shadow tint, Meal Plan tile, Reorder locked row, pills, headers), with the weekly dinner planner on or off and whatever its stored color (owner decision 2026-12-08). Its color can't be chosen: the Edit Category sheet shows a read-only "Tidy Folk blue" row instead of the color picker, with the caption "Dinner always has the brand color so the main meal stands out." Render-time rule only; the stored colorKey is never changed.

### 9.3 Typography (Figtree unless noted)
Letter spacing in % of the font size. Sentence case everywhere; nothing is uppercased by style.

| Style | Font | Size / line height | Tracking | Use |
|---|---|---|---|---|
| Title/Screen | Fraunces SemiBold | 34 / 40 | −1.5% | Screen titles |
| Title/Sheet item | Fraunces SemiBold | 30 / 36 | −1.5% | Item card name |
| Heading/Detail | Fraunces SemiBold | 18 / 22 | 0 | Detail cards on New Item, card headings on the Item card |
| Dinner card title | Fraunces SemiBold | 28 / 32 | −1% | "Dinner" on This Week and Meal Plan |
| Title/Pop-up | Fraunces SemiBold | 22 / 28 | −1% | Quick-look, sheet titles |
| Heading/Category card | Fraunces SemiBold | 20 / 26 | −0.5% | Meal Plan tiles |
| Heading/Category group | Fraunces SemiBold | 19 / 24 | −0.5% | Group headers |
| Nav/Bar title | SemiBold | 17 / 22 | 0 | Sheet nav titles |
| Nav/Bar action (strong) | Regular (Bold) | 17 / 22 | 0 | Cancel (Save/Done/Add) |
| Body/Item | Medium | 16 / 22 | 0 | Item names |
| Body/Regular | Regular | 16 / 155% | 0 | Notes, paragraphs, inputs (17/24 in inputs) |
| Caption/Regular | Regular | 14 / 20 | 0 | Subtitles, progress (13 for footers) |
| Caption/Strong | SemiBold | 14 / 20 | 0 | Pills, text buttons |
| Label/Section, Eyebrow | Fraunces Italic | 15 / 20 | 0 | Section labels, eyebrows, field labels ("Also this week", "This week’s plan") |
| Label/Tab | Medium | 11 / 13 | 0 | Tab labels, dates, tags (Bold) |
| Brand/Wordmark | Fraunces SemiBold | 19 / 24 | −1% | "Menu" next to the TF monogram (7) |

### 9.4 Layout
Sizes written in pt anywhere in this spec mean CSS px (1 pt in Figma = 1 px).
Screen 390×844 reference. Side margins 20. Base spacing 8. Grid gap 12. Group gap 22. Radii: Dinner card 20, groups 16, cards 18, inputs 12, sheets 22 (top), pills full. Rows ≥ 52 pt (night rows 58, ingredient rows 44). Tab bar 49 px plus the bottom safe area. FAB 58 pt circle, 20 pt from the right edge, above the tab bar.

### 9.5 Motion
+ → check morph ~450 ms then row state change; check draw-in; dish collapse ease-in-out 250 ms; undo banner slides up and fades out after ~5 s; sheets slide up from the bottom (Household's `BottomSheet`). Respect reduced motion.

---

## 10. Build order (milestones for Claude Code)

Work through these in order. Finish each "Done when" list (including tests) before starting the next. Commit after each milestone.

**M1 — Project and design system**
- Vite + React + TS project like Household (PWA manifest, GitHub Pages workflow, oxlint, Vitest), Figtree, `tokens.css` (9.1, 9.2 light/dark), text-style classes (9.3), `CategoryColorKey` type for the 20 keys, tab bar shell with the four tabs.
- Done when: a debug "Style Guide" route renders all colors in light and dark and all text styles, and they scale with browser text size; `npm test` and `npm run build` pass.

**M2 — Data model and seed**
- Dexie schema (section 4), first-launch seed (Dinner category), preview sample data matching Figma (Chicken Tacos, Sheet-Pan Salmon, Shrimp Stir-Fry, Lemon Garlic Chicken, Pasta Night, Spinach Lasagna one-off, Lunch, Snacks…).
- Done when: unit tests cover the invariants (one Dinner category, one thing per night, no duplicate picks).

**M3 — Meal Plan and items**
- Meal Plan tab (pinned Dinner card when planner on, grid, Reorder, Category screen), New/Edit Item sheets with rich-text notes, Notes view, categories CRUD in Settings with the 20-color picker.
- Done when: create, edit, delete (with undo) items and categories; reorder persists; Dinner can never be deleted.

**M4 — This Week**
- Dinner card with 7 nights, Night sheet, Note sheet, Add a one-off, Add to ‹Category›, Quick-look (incl. Save to my Meal Plan, Change, Clear night), Show notes, Clear Now, undo banner, swipe actions, planner on/off behavior.
- Done when: the 6-step flow in Figma's "This Week" section works end to end; planner off/on preserves data per 6.2.

**M5 — Shopping List**
- Derivation, dish/ingredient checks (None/Partial/All), collapse, Hide checked, Uncheck all, no-ingredient dishes.
- Done when: unit tests cover derivation order, check-all toggling, partial state, and check cleanup after ingredient edits.

**M6 — Ingredients input**
- Ingredients field, Paste sheet with live preview, parser (6.5), recipe Worker + Get from recipe (6.6) with failure fallback.
- Done when: parser tests in 6.5 pass; JSON-LD extraction tests pass for: single object, array, `@graph`, `@type` as array, missing list.

**M7 — Reset, reminder, settings**
- Weekly reset (6.1) with launch/return/minute check, in-app reminder (6.7), appearance, planner switch.
- Done when: unit tests cover `weekStart`/`nextReset` across reset days, time zones and DST changes, and one-off cleanup.

**M8 — Polish**
- Dark mode pass against Figma dark screens, screen-reader labels and action buttons, reduced motion, empty states, Add to Home Screen check on iPhone.
- Done when: every screen in Figma's **Screens** page has a matching screen, verified side by side in light and dark.

---

## 11. Empty states and copy
- This Week, nothing planned (planner on): seven "+ Plan dinner" rows; "Also this week" hidden if no other picks.
- This Week, nothing at all (no longer reachable since 2026-12-07: the Dinner card always shows): "Nothing picked yet" · "Head to your Meal Plan to pick this week's meals." · **Open Meal Plan**.
- Shopping List empty: "Nothing to shop for yet" · "Plan a few meals on This Week and they'll show up here."
- Category with every item picked: "Everything's on This Week! Add something new or check your list."
- Meal Plan with only Dinner: the Dinner card plus the "New category" tile.

---

## 12. Out of scope (v1)
Accounts; grocery-store integration; AI of any kind; recipe storage beyond a link; nutrition; photos; merging duplicate ingredients; more than one thing per night; meal planning for other categories by day; history of past weeks.

---

## 13. Known gaps (decide during build; keep minimal and flag in the PR)
- Night picker when tapping + on a dinner from Meal Plan › Dinner (5.8) — no Figma frame yet.
- "No night yet" sub-list after re-enabling the planner mid-week (6.2) — no Figma frame yet.
- Quick-look "Change" / "Clear night" buttons for Dinner nights (5.5) — not drawn in Figma.
- "Get from recipe" failure state (6.6) — not drawn in Figma.
