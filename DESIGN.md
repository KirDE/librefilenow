# Design: two-ink halftone

The app turns links into files on your disk. The visual idea is print: an image arriving dot by dot, in two inks, like a
risograph sheet coming off the drum.

## Signature element
A halftone field on Home (one canvas). It is driven by real state, never decoration:

- idle: the dots form a down arrow, almost still
- link detected: the dots regroup into that platform's glyph (from `static/brands`)
- downloading: the coral ink fills the glyph from the bottom at the real aggregate progress
- done: one full print, then back to idle

The canvas stops drawing when settled, hidden or off screen. Reduced motion shows the settled state for each step.

## Colour
Two inks on one paper. Ultramarine carries structure, coral carries action and progress. Nothing else is saturated,
apart from platform brand icons. These values replace the `dark` and `light` themes in place; the other 12 themes stay.

| Role | light "Paper" | dark "Night sheet" |
|---|---|---|
| paper | `#EEF0F6` | `#12153A` |
| pane | `#FAFBFE` | `#191D4A` |
| text | `#161A4B` | `#EDEFFC` |
| muted | `#565C86` | `#A9AFDC` |
| ultramarine | `#2A34C9` | `#8F9BFF` |
| coral | `#F2533F` | `#FF7461` |

Text on coral is the darkest ink. Text contrast is 4.5:1 or more in both.

## Type
Bricolage Grotesque (already bundled) for display, set large and tight on Home. DM Sans (already bundled) for UI.
IBM Plex Mono only for URLs, paths and file names. The Typography settings keep working and override these.

## Layout
Home is one screen: the halftone and a very large link field that is the page, not a pill floating in space. Quick
presets sit under it; the latest files run along the bottom edge. Navigation uses one coherent line icon set instead of a
mascot on every row. Tools is a dense, searchable index with pinned and recent tools first, not a grid of app icons.
Downloads rows put title and progress first. Works at 800x560 and 1100x720, and reflows cleanly down to 390px.

## Motion
The halftone is the one orchestrated thing. Elsewhere motion only answers an action.

## Avoid
All-caps labels, eyebrows, middle-dot meta strings, arrows appended to buttons, glow, gradient washes, glass, stacked
rounded cards.
