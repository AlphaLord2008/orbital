# WA-6 proposal: build scene geometry for the drawn revolution only

**Status: proposed 2026-12-03; approved in principle 2026-12-04, confirmed and implemented in pull request #23** (evidence: `docs/validation/wa6/scene-revolution-2026-12-04/` on that branch). The text below is the proposal as made.

## Problem

At the step cap with a 60 s time step the run has about 10,800 revolutions and peaks at 488–515 MB (limit 250 MB; [`final-2026-12-03/`](final-2026-12-03/README.md)). `prepare()` in `Scene.tsx` builds a forward and a reversed vertex array for **every** revolution (about 28 MB per result at this size), but a frame only ever draws the current one (ADR-0005 R4).

## Proposal

Build the two arrays when playback or scrubbing enters a revolution, and keep only that pair.

- **Scope:** `Scene.tsx` only; the prototype changes 12 lines and removes 12.
- **Unchanged:** the worker, decimation and event preservation (ADR-0005 R3, R16), which vertices are drawn, past and future styling (R4), the camera fit, every number on screen. No ADR change.
- **Ownership:** the scene already holds its result while it draws it, so reading samples later is covered.

## Evidence so far (scratch prototype, `final-2026-12-03/scene-prototype.patch.txt`)

| | Combined build | With the prototype |
|---|---|---|
| Peak memory, 10,800 revolutions, 3 sessions | 488–515 MB (safe 470–490) | 217–223 MB (safe 205–207) |
| Input → result p95, same runs | 235–302 ms | 201–203 ms |

The prototype was type-checked and built. **Not verified:** that it draws identically; frame pacing when revolutions change quickly (high playback rates, scrubbing); context loss; any other scenario; any device but one.

## Acceptance if approved

1. A test that the arrays built on demand equal those built in advance, for circular, ellipse, impact and escape runs.
2. Pixel comparison of paused frames against the current build at first, middle and last revolution, in Explore and Analyze.
3. Frame pacing at the highest playback rate on the 10,800-revolution run, and `perf.spec` and `render.spec` unchanged.
4. Memory: within 250 MB in every scenario of the table above, over repeated sessions, then on the class D phone.

## Alternative not recommended

Merging all revolutions into shared buffers and drawing ranges: a larger change to the line rendering, with no evidence it is needed.
