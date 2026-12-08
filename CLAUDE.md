# Neatly Menu — instructions for Claude Code

- Read `SPEC.md` before any work. It is the source of truth for behavior; the Figma file linked there is the source of truth for looks.
- Build in the milestone order in SPEC.md section 10. Do not start a milestone until the previous one's "Done when" list passes, including its tests.
- Stack: installable web app (PWA), iPhone-first, same setup as `~/Code/neatly-household`: React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa, react-router (hash routing), Vitest + Testing Library, oxlint. Figtree via `@fontsource-variable/figtree`, Fraunces via `@fontsource-variable/fraunces` (Tidy Folk brand). No other dependencies unless SPEC.md allows one.
- No accounts, no AI. The only server is `server/` (Cloudflare Worker + D1): household sharing and the recipe fetch (SPEC 6.6). See README.
- Use the design tokens in SPEC.md section 9 as CSS custom properties in `src/styles/tokens.css` (light + dark). Never hardcode hex colors or font sizes in components; use the tokens and text-style classes.
- Put business logic (weekly reset, shopping list derivation, ingredient parsing, recipe JSON-LD extraction) in plain TypeScript in `src/domain/` with unit tests. No React in `src/domain/`.
- Layout like Household: `src/ui/` shared components, `src/features/<tab>/` screens, `src/data/` Dexie schema and data access, `src/domain/` pure logic, `src/styles/` tokens.
- Anything not covered by SPEC.md or Figma: choose the simplest option, and list it under "Decisions" in README.md.
- Commit after each milestone with a short summary of what now works. Pushing to `main` deploys to GitHub Pages.
