# Menu by Tidy Folk

A personal, on-device meal catalog for weekly grocery planning, built as an installable web app (PWA). Same setup as Neatly Household.

- **Spec:** `SPEC.md` (behavior) · **Design:** Figma "Neatly Menu" (looks; not yet updated for the Tidy Folk rebrand, so SPEC.md section 9 and `branding/` win for colors, type and logo) · **Rules for Claude:** `CLAUDE.md`
- **Live:** https://rcourtneygrace.github.io/neatly-menu/

## Run it

```sh
npm install
npm run dev      # local dev server (also reachable from your phone on the same Wi-Fi)
npm test         # unit tests
npm run build    # production build into dist/
```

Pushing to `main` runs the tests, builds, and publishes to GitHub Pages (`.github/workflows/deploy.yml`).
The Style Guide (debug) is at `#/style-guide`, linked from Settings in dev.

## Layout

```
src/ui/          shared components: Wordmark, headers, TabBar, Icon, Sheet, undo banner, form controls, notes editor, ingredients field
src/features/    one folder per tab: this-week, shopping, meal-plan, settings (+ style-guide)
src/data/        Dexie (IndexedDB) schema and data access: seed, settings, categories, items, week (This Week rules), sample data
src/domain/      pure logic, unit-tested
src/styles/      tokens.css (colors, layout), type.css (text styles), base.css
src/assets/icons Figma Components → Icon/* as SVG
```

## Milestones (SPEC section 10)

1. Project and design system ✅
2. Data model and seed ✅
3. Meal Plan and items ✅
4. This Week ✅
5. Shopping List ✅
6. Ingredients input ✅ (Get from recipe needs the server, see below)
7. Reset, reminder, settings ✅
8. Polish

## Server: household sharing + Get from recipe

`server/` is one small Cloudflare Worker with a D1 database (same design as Neatly Household's sync server):

- **Household sharing**: `POST /households` makes an invite key `<householdId>.<secret>` (the only credential);
  `POST /sync` sends this phone's changes and returns newer ones. Newest change to a row wins.
- **Get from recipe**: `GET /recipe?url=<page>` returns the page's HTML so the app can read its JSON-LD ingredients.
- Only answers the app's own origins (rcourtneygrace.github.io and local dev). Recipe fetch refuses private
  addresses, 10 s timeout, 5 MB cap, stores nothing.

One-time setup (run from `server/`):

```sh
npx wrangler@4 d1 create neatly-menu-sync          # copy the database_id it prints into wrangler.toml
npx wrangler@4 d1 execute neatly-menu-sync --remote --file=schema.sql
npx wrangler@4 deploy                               # → https://neatly-menu-sync.neatly-household.workers.dev
```

Local testing: `npx wrangler@4 d1 execute neatly-menu-sync --local --file=schema.sql`, then `npx wrangler@4 dev --port 8787`,
with `VITE_SYNC_URL=http://localhost:8787` in `.env.local`.

### How sharing works in the app

- Synced (tables in `src/data/outbox.ts`): household (name, dinner planner, reset day/time), categories, items,
  ingredients, picks (with Shopping List checks) and night notes. Per phone, not synced: Appearance, reminder,
  Hide checked, last reset time.
- Every write to a synced table is noted in `syncOutbox` by a Dexie middleware; `src/data/sync.ts` sends it and
  fetches others' changes on start, on return to the app, when back online, every 30 s and shortly after edits.
- Two phones planning the same night, or adding the same meal, at once: the newer one wins on every phone
  (`src/domain/syncConflicts.ts`).
- Undo, Clear everything and Load sample meals delete by id, so other phones hear about them.
- Invite link: `#/join/<key>`. On iPhone, Safari and the Home Screen app keep separate data, so the join page
  explains pasting the invite in Settings › Join someone else's household (as in Neatly Household).
- "Send Menu by Tidy Folk to someone" shares the plain app link: they get their own blank copy.

## Decisions

- Search, sort and tags on every category list (owner request, 2026-12-14). Owner decisions: on Dinner › Staples and every other category's list; one shared household tag list. My calls: the toolbar is one shared component (`RecipeTools`) used by the Recipe Box too; category lists remember their own sort (`staplesSort`, default A–Z so nothing changes until you pick another), apart from the Recipe Box's (default By tag); the Tags field hint in Edit Item now says "to sort your lists".

- Extras on a dinner (owner request, 2026-12-14; SPEC 5.5.1, Figma "Dinner sheet · add sides & extras"). Owner decisions: extras go on the Shopping List but not in their category group on This Week; the same item can go with several dinners; extras follow the dish (move with it, go away with Clear night or Change); tapping an extra opens its category's checklist. My calls: an extra is a `WeeklyPick` with `withPickId` (database v4 drops the unique `[weekStart+itemId]` index), so the sync server needs no change; the card shows the category name ("SIDES"), not a singular ("SIDE") as in Figma; the dot uses the category's swatch color; on the Shopping List extras are tucked inside their dinner's block (changed 2026-12-14 because the list got crowded; the dinner's circle covers its extras, and extras with no ingredients are one checkbox line); every non-Dinner category is offered, including empty ones. Phones on an older version of the app should update before adding extras in a shared household: they don't know about extras and would show them as ordinary picks.

- Spices (owner request, 2026-12-02): one list per household, stored on the shared household row (30 to start; add, rename, delete — renames and deletes apply to every dish using the spice); a dish stores the names. Shown as a reminder line, never checked off. No Figma frame.
- Meal History (owner request, 2026-11-29): one-offs are no longer deleted at the weekly reset or by Clear Now, and removing a Meal Plan item moves it to Meal History (`isOneOff = true`, `removedAt`) instead of deleting it. Only deleting from Meal History is permanent. No Figma frame; the screen reuses the category screen's rows. Dishes deleted before this change are gone. Deleting a category without moving its items still deletes them.
- Built as a PWA instead of the SwiftUI app the original spec described (owner's choice, 2026-11-29). SPEC.md and CLAUDE.md were updated to match.
- Light/dark colors: light by default, dark under `prefers-color-scheme: dark` unless `<html data-theme="light">`, and always with `data-theme="dark"`. (An earlier `light-dark()` version didn't switch on iPhone Safari.) `.theme-light` / `.theme-dark` force one mode for previews.
- Category colors: `.cat--<key>` sets `--cat-bg`, `--cat-header`, `--cat-accent`, `--cat-name`, `--cat-swatch`; records store only the key.
- Footer captions (13 pt in SPEC 9.3) use a 13/18 line height; Figma gives no separate line height.
- Tidy Folk rebrand (owner request, 2026-12-08), visual only. The brief was written for an iOS app; web equivalents:
  - Name: install name "Menu by Tidy Folk", Home Screen label "Menu". User-facing "Neatly Menu" became "Menu by Tidy Folk" (or "Menu" where it means the Home Screen icon). Database name, sync server URL, package and repo names stay `neatly-menu` so phones keep their data and sharing keeps working.
  - Fonts: Fraunces from `@fontsource-variable/fraunces` (the opsz axis, so optical size follows the text size) rather than static .ttf files; the OFL license ships in the package. Letter spacing in `em`; sizes stay in `rem` so text follows the phone's text size.
  - Logo: the TF monogram is an inline SVG (`src/ui/Monogram.tsx`) with its three layers filled by tokens; the layer SVGs are in `branding/`. The F uses accent/text (#0C5388 light) as the brief says, not the #186AA6 of the source logo file.
  - Section labels and eyebrows share one style, so form field labels ("Name", "Color", "Preview") are Fraunces Italic too.
  - App icon: `branding/app-icon-menu.svg` rendered with square corners to 180/192/512 PNGs (`branding/AppIcon-1024.png` is the master). The 512 is also the Android maskable icon; its card reaches slightly past the round safe zone.
  - Dinner is always the brand blue, planner on or off, and its color can't be picked (owner decision 2026-12-08). Render-time rule (`displayColorKey` in `src/domain/categoryColors.ts`); the stored colorKey is left alone. With the color picker hidden, Dinner's Edit Category footer reads "Dinner can be renamed, but it can't be deleted."
  - Neutral shadows use ink (#1C1E1B) through `--shadow-rgb`; the browser theme color in dark mode is #1C1E1B.
- Figma icon exports included Figma's gray canvas square; it was removed so icons draw as masks in the text color.
- Data: week keys are local "YYYY-MM-DDTHH:mm" strings (src/domain/week.ts). Unique indexes back up the rules: one pick per item per week, one note per night.
- Setting a dinner or note on a taken night replaces what was there; the replaced dinner leaves This Week (SPEC 6.3).
- Item notes are stored as small JSON (paragraphs/bullets with bold, italic, links), never HTML.
- Settings → Developer (temporary, removed in M8): "Load sample meals" replaces everything with the Figma sample week, plus a Style Guide link. Shown on the live site too so it can be tried on the phone.
- Sample categories without names in Figma (Breakfast, Drinks, Sides items, a few extra Lunch/Snack items) use made-up meals.
- Dinner category can never be deleted, only renamed (owner decisions 2026-11-29 and 2026-12-08; SPEC updated).
- Undo copies the catalog tables before an action and puts them back exactly (src/data/undo.ts). Only the last action can be undone, for ~5 s.
- Meal Plan Dinner card status uses SPEC wording ("✓ 6 of 7 nights planned"; a note counts as planned) rather than Figma's "7 on This Week".
- Category screen: items you add stay in the list with a check until you leave the screen (as in Figma's "Burger Night" row); chips show this week's picks, one-offs included.
- Planner off (owner request 2026-12-07): Dinner keeps its card and 7 spots, numbered 1–7 instead of weekdays. Same storage (`night` 0–6), so switching never loses anything. Adding a dinner from Meal Plan or Meal History fills the first open spot; when all 7 are full, the night picker opens as "Replace which dinner?". Messages say "Tacos for dinner 3"; the Night picker chips show 1–7.
- Settings › App version: shows the build (git commit + time) and a **Check for updates** button that asks the service worker for a new version and reloads into it. Added because a Home Screen app can keep an old copy.
- Sheets and Quick-look focus themselves once when they open (not on every redraw), so typing in a sheet field isn't interrupted.
- Server is live at https://neatly-menu-sync.neatly-household.workers.dev (deployed 2026-12-07; D1 database `neatly-menu-sync`). The database id in `server/wrangler.toml` is an identifier, not a secret.
- Recipe Box toolbar condensed to one row (owner request): search + icon buttons, like the iOS pattern of a search bar with a trailing sort/filter button. New `tag.svg` icon drawn to match the set (2 pt stroke, round caps).
- Tag order: drag handles (≡) in Edit tags, same drag code as the category Reorder screen; screen readers get hidden Move up/down buttons. Handle is on the left so it isn't next to the trash button. Existing tag lists keep their current (alphabetical) order until moved.
- Recipe Box sort: "Fewest ingredients" is the extra option Claude suggested (owner asked for a third idea); the sort is a per-phone setting because it's a viewing preference. Dishes with no tag are under "Other" (owner didn't like "Untagged"); the tag filter chips were replaced by the sections.
- "Recipe Box" was picked as the new name for Meal History (owner asked for something like "All Meals"; that would suggest staples are in it too). Tags reuse the spice picker (`NamesSheet` in `src/ui/SpicesField.tsx`, data in `src/data/spices.ts` for both lists); "Tags" rather than "categories" so they aren't confused with Dinner/Lunch. Tags are only on New/Edit Item, not on Add a one-off, to keep that sheet short.
- Dinner › Staples / Recipe Box: a segmented control (same style as Settings › Appearance, moved to `components.css`) switches between them; it opens on Staples each time. The rows are the shared `HistoryList` component, also used by the Meal History screen.
- Night picker (Meal Plan › Dinner + with the planner on; not in Figma): "Which night?" sheet with 7 chips in a 4-column grid; taken nights show their dinner or note in italics and are replaced, with undo.
- Delete Category with items opens a second step in the sheet: pick a category to move them to, or delete them too (not drawn in Figma).
- Notes editor uses the browser's editing commands; pasted text comes in as plain text. Links are added with a small field under the toolbar. Only http(s) links are kept.
- Ingredients: a small drag handle on each row (not in Figma) for reordering; screen readers get Move up / Move down buttons. Paste prefills from the clipboard when the browser allows it.
- New category tiles pick the first color not used yet.
- This Week: Dinner card eyebrow uses Figma's "This week's plan" (SPEC said "MAIN MEAL"). Only categories with picks are shown.
- Add to ‹Category›: changes apply as you tap; Cancel puts This Week back as it was when the sheet opened.
- Swipe actions also exist as screen-reader buttons. The Weekly dinner planner switch was added to Settings early (rest of Settings in M7).
- Shopping List: Dinner is in night order (then dinners with no night). Progress shows "Tonight" for today's night. A checked dish with no ingredients reads "Got it". Uncheck all can be undone. The pill reads "Show checked" while checked items are hidden.
- Weekly reset runs on launch, on return to the app and every minute while open (no background task on the web). Undo covers settings too.
- Changing the reset day/time moves This Week's plan to the new week; dinners keep their calendar dates (a date outside the new week keeps the dinner under "No night yet"; a note there is dropped). The change shows an Undo banner. The reminder day follows the reset day while it is on its default (the day before).
- Reminder is an in-app banner above the tab bar (Open Meal Plan / ✕), once per week after the reminder day and time. Turning it on counts from that moment.
- Settings pickers are the phone's own pickers laid invisibly over each row.
- This Week has no Show notes button (owner decision); notes are in Quick-look.
- Settings › Developer also has Clear everything (keeps Dinner and settings; undoable).
- Layout: only the content area scrolls (`.app-shell__scroll`); the tab bar sits below it, so iPhone can't drag it along.
- The wordmark sits 28 px below the status bar so it's clear of iPhone's status bar blur.
- Settings › Household: editable name (default "My household"), invite / join / sync now / stop sharing.
- App icon is a placeholder (blue calendar check) until a real one exists.
- New Item / Edit Item redesign (owner request, 2026-12-15; SPEC 5.9, Figma "New Item · calmer layouts"). My calls: ingredient rows stay editable in place and the drag-to-reorder handle is gone from this screen (not in Figma); Back and Done on a detail screen both keep the changes; swiping the sheet down is the same as Cancel; the remove button keeps its three labels (Remove from Meal Plan / Remove from This Week / Delete forever) instead of "Delete Item"; "New in Recipe Box" keeps its title and its detail screens say ‹ New Item; the sheet is full height so screens don't make it jump; Get from recipe is disabled without a link, and its helper says to add one; the Name field uses the 28 pt Dinner title style and the card titles a new Heading/Detail style (18/22); Add a one-off keeps its old form (the doc says not to change other screens).
- Prep v3 (owner request, 2026-12-17; SPEC 5.7.1, Figma "Prep v3 · your own prep schedule") replaces Prep ahead on items and the earlier Prep List (counts, stock, "How many did you make?"). Everything lives on the shared household row, so no server deploy and older phones don't break; two phones checking off at the very same moment can overwrite each other (newest wins). My calls: the owner chose to carry over all 15 starter names plus every name used on a dish (migration v5); Prep plan ids come from the names so every phone migrates to the same plan; Add keeps already-listed items in place (with their check) and puts new ones at the end, alphabetical; changing the prep reset day re-dates the current list instead of clearing it; a rename to an empty name goes back to the old name, and a rename that matches another item is refused on Done; the Add picker with an empty Prep plan offers Edit Prep plan.
- Batch import (owner request, 2026-12-17; SPEC 5.8.2; no Figma yet, the owner wants to see the Import button at the top right first). Owner picked: one category per import, plain labeled text rather than JSON, duplicates skipped (they start unticked and can be ticked back on), new tags and spices added, the prompt copied to the clipboard, 100 dishes per paste, the prompt asks questions first, notes as plain text. My calls: the sheet reuses the Paste a list styles; the prompt names the household's tags and spices so the AI reuses them; tag and spice names take the household's spelling; imported dishes keep the paste's order.
