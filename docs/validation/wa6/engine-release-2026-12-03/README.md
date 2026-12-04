# WA-6: engine releases the arrays of an abandoned run

Owner-approved narrow engine change, 2026-12-03 (given in the Claude Code working session). A run superseded between chunks left its four state arrays (about 32 MB at the step cap) to the garbage collector. Closing the `propagateChunks` generator before it returns now detaches them (`ArrayBuffer.prototype.transfer(0)` where present), and the worker closes it.

**No physics change.** No floating-point operation, step order, chunking, error or public result changed. It is resource management with no Python counterpart to port; fixtures are unchanged and must not change.

Run in the working tree on `45d9854` plus this change, MacBook Pro M3 Pro (Apple Silicon):

| Step | Command | Result |
|---|---|---|
| Python suite | `.venv/bin/python -m pytest -q` | 278 passed |
| Registered cases | `scripts/validation/run_v0_1_1.py --check` | 6/6 pass |
| TS unit, analytic validation, T1–T12, C1–C8 in Node | `pnpm test` | 233 passed (11 new) |
| Mutation | `pnpm mutation` | M1–M10 caught |
| Engine boundary | `pnpm check:boundary` | pass |
| Browser conformance | `pnpm exec vitest run --project browser` (Chromium, Firefox, WebKit) | 504 passed |
| Typecheck, lint, format, build, size | | pass; JS 256.23 kB gzip, CSS 14.54 kB |
| E2E | Playwright, Chromium | 29 passed |

**Test first.** Before the change, the 3 early-close tests in `release.test.ts` failed (8 passed). New mutations: M8 (closed run not released), M9 (released on completion too), M10 (`transfer()` instead of `transfer(0)`).

**Speed and bit identity** (`bench.mjs.txt`): 10⁶-step `propagate` in Node, median of 15 repetitions, 6 interleaved runs each: 44.4–46.4 ms before, 45.0–46.6 ms after. SHA-256 of the returned arrays and status identical before and after for the step-cap, chunked, impact and escape runs.

**Memory effect in Node** (`mem.mjs.txt`): five abandoned 10⁶-step runs without forced collection held up to 88.8 MiB of array buffers before, nothing above baseline after. The §6.2 budget in the app is measured separately on the combined build.

**Tier impact (ADR-0008):** none.

**Not run:** x86-64 fixture freshness (CI); Firefox and WebKit e2e (CI); the worker's call has no unit test (no worker harness).

**Left alone:** after an impact run the untrimmed arrays wait for the garbage collector, as does a trajectory superseded after its final chunk.
