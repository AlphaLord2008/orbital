# ORBITAL Web Alpha — Design (WA-0)

Status: **G1 passed, 2026-11-25.** Harshith Vaibhav approved, in writing, the desktop designs (Explore, Analyze, circular and elliptical orbits, impact and analytical comparison, escape, invalid-input and computing states, presentation mode, methodology page), mobile designs M1–M5, the visualization concept and the design system v2, after independent review with ChatGPT of the 12-page desktop export and the 7-page mobile and concept supplement. No further major design revisions are required. Production UI (WA-3 onward) builds to these designs.

| Deliverable | Link | Notes |
|---|---|---|
| ORBITAL Design System | https://claude.ai/artifact/EctQCVDdq7xYU1ETLfEefV | v2: brand book, tokens (one theme, Observatory dark), 22 components with every state, cover. A copy of the tokens is in `tokens.json` here. |
| High-fidelity designs | https://claude.ai/artifact/Cyj73JYUkiWbcAZCADMFLV | Revision 2: desktop D1–D9, mobile M1–M5, visualization concept |
| Renders | `renders/rev2/` | 13 stills used by revision 2, plus `anchors.json` (screen positions) and `readouts.json` (engine values at each playhead, with osculating elements for reference only). `renders/` holds the rev-1 stills. |
| Render tooling | `scripts/design/render_wa0_r2.py` | Reproduces every rev-2 still and both JSON files bit for bit from orbital v0.1.0 (verified 2026-11-24) |

## WA-6B amendment (approved 2026-11-28)

Harshith Vaibhav approved the consolidated WA-6B hybrid (six screens: Explore, Explore with the scenario popover, Analyze, Presentation, Mobile, Mobile scenario sheet) as the visual reference for the production UI. It supersedes the D1–D9 and M1–M5 layouts; tokens, components, colour semantics and the honesty rules are unchanged except as listed here.

- **Lighting (principle 1 amended, option 1).** A fixed illustrative key light and a restrained atmospheric rim are permitted. The light is fixed to the camera (52° left of and 16° above the line of sight), so it can never stand for the Sun; the view always carries the caption "Illustrative lighting, not the Sun". No Sun direction, date, eclipse, day/night or atmosphere is modelled or implied. Starfields, ground tracks and real dates remain excluded. (WA-D6, ADR-0004, ADR-0005 R9.)
- **Identity.** Wordmark: the mark (Earth, an orbit tilted −24°, the spacecraft) and ORBITAL in Plex Sans 600 at 0.28 em tracking; tagline in Plex Serif italic: "Every computed orbit is integrated step by step."
- **Type.** IBM Plex Serif (400, 400 italic) joins Sans and Mono for the headline, the scenario sentence and the *exact* / *run* tags; Plex Sans 300 for the large Explore and presentation readouts. The 12 px floor and no condensed faces still apply.
- **Composition.** Explore is full-bleed: scenario chip and popover top-left, camera and legend top-right, readouts bottom-left, the playback capsule bottom-centre. Analyze: a 452 px drawer (Diagnostics, Evidence, Setup) and a 248 px dock with the transport and linked figures (Fig. 2 altitude with exact apsides, Fig. 3 energy drift with its limit) on one time axis. Every HUD block that could cover the orbit is marked `data-occludes`, and the view frames the orbit in the space left free.
- **Timeline.** The altitude strip plots computed altitude with revolution ticks and the playhead. Its scale spans at least 1 000 km (or 10 % of the altitude) on round bounds that are printed beside it and given in its accessible description, so the few-km oscillation of the stored state (see the finding below) is never drawn as a large wave.
- **Tier marks.** Check in a circle (validated), ring and dot (tested), triangle (none), as in the design-system artifact.
- **Motion.** Panels and popovers enter in 150–200 ms (ease-out); camera presets fly as before; nothing animates under `prefers-reduced-motion`.

## WA-6 amendment (approved 2026-12-05)

Harshith Vaibhav approved the responsive phone header of pull request #24: below 440 px of header width the "ORBITAL" lettering is visually hidden; the logo stays and "ORBITAL" stays the accessible page heading. This makes room for the phone Data view button (WA-A2).

## Screens (revision 2)

| ID | Mode | Screen | What it proves |
|---|---|---|---|
| D1 | Explore | ISS · Validated reference | First-visit experience: scenario card, three primary readouts at 28 px, ringed spacecraft with a not-to-scale label, slim transport |
| D2 | Analyze | The same ISS run at the same sample | Mode switch keeps run, time and camera; all controls; primary, secondary (exact) and Advanced diagnostics; V0 evidence marked Completed |
| D3 | Analyze | Ellipse · Unvalidated, E1 pending | Pending evidence card (limits, em-dash values, Pending · WA-2); exact solution and velocity arrow on |
| D4 | Analyze | Unvalidated run + invalid altitude | Tier 3; WA-E2 (last valid result dimmed, field error) |
| D5 | Analyze | Impact · I1 pending | Numerical impact cross vs analytical crossing diamond; Impact detail inset |
| D6 | Explore | Large run computing | Responsiveness invariant: progress, Cancel, previous GEO run still interactive |
| D7 | Explore | Escape · X1 pending | Unbound trajectory; "no period" handled in the primary readouts |
| D8 | — | Presentation mode | Classroom readability (40 px readouts) |
| D9 | — | How this works | Editorial methodology: hero with key results, table of contents, numbered sections, Completed and Pending chips, new sections on reading the numbers and on impact |
| M1 | Explore | Main simulation, sheet collapsed | Primary readouts and transport on a phone; scene stays visible |
| M2 | Explore | Controls sheet | Essential controls at touch size; route to all controls in Analyze |
| M3 | Analyze | Diagnostics · E1 pending | Primary, secondary (exact), Advanced collapsed |
| M4 | Explore | Playback | Scrub bubble, rate picker, step and revolution skip, loop; marker hidden behind the Earth with a hint |
| M5 | Analyze | Advanced and evidence | ε, h, drift plot, run values, V0 evidence Completed |
| Concept | — | Visualization concept | Layer rules incl. ring and velocity arrow; four regimes; impact marks; ghost marker; exact elements; pipeline |

Every number on every screen comes from orbital v0.1.0 output or closed-form two-body formulas. Presets whose v0.1.1 case has not run show **Unvalidated · ID pending**, which is today's real state.

## Change requests from review

| # | Request (review of the 10-page PDF, 2026-11-24) | Resolution |
|---|---|---|
| 1 | Explore and Analyze modes sharing one simulation and state | WA-F18; ADR-0005 R11; ModeSwitch component; D1/D2, M1–M5. Switching changes panel density only. |
| 2 | Typography: readability, hierarchy, no tiny text | Type scale raised: labels 14, values 15, captions 13, floor 12 px; primary readouts 28 (Explore) / 22 (Analyze); WA-A11; DS v2 |
| 3 | Spacecraft easier to identify; keep "not to scale"; optional velocity indicator | 12 px disc + 26 px selection ring, permanent label with leader; hidden-behind-Earth hint; velocity arrow from sample k (WA-F19, R12–R13). Also fixed a renderer bug that drew strokes and the marker at half their intended CSS size. |
| 4 | Diagnostics hierarchy: primary / secondary / advanced | WA-F7/F8; PrimaryReadouts, KeyValue, Disclosure components. Secondary values are exact closed-form elements (see finding below). |
| 5 | Methodology editorial layout, all science kept | D9 rebuilt: hero, key-number callouts, TOC, numbered sections, pull quote; all rev-1 content kept, plus "Reading the numbers" and "Impact" sections |
| 6 | Distinguish pending v0.1.1 measurements from completed results | ResultStatus chips (Completed solid/check/date vs Pending dashed/clock/milestone); em-dash pending values; pending TierBadge; WA-F9 |
| 7 | Numerical impact detection vs analytical surface crossing | Red cross vs open cyan diamond, labelled; Impact detail inset when under 24 px apart; WA-F10, R14 |
| 8 | Dedicated mobile designs: main, controls, diagnostics, playback | M1–M5 |

**Finding made during the revision.** Orbital elements computed from the integrator's stored state are wrong by about ω·Δt because semi-implicit Euler's r and v are half a step apart: on the circular ISS preset they give e = 0.00098 and apsides at 393.4 and 406.7 km. Secondary diagnostics therefore show exact elements, tagged *exact*; run values are under Advanced (ADR-0005 R15, §2b). The same effect makes the ISS altitude readout oscillate between 396.2 and 403.8 km without growing; the methodology page explains it.

## Reproducing the renders

```
ORBITAL_EARTH_TEXTURE=/path/to/blue-marble-4096x2048.jpg python scripts/design/render_wa0_r2.py docs/design/renders/rev2
```

The rev-1 stills in `renders/` were made by `render_wa0.py` with `render.py` at commit fe8dd4a. The rev-2 `render.py` sizes strokes and markers in CSS pixels, so `render_wa0.py` no longer reproduces those files bit for bit.

**Texture provenance.** The WA-0 stills used the NASA Blue Marble topography/bathymetry composite (4096 × 2048) as redistributed in the open-source three-globe project, because NASA's site was not reachable from the design environment. Production (WA-3) downloads the original from NASA Visible Earth, checks it, and credits "NASA Earth Observatory".

## G1 review checklist (revision 2) — passed 2026-11-25

- [x] Explore feels uncluttered for a first-time student; Analyze has everything an engineer needs
- [x] Mode switch keeps the same run, time and camera
- [x] All panel text readable at 100% zoom; nothing below 12 px
- [x] Spacecraft findable at a glance on every screen, including mobile
- [x] Diagnostics hierarchy and "exact" tagging acceptable
- [x] Completed vs Pending is unmistakable
- [x] Numerical impact vs analytical crossing is unmistakable
- [x] Methodology reads as an editorial page with all science intact
- [x] Mobile main, controls, diagnostics and playback acceptable

## Non-blocking implementation considerations recorded at G1

These do not change the approved designs. Each is assigned to the place that enforces it.

| # | Consideration | Enforced by | Verified in |
|---|---|---|---|
| G1-1 | Test mobile layouts on smaller screens, in landscape, with browser safe areas and with the on-screen keyboard open | requirements WA-A12 | WA-6 (Playwright device matrix + real phone) |
| G1-2 | Trajectory simplification and visual interpolation must preserve scientifically important events and discrepancies | ADR-0005 R16; requirements WA-D10 | WA-4 property tests |
| G1-3 | The dashed behind-Earth spacecraft indicator is an intentional, labelled exception to normal occlusion | ADR-0005 R12; requirements WA-D5 | WA-4 occlusion test scene |
| G1-4 | Distinguish computed physics from illustrative rendering elements | ADR-0005 R17; requirements WA-F13 | WA-5 methodology page and Data view |
| G1-5 | Do not present browser-engine validation as completed until WA-2 conformance passes | requirements §11 | WA-2 report; WA-5 evidence UI |
