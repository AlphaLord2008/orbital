# WA-6: Data view on phones (WA-A2)

Owner-approved, 2026-12-04 (Claude Code working session). **Emulated viewports in Playwright; not physical-device validation.**

- A 44 px "Data view" button with the desktop's table icon in the phone header. Dialog close and CSV buttons are at least 44 px on phones.
- The header had no room for it with the lettered wordmark. On headers narrower than 440 px the wordmark text is visually hidden (the mark stays; "ORBITAL" stays the page heading). **This changes the approved 390 px header, which showed the lettering.** At 320 and 360 px the text was already hidden, with `display: none`, which also removed the heading; it is now kept.
- A first attempt left the mode switch covering the wordmark at 390 px (`phone-first-attempt-wordmark-overlap.jpg`). The tests passed; looking at the screenshots caught it. An overlap and clipping check was added and failed on that attempt.
- Tests (`e2e/phone-data.spec.ts`): failed before the change; with it, all e2e in three browsers 104 passed, 4 skipped. Format, lint, build, size (JS 256.16 kB, CSS 14.61 kB) pass; unit 222/222 and typecheck on the first version.

## Found, not fixed here (both already on `main`)

1. **The bottom sheet's row runs off the screen on phones** (`sheet-cause.log`): in Analyze at 320 px the "Diagnostics" button starts at x = 322, entirely off screen; at 390 px it is cut. In Explore the rate button is affected the same way. The sheet's grid column is forced to 406 px by the timeline strip. Injecting `.phone-sheet{grid-template-columns:minmax(0,1fr)}` brought the button on screen at 320 and 390 px. Not committed: needs the owner's approval. The existing phone test checks only document overflow, so it does not see this.
2. **The Explore / Analyze switch items are 40 px tall** on phones, under the 44 px of WA-A9. The new test checks only that they are on screen.
