---
name: orbital-perf-audit
description: Audit ORBITAL web performance against the requirements §6 budgets (bundle size, Lighthouse/A1 startup gates, frame pacing, input latency, texture and heap memory) and record evidence. Use after scene, rendering, bundle or loading changes, or before a milestone's acceptance.
argument-hint: "[base URL or 'local'] [device class A-D]"
context: fork
agent: qa-engineer
---

# ORBITAL performance audit

Target: $ARGUMENTS (default: local production build, this machine).

Budgets: `docs/requirements-web-alpha.md` §6.1–§6.4 (device classes, budgets, responsiveness invariant, amendment A1). Scene-level causes and invariants: the `orbital-threejs-engineering` skill. Quote the budgets; do not restate or reinterpret them.

Run in `web/`, prefixed with `fnm exec --using=../.nvmrc --` if needed:
1. `pnpm build && pnpm size` (first-route JS and CSS budgets).
2. `pnpm --filter @orbital/web run lhci` (A1 startup gates, local, with production headers).
3. Software rendering, as in CI: `pnpm --filter @orbital/web exec playwright test --project=chromium e2e/perf.spec.ts`. These numbers are **recorded only**. They are not device-class evidence.
4. Real GPU on this machine: `cd apps/web && pnpm exec playwright test -c playwright.hw.config.ts perf render --project=chromium` (one worker; parallel workers inflate latency).
5. Against a deployed URL: prefix step 4 with `ORBITAL_BASE_URL=<url>`.

Report:
- A table with columns metric | measured | budget (§ reference) | device/class | rendering (software/GPU) | pass/fail.
- Comparison with the latest figures in `docs/validation/<milestone>/`. Mention notable regressions. This comparison is informal and not a gate: only §6 budgets gate.
- **Not measured:** each device class not physically run (B–D need the reference devices), real phones, and stock Safari or Firefox.

Never present software-rendering or single-machine numbers as class B–D results. Never change a budget, retry count or timeout to pass. Append evidence; do not overwrite earlier results.
