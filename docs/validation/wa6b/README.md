# WA-6B — hybrid visual identity: evidence

Branch `wa6b/hybrid-identity`, stacked on WA-6A (`wa6/visual-perf-hardening`, PR #11). Reference: the approved six-screen hybrid (2026-11-28). No physics engine change.

## What was built

| Requirement | Implementation |
|---|---|
| 1 Tagline | "Every computed orbit is integrated step by step." in the wordmark (Plex Serif italic) |
| 2 Telemetry never on the Earth | Readouts, capsule, drawer, dock and phone readouts are `data-occludes` regions. Camera presets now run one frame after the request, so the fit uses the readouts as laid out for the new run (before, the first fit measured the "Computing…" placeholder and E1, P1 and X1 ran off-screen). Mark labels slide back inside the view (the I1 label was clipped on phones in WA-6A). |
| 3 Composition | Explore: chip + sentence popover (top-left), camera + legend (top-right), readouts (bottom-left), capsule (bottom-centre). Analyze: 452 px drawer (Diagnostics · Evidence · Setup), 248 px dock with Fig. 2 and Fig. 3 on one time axis and playhead. Presentation and phone per the artboards. Presentation: scale bar under the caption (top-right), clear of the readout row; smaller readouts below 1280×820 so the orbit keeps room on 1024×768 and 1280×800 screens. |
| 4 Functions kept | Camera presets, keyboard view control, Data view and CSV, copy link, presentation, shortcuts, step/revolution skip, all seven rates, velocity/exact switches, copy report, build/conformance line, evidence tiers. |
| 5 Motion | Popover rise 180 ms, drawer/dock/sheet slide 200 ms, tab fade 150 ms, control transitions 150 ms, camera flights as before. `prefers-reduced-motion`: no animation or transition anywhere; flights jump. |
| 6 Strip scale | Altitude strip and Fig. 2 span ≥ 1 000 km or 10 % of the altitude, on round bounds printed beside the plot and stated in its accessible description (`ui/strip.ts`, 9 unit tests). V0's 396–404 km stored-state oscillation is < 1 % of the strip height; P2's real 185–646 km coarse-step excursion shows at its true size. |
| 7 Design system | WA-D6, ADR-0004, ADR-0005 R9, `docs/design/README.md` (WA-6B amendment) and principle 1 of the Design System artifact amended. Methodology lists the lighting as illustrative. |
| 8 WA-6A kept | Texture tiers, render on demand, exact fits, flights, labels with halos, context-loss handling, DriftPlot (now on the Evidence tab), hardware config. |

Lighting: key light fixed to the camera (52° left, 16° up), soft terminator, night floor 5 %, exposure 1.15, faint ocean glint, 8 % fresnel limb; atmospheric rim drawn as a camera-facing ring at the silhouette of a 1.012 R_E shell (same look as the mockup's full shell, which cost 20 % of frame rate in software rendering).

## Checks (this container, Chromium 1243, software WebGL)

| Check | Result |
|---|---|
| format, lint, typecheck, engine boundary | pass |
| Unit tests | 222 pass (strip scale tests added) |
| Chromium e2e | 29/29 pass. Updated to the new structure: presets from the pills, drift plot on the Evidence tab, run/exact tags in the row label. Added: axe on the popover, all three tabs and the phone scenario sheet; a keyboard-path test (chip → popover → edit → Esc returns focus; tabs follow arrow keys). |
| Bundle | JS 256.2 KB gzip (WA-6A 250.2; budget 300). CSS 14.5 KB (11.0; budget 40). New fonts: Plex Serif 400/400 italic and Plex Sans 300, latin woff2 20–24 KB each (≈ 64 KB together), fetched when first used. |
| Contrast | axe (WCAG AA) clean in every scanned state; text over the scene keeps background halos. |

Firefox and WebKit could not be installed here; they run in CI. CI and the `pr-12` preview do run on this PR. The first CI run (fd5d4c7) failed one test in Chromium, WebKit and the preview job: the extended Analyze axe test. Causes: it exceeded the 30 s test timeout after five scans were added; `?` was pressed before the Data view dialog had closed; WebKit judged contrast during the 150–200 ms fade-in of the phone sheet. Fix: the test is split in two (same scans), each scan waits for running animations to finish, and each dialog is confirmed closed before the next key. No timeout or rule was changed.

## Performance

### Real GPU: owner's runs, MacBook Pro M3 Pro (Mac15,6), macOS 26.6.2, AC power, Low Power Mode off

**Validation run 2026-11-30 (`web/scripts/hw/wa6-validate.sh`, WA-6A 8353ead vs WA-6B 1e42566).** Chromium via ANGLE Metal ("Apple M3 Pro"). Five runs per build, alternating order; run 1 of each build directly after a fresh build (cold). No retries.

| | Runs | Tests | FPS | p95 frame | Worst input (median / max) | Input→orbit p95 (median) | Long tasks | Class A |
|---|---|---|---|---|---|---|---|---|
| WA-6A cold | 1 | 13/13 | 60.00 | 16.7 ms | 48 / 48 ms | 19 ms | 0 | pass |
| WA-6A warm | 4 | 52/52 | 60.00 | 16.7–16.8 ms | 32 / 32 ms | 19 ms | 0 | pass |
| WA-6B cold | 1 | 13/13 | 60.00 | 16.8 ms | 48 / 48 ms | 20 ms | 0 | pass |
| WA-6B warm | 4 | 52/52 | 60.00 | 16.7 ms | 48 / 64 ms | 19 ms | 0 | pass |

In every run the worst interaction was a `pointerdown` whose time was almost all paint (≤ 2 ms input delay, 0 ms handler), and only the 2K Earth texture loaded, ~9.9 s before the interactions.

**The 312 ms failure is not reproduced, and not conclusively resolved.** It occurred once, in the first WA-6B run on 2026-11-30, before the diagnostics existed; the next two runs that day gave 56 and 48 ms. In the 10 runs above, including one cold run per build, the maximum was 64 ms. The cause was never observed. If it was a one-off first-use cost (shader compilation, font or texture first load), these cold runs did not trigger it: macOS keeps its shader cache across fresh builds, so the true first run on the machine cannot be repeated here. The INP gate stays at 200 ms, and perf.spec now records which interaction is slowest, so a recurrence will be attributed.

**Firefox and WebKit on the hardware (whole suite, once per build).**
- Firefox: 25/25 (WA-6A) and 27/27 (WA-6B).
- WebKit: 25/25 (WA-6A) and 26/27 (WA-6B). The failure was the keyboard test pressing Ctrl+A to select a field's text. On macOS, Ctrl+A moves to the line start, so "1.05" was typed in front of "1.000" and the app correctly rejected "1.051.000". The test now uses ControlOrMeta+A (Cmd+A on macOS). This was a test defect, not a product defect.
- WebKit re-run after the fix (2026-12-01, same Mac, branch head e0217db, fresh build, `--retries=0`): 27 passed, 2 skipped (the two `perf.spec` tests). The keyboard test passed; input→orbit p95 19 ms over 12 runs.
- The 2 skips per browser are both `perf.spec` tests, skipped on purpose: they rely on Event Timing and Long Tasks, which only Chromium has. No `render.spec` test skipped, so WebGL 2 was present in both.
- GPU rendering was exercised. The render tests (3D fills the window, marker on the rendered orbit at DPR 1 and 2, context loss and restore) passed with hardware renderers: Firefox reports "Apple M1, or similar" and WebKit "Apple GPU". Both browsers mask the exact GPU name, but neither is a software renderer.

**Lighthouse startup (desktop preset, simulated throttling, 3 runs per build).** All gates pass for both builds.

| | FCP | LCP | CLS | Performance | Accessibility |
|---|---|---|---|---|---|
| WA-6A | 0.28 s | 0.28 s | 0.0003 | 1.00 | 1.00 |
| WA-6B | 0.28 s | 1.46 s | 0.018 | 0.94–0.96 | 1.00 |
| Gate | ≤ 1.8 s | ≤ 2.5 s | ≤ 0.1 | warning only | 100 |

Why WA-6B is slower:
- **LCP.** The largest element is now the serif headline, which appears only once the first run is computed. In WA-6A it was the build line, painted with the shell. Measured without throttling, LCP was 306 ms (WA-6A 95 ms); Lighthouse's simulation turns that into 1.46 s.
- **CLS.** The readout block grows from its "Computing…" placeholder when the result arrives (0.0175).
- **Fonts.** Sans Light (300) is requested only when the readouts first render.

No optimisation was made, because every gate passes.

**Earlier runs (2026-11-30, before the runner).** WA-6B: FPS 60.00 / 60.00 / 59.88; p95 frame 16.8 / 16.8 / 16.7 ms; worst input 312 (gate failed) / 56 / 48 ms; input→orbit p95 18 / 20 / 19 ms; no long tasks; tests 12/13, 13/13, 13/13. WA-6A: 13/13 three times (figures not collected).

### Same-machine A/B, software rendering (SwiftShader, 1440×900, 3 runs, 5 s playback; relative only)

| | WA-6A | WA-6B |
|---|---|---|
| Explore V0: fps / p95 frame | 10.7 / 117 ms | 9.9 / 122 ms |
| Analyze E1: fps / p95 frame | 13.9 / 89 ms | 11.9 / 100 ms |
| Draw calls per frame | 7 | 8 (atmosphere ring) |
| Draw calls while paused | 0 | 0 |
| JS heap | 11–14 MB | 11–14 MB |

Hiding the figures, drawer or dock did not change the Analyze figure; the gap follows the larger Earth in the approved Analyze composition. The rim is drawn as a ring at the shell's silhouette (a full shell cost 20 % here).

## Screenshots

`screens/before/` (WA-6A at 65ed9d5) and `screens/after/` (this branch), same URLs and paused sample: all six presets in Explore and Analyze at 1440×900, presentation, phones 390×844 and 320×568, landscape 844×390, 1280×800, presentation at 1280×800 (P1) and 1024×768 (X1); after only: popover, Evidence and Setup tabs, phone scenario sheet, 1024×768, 1920×1080, tablet 820×1180. Rendered with SwiftShader (software WebGL).

## Deviations from the approved design

| Element | Design | Implementation | Why |
|---|---|---|---|
| Scenario popover | Altitude slider only | Altitude and speed-factor sliders (circular and escape marks) | Keeps the WA-6A Explore speed slider (requirement 4) |
| Camera presets | Not shown in Explore | Quiet segmented control above the legend | Keeps one-click camera presets |
| Strip | Autoscaled wave | Floored scale with printed bounds | Requirement 6 |
| Spacecraft label | Altitude under the label | Label only | Avoids per-frame text writes; altitude is in the readouts |
| Legend | — | No "Spacecraft" entry | As in the design; the marker is labelled |
| Build line | Not drawn | Bottom-right in Explore, drawer footer in Analyze, Evidence tab on phones | Conformance stays visible (WA-5 requirement) |
| Analyze rates | 10×, 600×, 3 600×, Fit | All seven, two rows | Requirement 4 |
| Phone strip | In the play row | Own row under play and clock | Room for the printed scale at 320–390 px |
| Background | #05070a | Token `--bg-space` #0b0e13 | Tokens unchanged |
| Headline | Hand-written per screen | Generated from the exact solution ("One orbit every 92.56 min at 400 km") | Must be true for any scenario |
