# Third-party material

| Part | Where | License | Source |
|---|---|---|---|
| Strudel engine (`@strudel/web` 1.3.0) | loaded at runtime from unpkg, pinned with a Subresource Integrity hash | AGPL-3.0-or-later | [codeberg.org/uzu/strudel](https://codeberg.org/uzu/strudel) |
| Strudel AudioWorklet modules | `docs/worklets/`, `sources/strudel-course/shared/worklets/` — byte-identical extracts from `@strudel/web` 1.3.0 (`tools/extract-worklets.mjs` checks the SRI hash before it writes them) | AGPL-3.0-or-later, © Strudel contributors | same as above |
| uzu-drumkit samples | `assets/uzu-drumkit/`, `docs/kit/` | The Unlicense (see `assets/uzu-drumkit/LICENSE`) | [tidalcycles/uzu-drumkit](https://github.com/tidalcycles/uzu-drumkit) |
| `@strudel/core`, `@strudel/mini`, `@strudel/tonal` | build-time only (`npm install`), not committed | AGPL-3.0-or-later | npm |
| Archivo, Source Serif 4, JetBrains Mono | loaded from Google Fonts | SIL Open Font License 1.1 | fonts.google.com |

The `brk` sample in the kit is a processed amen break, as distributed by the uzu-drumkit project.
Strudel is a JavaScript port of [TidalCycles](https://tidalcycles.org) by Alex McLean and contributors.
