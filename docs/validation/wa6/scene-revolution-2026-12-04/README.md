# WA-6: line vertices only for the revolution being drawn

Owner-approved in principle, 2026-12-04 (Claude Code working session), to be confirmed before implementation. Proposal: `docs/validation/wa6/scene-geometry-proposal.md` (pull request #19). MacBook Pro M3 Pro; one machine; Chromium only for pixels and pacing.

## Confirmation, with the scratch prototype, before implementing

| Question | Evidence |
|---|---|
| Trajectory accuracy | Code: the per-revolution arrays were read in one place, as input the line library copies. Worker, decimation, indices and every number are untouched |
| Visual fidelity | `pixels-prototype.log`: 84/84 frames identical (3D canvas pixels and visible overlay marks): six scenarios up to 10,800 revolutions, Explore and Analyze, first/early/middle/last sample, scrubbing back, Top-down and Fit. A control of the current build against itself also gave 84/84. Software rendering; Earth texture pinned to 2K; interface hidden over the canvas |
| Frame pacing | `pace.log`: GPU, 10,000× and Fit, on 181 and 10,800 revolutions, 2 runs each: 60 fps, p95 16.7–16.8 ms, no long tasks, both builds |

The first comparison harness was not deterministic (a build differed from itself: texture timing, interface over the canvas, and positions kept by hidden overlay marks) and proved nothing (`pixels-first-harness-not-deterministic.log` shows an intermediate state). It was fixed before the figures above. The first full run of the fixed harness hit a 590 s wrapper limit one case short; that case was run separately (end of `pixels-prototype.log`).

## Implementation

`scene/segment.ts`, used by `Scene.tsx`. `pixels-final.log`: the implemented build against the current one, again 84/84, control 84/84. `segment.test.ts`: equal to building every revolution in advance (circular, ellipse, coarse step, impact, escape; failed before the module existed); two deliberate bugs caught (`seg-mutation.log`). Mutation table, boundary, size (JS 257.12 kB) pass; e2e three browsers 101 passed, 4 skipped; format, lint, unit 244/244.

Memory is measured on the combined build (pull request #19). Not verified: other devices and browsers for pixels and pacing; context loss is covered only by the existing e2e test.

**Correction (2026-12-05).** The sentence above about the first full run of the fixed harness is wrong. The 590 s wrapper limit ended the wrapper, not the comparison, which went on and wrote complete control and prototype sections to `pixels-prototype.log` (84/84 each). The case run separately afterwards (last two lines) repeats one already in the section.
