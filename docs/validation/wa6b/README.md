# WA-6B — hybrid visual identity: evidence

Branch `wa6b/hybrid-identity`, stacked on WA-6A (`wa6/visual-perf-hardening`, PR #11). Reference: the approved six-screen hybrid (2026-11-28). No physics engine change.

## What was built

| Requirement | Implementation |
|---|---|
| 1 Tagline | "Every computed orbit is integrated step by step." in the wordmark (Plex Serif italic) |
| 2 Telemetry never on the Earth | Readouts, capsule, drawer, dock and phone readouts are `data-occludes` regions. Camera presets now run one frame after the request, so the fit uses the readouts as laid out for the new run (before, the first fit measured the "Computing…" placeholder and E1, P1 and X1 ran off-screen). Mark labels slide back inside the view (the I1 label was clipped on phones in WA-6A). |
| 3 Composition | Explore: chip + sentence popover (top-left), camera + legend (top-right), readouts (bottom-left), capsule (bottom-centre). Analyze: 452 px drawer (Diagnostics · Evidence · Setup), 248 px dock with Fig. 2 and Fig. 3 on one time axis and playhead. Presentation and phone per the artboards. |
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
| Chromium e2e | 28/28 pass. Updated to the new structure: presets from the pills, drift plot on the Evidence tab, run/exact tags in the row label. Added: axe on the popover, all three tabs and the phone scenario sheet; a keyboard-path test (chip → popover → edit → Esc returns focus; tabs follow arrow keys). |
| Bundle | JS 256.2 KB gzip (WA-6A 250.2; budget 300). CSS 14.5 KB (11.0; budget 40). New fonts: Plex Serif 400/400 italic and Plex Sans 300, latin woff2 20–24 KB each (≈ 64 KB together), fetched when first used. |
| Contrast | axe (WCAG AA) clean in every scanned state; text over the scene keeps background halos. |

Firefox and WebKit could not be installed here; they run in CI. **CI does not run on this PR**: `ci.yml` and `deploy.yml` trigger on PRs to `main` only, so the stacked PR gets no CI and no preview until it is retargeted after #11 merges.

## Performance

**Real GPU: not measured.** The reference Mac is linked, but this session cannot serve the build to it (no preview deploy for a stacked PR, no route from the Mac's browser to this container). To measure, on the Mac with the branch checked out:

```
cd web && pnpm install && pnpm build && cd apps/web
pnpm exec playwright test -c playwright.hw.config.ts perf smoke render --project=chromium
```

and compare with WA-6A (60 fps, p95 frame 16.7 ms, INP 32 ms, input→orbit p95 19 ms).

Same-machine A/B, software rendering (SwiftShader, 1440×900, three runs each, 5 s of playback). Not a device class; relative only.

| | WA-6A | WA-6B |
|---|---|---|
| Explore V0: fps / p95 frame | 10.7 / 117 ms | 9.9 / 122 ms |
| Analyze E1: fps / p95 frame | 13.9 / 89 ms | 11.9 / 100 ms |
| Draw calls per frame | 7 | 8 (atmosphere ring) |
| Triangles per frame | 42 666 | 43 178 |
| Draw calls while paused | 0 | 0 |
| JS heap | 11–14 MB | 11–14 MB |

Hiding the figures, drawer or dock did not change the Analyze figure; the remaining gap follows the larger Earth on screen in the approved Analyze composition (software rendering is fill-bound). Strip and figure paths are memoised per 2 px column and per drift bucket, not rebuilt every frame.

## Screenshots

`screens/before/` (WA-6A at 65ed9d5) and `screens/after/` (this branch), same URLs and paused sample: all six presets in Explore and Analyze at 1440×900, presentation, phones 390×844 and 320×568, landscape 844×390, 1280×800; after only: popover, Evidence and Setup tabs, phone scenario sheet, 1024×768, 1920×1080, tablet 820×1180. Rendered with SwiftShader (software WebGL).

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
