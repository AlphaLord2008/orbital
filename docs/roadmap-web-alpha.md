# ORBITAL Web Alpha — Implementation roadmap

**Revision:** 2 (WA-0 complete, 2026-11-25)
**Scope:** `requirements-web-alpha.md` rev 4, ADR-0003 … ADR-0008, `requirements-0.1.1.md` rev 1.
**Rule:** a milestone is done only when every acceptance criterion has linked evidence (a CI run, a report, a recording or a signed-off design). Nothing is ticked on a test that was not run.

## Gates

| Gate | Between | Passes when |
|---|---|---|
| **G1 Design approval** | WA-0 → any production UI (WA-3) | You approve the high-fidelity designs and the design system in writing, including any change requests. **Passed 2026-11-25** (`docs/design/README.md`). |
| **R1 Re-estimate** | after WA-1 | Logged hours vs estimates for WA-0 and WA-1; the remaining estimates are scaled by the ratio and the timeline redrawn |
| **G2 Evidence** | WA-2 → engine output in the scene (WA-3) | v0.1.1 cases pass in Python; the TS engine passes analytic validation, T1–T12 and conformance in four environments |
| **G3 Usability** | WA-7 → release | Every critical or high usability finding is fixed and re-checked, or explicitly accepted by you |

## Milestones

### WA-0 — Decisions and design *(complete 2026-11-25; no production code)*

| Deliverable | Where | Status |
|---|---|---|
| Finalized Web Alpha requirements | `docs/requirements-web-alpha.md` rev 4 | Delivered |
| Pre-registered v0.1.1 validation plan | `docs/requirements-0.1.1.md` rev 1 (SHA-256 `908a3366…db9165`, posted 2026-11-23 23:38 EST) | Delivered, frozen |
| ADR-0003 … ADR-0008 | `docs/decisions/` | Delivered (ADR-0006 provisional) |
| Component design system | ORBITAL Design System artifact v2; tokens in `docs/design/tokens.json` | Approved at G1 |
| High-fidelity desktop and mobile designs | ORBITAL Web Alpha designs artifact (desktop D1–D9, mobile M1–M5), revision 2 | Approved at G1 |
| Realistic visualization concept | Concept board + `docs/design/renders/rev2/` + `scripts/design/` | Approved at G1 |
| Roadmap and acceptance criteria | this file | Delivered |
| Domain name | your decision | **Deferred:** a temporary deployment domain is used from WA-1; the custom domain is chosen before WA-8 (superseded 2026-12-10, A2: not pursued for Web Alpha) |
| Reference devices (named physical devices per class A–D) | your decision | **Carried to WA-4**, where the performance budgets are first measured |
| Time log started | `docs/time-log.md` | Template delivered |

**Accepted when:** you accept the ADRs and requirements, and you approve the designs (**G1**). **Accepted 2026-11-25:** G1 passed with five non-blocking implementation considerations (G1-1 … G1-5, `docs/design/README.md`).

### WA-1 — Scaffold, CI and hosting check (8–12 h)

*Complete on branch `wa1/scaffold-ci-hosting` (PR #2), 2026-11-25; online at https://orbital-web.harshuvaibhav.workers.dev; evidence in `docs/validation/wa1-verification.md`.*

1. pnpm workspace `web/` with `packages/engine` (empty, boundary rules) and `apps/web` (strict TS shell rendering only "ORBITAL", no product UI).
2. CI (GitHub Actions): Python 3.11/3.12 suite; typecheck; lint; Vitest; build; size-limit baseline; Playwright smoke in Chromium, Firefox, WebKit.
3. Engine boundary check: `@orbital/engine` fails CI if it imports DOM, React, three or app code.
4. Hosting: the D7 verification checklist (ADR-0006 §3); preview deploy per PR; `_headers` with the CSP. Deploys use a temporary provider domain until the custom domain is chosen. (Superseded 2026-12-10, A2: no custom domain; production stays on `workers.dev`.)
5. Lighthouse CI baseline on the preview.
6. Choose Radix vs React Aria by the accessibility of slider and number field (ADR-0007).

**Accepted when:** a PR with green CI produces a preview URL; zero CSP violations in the console; ADR-0006 moves to Accepted (or is revised); then **R1**.

### WA-2 — Python v0.1.1 and the TypeScript engine (22–30 h)

1. `orbital.analytic` (AN-1 … AN-6) and its tests AN-T1 … AN-T6.
2. `scripts/reference_mp.py` (mpmath, 50 digits; development dependency only); REF-1 passes.
3. Run V0, P1, E1, X1, I1, P2 **once**; record every metric in `docs/validation/v0.1.1-web-alpha-presets.md`.
4. Release v0.1.1 (PR-1 … PR-6).
5. `scripts/generate_fixtures.py`; fixtures `v1`; freshness check in CI.
6. `@orbital/engine`: port with chunked propagation; unchecked inner step proven bit-identical to the validated step.
7. TS analytic validation (TS-V0 … TS-P2); ported T1–T12; conformance C1–C8 in Node + 3 browsers; mutation table.

**Accepted when:** every item above passes. A failed v0.1.1 case does not block WA-2, but that preset ships as Unvalidated (requirements-0.1.1 §7). Then **G2**.

### WA-3 — Scene foundation (14–20 h; needs G1 and G2)

`frame.ts` and its tests; Earth (NASA texture from NASA, quality per device class, WGS 84 rotation, credit); logarithmic depth; axes and scale bar; camera presets (Top-down, Oblique, Fit orbit; minimum distance 1,000 km); static trajectory from an engine result.

**Accepted when:** the frame tests pass; the occlusion test scene shows no wrongly hidden LEO line; class A holds 60 fps; texture memory is within the class budgets; the scene matches the approved Concept board.

### WA-4 — Worker, playback and display rules (16–22 h)

Worker protocol (progress, supersession, watchdog); result cache; RDP decimation; revolution splitting (WA-D4); clock; Hermite marker; analytic overlay with ghost marker (WA-F14); timeline; impact display.

**Accepted when:** normal-size p95 ≤ 100 ms on class A; large-size budgets and the responsiveness invariant measured on classes A–D; property tests for decimation, Hermite, revolution splitting and the clock pass.

### WA-5 — Controls and diagnostics (24–32 h)

Design tokens and components in code (from the design system); Setup and Diagnostics panels; schema validation and errors; drift plots; evidence tiers (ADR-0008); presets; share URL; methodology page; CSV export.

**Accepted when:** journeys J2–J6 pass; every on-screen number equals its fixture or engine value; side-by-side review against the approved designs is signed off.

### WA-6 — Hardening (16–24 h)

Accessibility (axe zero, keyboard and screen-reader passes); responsive layouts; 2D fallback; performance pass per class; real Safari; J1–J7 automated.

**Carried from WA-3+4 (PR #4), required for WA-6 acceptance:**
- **Firefox 3D rendering.** CI's headless Firefox has no WebGL 2, so its 3D tests skip with that reason and only the no-WebGL fallback is verified. 3D needs a Firefox with WebGL 2: a GPU runner or a real device.
- **Reference-device performance (amendment A1).** Run `e2e/perf.spec.ts` on classes A–D against the live site:
  - class A 60 fps;
  - normal-size p95 ≤ 100 ms (WA-4);
  - large-size budgets and the responsiveness invariant;
  - frame pacing and INP.
  CI only records these figures, under software rendering.
- **Texture memory per class.** It is computed by construction: 4K RGBA with mips ≈ 43 MB on A/B; 2K ≈ 11 MB on C/D. It still has to be measured on the devices.
- **NASA texture provenance.** The Earth texture is the three-globe redistribution of NASA Blue Marble. Replace it with the original downloaded from NASA Visible Earth (this sandbox could not reach NASA).

**Accepted when:** every budget in requirements §6 is met or has an exception you approved; accessibility evidence is recorded.

**Status (2026-11-28, branch `wa6/visual-perf-hardening`, draft PR; evidence in `docs/validation/wa6/`).** Not yet accepted.

| Carry-over or item | State |
|---|---|
| NASA texture provenance | **Done.** Derived from the NASA original, hash-checked (`wa6/earth-texture.md`) |
| Firefox 3D rendering | **Verified on a GPU** (macOS, Playwright Firefox, WebGL 2) with `playwright.hw.config.ts`; stock Firefox on Windows/Linux not verified |
| Reference-device performance (A1) | Class A machine type measured: 60 fps, p95 16.7 ms, INP 32 ms, normal p95 ≤ 19 ms, large 205–224 ms. **Classes B–D not measured** |
| Texture memory per class | One texture resident (was two); 170.7 / 42.7 / 10.7 MB by construction; device measurement still due |
| Accessibility | axe 0 in three engines, Lighthouse 100, keyboard path and reduced motion checked. **VoiceOver and NVDA passes not done** |
| Responsive layouts | Checked from 320 × 568 to 1920 × 1080, portrait tablets moved to the sheet. **No real phone yet** |
| J1–J7 automated | J2–J6, J8, CSV, reduced motion, context loss, unrunnable links in e2e; J1 covered by the smoke and perf tests; J7 (≥ 30 fps on class C) needs a phone |
| Visual excellence (added to WA-6 by the owner, 2026-11-27) | Earth, drift plots, methodology, presentation, framing; before/after in `wa6/screens/` |

Remaining for acceptance: §7 of `docs/validation/wa6/README.md` (classes B–D, real phone, screen readers, stock Safari and Firefox).

**Update (2026-12-03).** PRs #11 and #12 are merged; WA-6 is still not accepted. A budget audit (`docs/validation/wa6/perf-audit-2026-12-03/`) found first-view fonts over budget (145.8 KB, ≤ 120 KB) and §6.1 render quality for classes B and D not implemented. Device checklist and proposed exceptions (none approved): `docs/validation/wa6/device-validation.md`. Production release stays after WA-7 and G3.

**Update (2026-12-03, later).** Owner's heap ruling: array buffers count, peak without forced collection, main thread plus worker; no exception approved, and `main` misses the budget (`docs/validation/wa6/memory-2026-12-03/`). Font exception EX-7 approved in principle; ceilings await final approval. Pull request #20 reduces the peak but does not yet meet the budget.

**Update (2026-12-03, evening).** EX-7 approved with exact ceilings (temporary). Engine (#21) and CSV responsiveness (#22) changes proposed. On the combined build the heap budget is still missed with about 10,800 revolutions and when new runs arrive during a step-cap CSV export; a scene proposal awaits approval. The phone layout cannot open the Data view (WA-A2). Release-candidate upload on hold. Evidence: `docs/validation/wa6/final-2026-12-03/`.

**Update (2026-12-05).** Scene geometry (#23), holding runs during CSV export (in #22) and a phone Data view entry (#24) approved and proposed. On the combined build the heap budget is still missed in three scenarios. Open on phones: the bottom sheet row runs off screen, and the mode switch is 40 px. WA-6 is not accepted. Evidence: `docs/validation/wa6/final-2026-12-05/`.

**Update (2026-12-05, later).** Web Alpha scope freeze (owner): only what completes WA-6, the release candidate, device validation and WA-7. #18 and #19 merged. Approved: #24's header design; the phone sheet and 44 px target corrections (#25); making accessibility scans wait for page transitions; a final heap investigation, whose findings await a decision (`docs/validation/wa6/heap-investigation-2026-12-05/`). The 250 MB budget is unchanged and not yet met; no exception.

**Update (2026-12-08).** A reproduction with no ORBITAL application code stalls only with `Cross-Origin-Opener-Policy` `same-origin` or `same-origin-allow-popups`; the recurring WebKit navigation timeouts in CI match its signature, and that link is monitored (`docs/validation/wa6/webkit-goto-2026-12-08/`). The owner approved ADR-0006 amendment 4a: remove it from production and the test server together, with the implementation and validation conditions recorded in the ADR. Implementation and validation are pending; stock Safari on macOS and iPhone is required before public release. WA-6 is not accepted.

**Update (2026-12-10, Amendment A2).** The owner decided against a custom domain and approved Amendment A2 (`requirements-web-alpha.md` §6.5): a named, disclosed exception for Cloudflare-managed NEL on `workers.dev`; the 2026-12-09 route in the note below ("Update (2026-12-09, NEL and hosts)") (custom domain, NEL off, EX-11) is superseded, text kept. WA-6 and WA-7 run on Version URLs of the frozen release candidate; the Methodology page carries the disclosure. Plans: `docs/validation/wa6/nel-amendment-2026-12-10.md` §4. WA-6 is not accepted.

**Update (2026-12-09).** ADR-0006 amendment 4a is implemented in PR #41 (header removed from `_headers` and the test server; the smoke assertion and the Deploy check updated). Validation results are in `docs/validation/wa6/coop-removal-2026-12-09/`. The live site still sends the header until the next production deployment, which the owner authorizes; stock Safari on macOS and iPhone, and the preview-host header parity, are not run. WA-6 is not accepted.

**Update (2026-12-09, heap investigation).** The 2026-12-05 heap investigation (#27) is historical: its proposed correction (CSV chunks of 1,000 rows) was approved and merged in #30, and the budget was then met on class A Chromium (`docs/validation/wa6/csv-chunk-2026-12-06/`, and again after the COOP removal, `docs/validation/wa6/coop-removal-2026-12-09/`). Class D hardware, Safari and Firefox are not measured.

**Update (2026-12-09, NEL and hosts).** Owner's decisions: the NEL detach investigation is closed (`_headers` detach does not remove NEL on the one preview host tested); the custom domain is brought forward so WA-7 can run with NEL disabled; a temporary deviation (EX-11 in `docs/validation/wa6/device-validation.md`) covers owner-operated WA-6 device and browser validation only and expires at the public release; no third-party participant is exposed to a NEL-serving host; the production `workers.dev` address is disabled after the custom domain is operational and verified (preview URLs are not assumed to keep working); no further experimental uploads unless essential; no Worker script or extra backend infrastructure. The remaining WA-6 and WA-7 work, split into release blockers and work that can follow Web Alpha, is in `docs/validation/wa6/release-checklist-2026-12-09.md`. WA-6 is not accepted.

### WA-7 — Usability test (8–12 h)

About five moderated think-aloud sessions on the release candidate (protocol in the proposal §15), with tasks from J1–J5. Report in `docs/validation/usability-alpha.md`.

**Accepted when:** five sessions are done; findings are rated by severity; **G3**.

### WA-8 — Release (6–10 h)

Release-quality checklist (proposal §18); production deploy; `web-v0.1.0` tag and notes; 60 s demo recording; PROJECT_INDEX update.

## Estimate and schedule

Total 130–186 h. At about 9 h/week, the midpoint projection is mid-April 2027. **This is a forecast, not a deadline.** It is replaced at R1 with your measured pace, and again after WA-4 if that pace shifts by more than 25%.

## Changes made in WA-0 that you should review

| Change | Why | Where |
|---|---|---|
| E1, X1, I1 tolerances differ from v0.1's (first-order energy for e > 0; grazing timing) | Theory plus disclosed pilot runs on non-registered configurations; copying v0.1 gates would have failed for understood reasons | requirements-0.1.1 §5, §7 |
| X1 uses dt = 1 s (proposal said 10 s) | 86,400 steps is still normal size; better accuracy | requirements-0.1.1 X1 |
| New MUST WA-F14: exact-solution overlay with a ghost marker | The WA-0 close-up showed a 15.3 km along-track error that the dotted line alone hides | requirements-web-alpha, ADR-0005 R8 |
| New rule WA-D4: past/future split per revolution | On closed orbits all revolutions overlap; per-revolution keeps past and future readable | ADR-0005 R4 |
| P1 gated scaling-law predictions (±10%) | Scale invariance of the circular map makes exact predictions possible | requirements-0.1.1 P1 |
| mpmath as a development dependency | Independent high-precision reference (REF-1) | requirements-0.1.1 §4 |
