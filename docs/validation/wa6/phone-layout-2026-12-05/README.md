# WA-6: phone layout corrections (WA-A9, WA-A12, J7)

Owner-approved, 2026-12-05 (Claude Code working session): the bottom-sheet layout correction with coverage of phone sizes, orientations and expanded sheets; Explore / Analyze targets of 44 × 44 px. **Emulated viewports in Playwright; not physical-device validation.**

## Coverage (`e2e/phone-layout.spec.ts`)

320×568, 360×640, 390×844, 430×932, 768×1024; landscape 561×320, 568×320, 640×360, 667×375, 844×390, 932×430. In each: Explore and Analyze with the sheet closed (both row buttons and the header controls on screen and at least 44 × 44 px; logo at least 24 px wide) and with the scenario sheet open; the Diagnostics, Evidence and Setup sheets. Nothing may overflow sideways (page, sheet, sheet body) and header items may not overlap or leave the header.

Before: all 10 sizes then listed failed (`tests-before.log`; 561×320 was added during the work). After: all e2e in three browsers 137 passed, 4 skipped (`tests-after.log`); format, lint, typecheck, unit 222/222, mutation, build, size (JS 256.23 kB, CSS 14.86 kB) pass.

## What was wrong, and the fix

| Problem | On `main`? | Fix |
|---|---|---|
| Bottom-sheet row off screen (the sheet's column held at 406 px by the timeline strip) | yes | `grid-template-columns: minmax(0, 1fr)` |
| Mode switch 40 px tall | yes | 44 px, at least 44 px wide |
| Evidence summary (Diagnostics sheet) wider than the sheet: footer that never wraps, and a three-column table of unwrappable numbers | yes | on narrow phone sheets the footer wraps and each test's limit and measurement sit under its name |
| Full evidence card (Evidence sheet) table too wide on the narrowest sheets | yes | the same stacking |
| "State at sample" values too wide at 561 px landscape; "Done" pushed out | yes | value under label; tighter tab gap, at 561–600 px landscape only |
| At 561–600 px landscape the header squeezed the logo away and pushed a button out | no: from the added Data view button and 44 px switch | tighter spacing at that width only |

The evidence-table, value-list and tab-row fixes go beyond the row correction itself; they were needed for the expanded sheets to pass the coverage. Explicit table roles were added because the narrow layout changes the table's `display`; no screen reader was run.

## Seen, not changed (already on `main`)

- At 561×320 the three headline readouts over the scene collide (`sheet-landscape.jpg`).
- On the phone Evidence sheet the build line appears twice.

`sheet-portrait.jpg`, `sheet-landscape.jpg`: `main` against this change. `overflow-elements.log`: the elements found.

## Notes added after review

- `tests-before.log` shows only the first assertion failing (the 40 px switch). `tests-before-switch-patched.log` runs the spec against #24 with only that patched: 8 sizes fail on the row button off screen or on sideways overflow, 3 pass. The 406 px column and the 561 px value-list overflow were seen in ad hoc measurements, of which only `overflow-elements.log` is kept.
- The rows labelled "with fixes" in `overflow-elements.log` are an **intermediate** state (row rule and 44 px switch only), before the table, footer, value-list and header corrections.
- No accessibility scan covers the stacked table at 320 px; the existing phone scan is at 390 px.
