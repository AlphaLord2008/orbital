# WA-6 performance budget audit, 2026-12-03

Every budget in requirements-web-alpha §6, against `main` at `45d9854`: a local production build served with the production `_headers` and **no compression**. Machine: MacBook Pro Mac15,6, M3 Pro, 18 GB, macOS 26.6.2, AC power, Low Power Mode off, other desktop applications running (`environment.json`). GPU figures: Chromium 159, ANGLE Metal. This is a class A machine type; it is not confirmed as *the* reference device. No threshold, test or budget was changed.

> **Corrections, 2026-12-03 (later the same day).** (1) The highest font total is not 175,328 B but **185,704 B**: the Evidence tab and presentation mode load one more face. (2) The heap budget has been ruled on: array buffers count, peak without forced collection, main thread plus worker. On that measure this build **misses** it (414–627 MB). Both: [`../memory-2026-12-03/`](../memory-2026-12-03/README.md). The text below is the audit as recorded.

## §6.2 budgets and §6.4 gates

| Budget (class A) | Limit | Measured | Verdict |
|---|---|---|---|
| Input → orbit, normal, p95 (12 runs) | ≤ 100 ms | 21 ms | met |
| Input → orbit, 999,000 steps, p95 (20 runs) | ≤ 400 ms | 206.6 ms (max 228.5) | met |
| Frame rate, autoplay (3 runs) | 60 fps | 60.0 fps | met |
| Frame interval p95 | ≤ 25 ms | 16.7–16.8 ms | met |
| Playback long-task blocking | ≤ 5 % | 0 | met |
| Orbit visible after navigation | ≤ 3.0 s | 124 ms from a local server, no network | met locally only; **not measured over a network** |
| First-route JS, gzip | ≤ 300 KB | 256.15 KB | met |
| **Fonts** | ≤ 120 KB | **145.8 KB** in the Explore first view | **missed** (finding 1) |
| First Earth texture | ≤ 400 KB | 232.0 KB | met |
| Transfer before first orbit | ≤ 1.2 MB | about 643 KB, gzip estimated offline (1,368 KB uncompressed) | **estimate only**; measure on the preview |
| LCP / CLS (Lighthouse, 3 runs) | ≤ 2.5 s / ≤ 0.1 | 1.46–1.48 s / 0.018 | met |
| FCP (Lighthouse) | ≤ 1.8 s | 1.09 s, 0.28 s, 0.28 s | met |
| Lighthouse accessibility | 100 | 100 | met |
| JS heap at 999,000 steps | ≤ 250 MB | V8 heap peak 14.6 MB; array buffers 315 MB peak, 172 MB after forced GC; worker not measured | **needs a definition** (finding 2) |
| GPU Earth texture | ≤ 192 MB | 178,956,971 bytes (8K, computed by construction, reached at closest zoom, 1512 × 860 @2x) | met by construction; driver memory not measured |

Lighthouse performance score: 0.93–0.96 (warning only). Software rendering (SwiftShader, not a device class): 25.8 fps, p95 50.1 ms, one 109 ms long task, worst input 80 ms.

## §6.3 responsiveness invariant

| Item | Evidence | Verdict |
|---|---|---|
| 1. No main-thread task > 50 ms from a result | No long task over 20 runs of 999,000 steps; longest frame 33.3 ms | met on this machine |
| 2. Previous result keeps rendering while computing | Frame interval p95 16.7 ms during the same runs | met on this machine; interaction during a run not separately measured |
| 3. Progress over 150 ms; chunked = unchunked bit for bit | Bit identity: `web/packages/engine/test/engine.test.ts` (in `pnpm test`) | bit identity tested; **progress display not measured** |
| 4. New input supersedes within one frame | The smoke test shows the last input wins; the worker yields between 50,000-step chunks | **one-frame timing not measured** |
| 5. INP ≤ 200 ms | Worst input 64, 48, 48 ms (3 runs, 27 events each) | met |

## §6.1 render quality (code inspection, not a measurement)

| Class | Required | Implemented | Verdict |
|---|---|---|---|
| B | 4K Earth, pixel ratio ≤ 1.5 | Pixel ratio ≤ 2 for every device (`Scene.tsx`). `maxTier` (`earth.ts`) allows 8K on a non-touch machine with an 8192 GPU limit and 8 GB or unreported memory | **not implemented** (finding 3) |
| D | 2K Earth, pixel ratio 1.5, no MSAA | Up to 4K unless ≤ 2 GB is reported; pixel ratio ≤ 2; MSAA always on | **not implemented** (finding 3) |

## Findings, each needing an owner decision

1. **Fonts over budget.** Seven faces load for the first view. Sans 400/500/600 and Mono 400/500 (100.6 KB) start before the first orbit; Serif 400 italic and Sans 300 (45.2 KB) follow about 3 ms later. Analyze on a cold load: 151.0 KB; Explore then Analyze: 175.3 KB. The extra faces came with WA-6B (`48173cf`); `.size-limit.json` has no font entry, so nothing gated it. Counting only fonts requested before the first orbit would pass, but §6.2 does not say that.
2. **"JS heap" is ambiguous** about array buffers. The retained 172 MB is consistent with the 160 MiB result cache (`sim/client.ts`).
3. **Class B and D render quality** differs from §6.1.

Proposed exceptions or fixes are in [`../device-validation.md`](../device-validation.md) §7. None is approved.

## Not measured

Classes B–D; real phones; stock Safari and Firefox; a deployed URL (compression, caching, network); GPU driver memory; the 8K upload stall (last measured in WA-6: 184 ms).

## Note added after re-review

The second run in `11-measure-script-check.log` used the recorded harness with one change that was not saved: its `console.log` also printed `transferKB`, `largerTextureKB` and `fontKB` from `orbital.state()`.

## Files

`01`–`07`: command logs. `08`: probe for fonts, large runs and heap (`probe.mjs.txt`). `09`: transfer estimate. `10`: 8K texture probe (`probe-texture.mjs.txt`). `11`: a check that `../device-measure.js` runs, in emulated browsers (`measure-script-check.mjs.txt`). `lighthouse-*.json`, `environment.json`. The probes are ad hoc scripts, not repository tests.
