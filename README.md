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
src/ui/          shared components (Wordmark, ScreenHeader, TabBar, Icon)
src/features/    one folder per tab: this-week, shopping, meal-plan, settings (+ style-guide)
src/data/        Dexie (IndexedDB) schema and data access (from M2)
src/domain/      pure logic, unit-tested
src/styles/      tokens.css (colors, layout), type.css (text styles), base.css
src/assets/icons Figma Components → Icon/* as SVG
```

## Milestones (SPEC section 10)

1. Project and design system ✅
2. Data model and seed
3. Meal Plan and items
4. This Week
5. Shopping List
6. Ingredients input (+ recipe Worker)
7. Reset, reminder, settings
8. Polish

## Decisions

- Built as a PWA instead of the SwiftUI app the original spec described (owner's choice, 2026-11-29). SPEC.md and CLAUDE.md were updated to match.
- Light/dark colors use CSS `light-dark()` driven by `color-scheme`, so each color is defined once. Needs iOS 17.5+ Safari.
- Category colors: `.cat--<key>` sets `--cat-bg`, `--cat-header`, `--cat-accent`, `--cat-name`, `--cat-swatch`; records store only the key.
- Footer captions (13 pt in SPEC 9.3) use a 13/18 line height; Figma gives no separate line height.
- Wordmark uses the system font at weight 860 (SF Pro Heavy on Apple devices).
- Figma icon exports included Figma's gray canvas square; it was removed so icons draw as masks in the text color.
- App icon is a placeholder (blue calendar check) until a real one exists.
