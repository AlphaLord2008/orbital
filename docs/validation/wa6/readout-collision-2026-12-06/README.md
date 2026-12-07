# WA-6: headline readout collision in short phone landscape, 2026-12-06

Owner-approved 2026-12-06 (narrow correction with regression coverage). Seen first in the phone-layout work (`../phone-layout-2026-12-05/`, on #25 until it merges), where it was recorded as already present on `main`.

**Defect.** At 561 × 320, 568 × 320 and 640 × 360 the side panel takes half the width, leaving about 245 px for three readouts at 22 px: the values run into each other ("400.00 km8.435 km/s"). `before-561x320.jpg`.

**Change.** One CSS block in `app.css`, for short landscape from 561 to 700 px wide only: value 18 px (was 22) with line height 22 px (was 26), unit 12 px (was 14) with left margin 2 px (was 3), column gap 8 px (was 12), left inset 12 px (was 20). Nothing else, and no other size or the desktop is affected. `after-561x320.jpg`. These sizes sit below the 22 px primary-readout size of `docs/design/`; the 12 px unit is the design floor. This is a layout decision for the owner's record.

**Second change, found by CI.** On CI's Linux Chromium the test failed at 320 × 568, which the landscape rule does not touch: the three values need 282 px (88 + 86 + 84 + two 12 px gaps) in 280 px, so the altitude text overflowed its box by 2 px (`text 88 box 86`; the same values measure about 2 px narrower on the author's Mac). The column gap is now 6 px at 360 px and narrower (`@media (max-width: 360px)` block, gap only). Local fonts could not reproduce the failure; the fix was checked on the same measurement, and CI is the confirmation.

**Test** (`e2e/phone-readouts.spec.ts`, 11 sizes): three readouts, none overlapping, none wider than its box, none off screen, none under the sheet. It waits for the layout to stop moving (three identical frames) before one measurement; thresholds are exact. A first version measured too early and failed at random on a different size (`underSheet`); that is why the wait exists. The test uses a circular 400 km orbit so the values stay constant: the first CI run failed at 320 × 568 because the elliptical orbit it used had grown past 1 000 km, and its altitude ("1 409.28 km") no longer fit.

| Run | Result |
|---|---|
| Without the fix, Chromium (`ro-before.log`) | 3 failed (561, 568, 640), 8 passed |
| With the fix, Chromium, 15 repeats | 165 passed (run locally; no log kept) |
| With the fix, three browsers, 3 repeats (`ro-after.log`) | 99 passed |
| Existing smoke, journey, performance and render specs, three browsers | 111 passed (run locally; no log kept) |
| Unit 222 passed; format, lint, typecheck pass | (run locally; no log kept; CI is the record) |

**Finding, not fixed (needs an owner decision).** The correction fixes the approved collision for 400 km values. A **five-digit altitude** (for example GEO, 35 786 km) overflows its box by 18–26 px at 320 × 568, 390 × 844, 561 × 320 and 568 × 320, and values above 1 000 km overflow at 320 px (`wide-values.log`, `probe-widths.spec.ts.txt`). This is a layout limit already on `main`, wider than this change; fixing it needs a design choice (smaller values, wrapping or fewer digits). It is not covered by the new test.

**Seen, not changed.** With the readouts shorter, the orbit sits slightly higher at 561 × 320 and the "Spacecraft · not to scale" label touches the scale-bar caption. The Explore / Analyze switch looks tight at this width on `main`; the stacked phone work (#24, #25) changes that header. Emulation only: no physical phone.
