# Neatly Menu

A personal, on-device meal catalog for weekly grocery planning, built as an installable web app (PWA). Same setup as Neatly Household.

- **Spec:** `SPEC.md` (behavior) · **Design:** Figma "Neatly Menu" (looks) · **Rules for Claude:** `CLAUDE.md`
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
6. Ingredients input (+ recipe Worker) ✅ (Worker needs one deploy, see below)
7. Reset, reminder, settings ✅
8. Polish

## Recipe Worker (Get from recipe)

`recipe-worker/` is a tiny Cloudflare Worker: `GET /?url=<recipe page>` returns the page's HTML so the app can read its
JSON-LD ingredient list (browsers can't read other sites directly). It only answers the app's own origins
(rcourtneygrace.github.io and local dev), refuses private addresses, 10 s timeout, 5 MB cap, stores nothing.

- Deploy: `cd recipe-worker && npx wrangler@4 deploy` → https://neatly-menu-recipe.neatly-household.workers.dev
- Local testing: `npx wrangler@4 dev --port 8787` in `recipe-worker/`, and `VITE_RECIPE_WORKER_URL=http://localhost:8787` in `.env.local`.
- Some sites (e.g. Budget Bytes) block automated requests; the app then says it couldn't find a list and offers Paste a list.

## Decisions

- Built as a PWA instead of the SwiftUI app the original spec described (owner's choice, 2026-11-29). SPEC.md and CLAUDE.md were updated to match.
- Light/dark colors: light by default, dark under `prefers-color-scheme: dark` unless `<html data-theme="light">`, and always with `data-theme="dark"`. (An earlier `light-dark()` version didn't switch on iPhone Safari.) `.theme-light` / `.theme-dark` force one mode for previews.
- Category colors: `.cat--<key>` sets `--cat-bg`, `--cat-header`, `--cat-accent`, `--cat-name`, `--cat-swatch`; records store only the key.
- Footer captions (13 pt in SPEC 9.3) use a 13/18 line height; Figma gives no separate line height.
- Wordmark uses the system font at weight 860 (SF Pro Heavy on Apple devices).
- Figma icon exports included Figma's gray canvas square; it was removed so icons draw as masks in the text color.
- Data: week keys are local "YYYY-MM-DDTHH:mm" strings (src/domain/week.ts). Unique indexes back up the rules: one pick per item per week, one note per night.
- Setting a dinner or note on a taken night replaces what was there; the replaced dinner leaves This Week (SPEC 6.3).
- Item notes are stored as small JSON (paragraphs/bullets with bold, italic, links), never HTML.
- Settings → Developer (temporary, removed in M8): "Load sample meals" replaces everything with the Figma sample week, plus a Style Guide link. Shown on the live site too so it can be tried on the phone.
- Sample categories without names in Figma (Breakfast, Drinks, Sides items, a few extra Lunch/Snack items) use made-up meals.
- Dinner category can never be deleted, only renamed and recolored (owner decision, 2026-11-29; SPEC updated).
- Undo copies the catalog tables before an action and puts them back exactly (src/data/undo.ts). Only the last action can be undone, for ~5 s.
- Meal Plan Dinner card status uses SPEC wording ("✓ 6 of 7 nights planned"; a note counts as planned) rather than Figma's "7 on This Week".
- Category screen: items you add stay in the list with a check until you leave the screen (as in Figma's "Burger Night" row); chips show this week's picks, one-offs included.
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
- App icon is a placeholder (blue calendar check) until a real one exists.
