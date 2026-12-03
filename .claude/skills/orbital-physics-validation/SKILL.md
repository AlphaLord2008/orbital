---
name: orbital-physics-validation
description: Validate an ORBITAL physics change end to end (Python suite, registered v0.1.1 cases, fixture freshness, TS analytic validation, conformance, mutation, tier impact) and record the evidence. Use after any change to src/orbital, scripts/validation, reference or fixture generation, or web/packages/engine.
---

# ORBITAL physics validation

Rules: `.claude/rules/physics-validation.md`. Gates are defined in ADR-0003 §3.3/§4a and the requirements; quote them, never restate new numbers.

Run in order, stop at the first failure and root-cause it. Never adjust a gate.

1. **Python suite:** `.venv/bin/python -m pytest -q` (all pass; report the count).
2. **Registered cases:** `.venv/bin/python scripts/validation/run_v0_1_1.py --check`. It writes nothing and must report "6/6 cases pass".
3. **Fixtures** (if physics output could change):
   - On x86-64, as CI does: `.venv/bin/python -m pip install -e '.[dev]' numpy==2.5.5`, then `.venv/bin/python scripts/reference_mp.py && OPENBLAS_CORETYPE=Haswell .venv/bin/python scripts/generate_fixtures.py`, then `git diff --exit-code -- fixtures/`.
   - On Apple Silicon: do not regenerate for commit. CI's "Fixtures fresh" job is the check; say so. If fixtures must change, CI or `docker run --platform linux/amd64` produces them.
4. **TS engine,** in `web/`, prefixed with `fnm exec --using=../.nvmrc --` if needed:
   - `pnpm test` (analytic validation, T1–T12, C1–C8 in Node)
   - `pnpm mutation` (every mutation caught)
   - `pnpm check:boundary`
   - `pnpm exec vitest run --project browser --browser=chromium`. Firefox and WebKit run in CI.
5. **New rule or test:** show it failing on a deliberate bug, then passing. Engine: add the mutation to `web/scripts/mutation-check.mjs`. Python: report the temporary mutation and its failing output in the PR.
6. **Tier impact (ADR-0008):** list presets whose tier changes (normally none). A preset is promoted only when its registered case passes.
7. **Evidence:** append the commands and results to `docs/validation/<milestone>/` or the PR body. Include measured values next to gates, plus a **not run** list (x86 fixtures, Firefox/WebKit).

Output: a table with columns step | command | result | gate, then the not-run list.
