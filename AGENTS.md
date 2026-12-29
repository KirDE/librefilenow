# Working on this repository

This is a modified copy of [LibreGet](https://github.com/OpenSelena/libreget). Keep its name, attributions and GPL-3.0
licence.

- `src/` is the SvelteKit interface (Svelte 5 runes), `src-tauri/` and `crates/` the Rust backend. The interface calls
  the backend only through commands registered in `src-tauri`.
- Read `DESIGN.md` before changing anything visual. Use the tokens in `src/app.css` and the shared classes in
  `src/lib/style/` before writing new ones.
- Put logic in plain `.ts` modules with a vitest file next to them.
- Every visible string is a key in all 12 files of `src/lib/i18n`. Run `pnpm generate:i18n-keys` after adding one, and
  `pnpm check:i18n` before committing.

## After an interface change

Run `pnpm lint:ui <route>` for the route you changed, for example `pnpm lint:ui /settings`, or `pnpm lint:ui --shell`
for the window frame. It renders the route in Chrome with a mocked backend and compares the findings with
`scripts/ui-lint-baseline.json`. The table of files and routes is in `.agents/skills/ui-lint/SKILL.md`. Lower the
baseline when you fix findings; do not raise it to hide new ones.

Then run `pnpm test` and `pnpm check`.
