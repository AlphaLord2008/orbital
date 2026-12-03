---
paths:
  - "src/orbital/**"
  - "tests/**"
  - "scripts/validation/**"
  - "scripts/reference_mp.py"
  - "scripts/generate_fixtures.py"
  - "fixtures/**"
  - "web/packages/engine/**"
---

# Physics and validation rules (load when touching physics files)

Governing text: ADR-0002 (frame, units, state), ADR-0003 §3.3 and §4a (fixtures, conformance gates), ADR-0008 (tiers), `docs/requirements-0.1.md` (T1–T12), `docs/requirements-0.1.1.md` (registered cases V0, P1, E1, X1, I1, P2; frozen). This file adds only procedure; it does not restate their numbers.

- **Order of work.** Python change, tests and validation first. Then fixtures. Then the TS port, which must pass analytic validation against the mpmath references, ported T1–T12, and C1–C8 conformance in Node and three browsers.
- **Fixtures.** Generate with `.venv/bin/python scripts/reference_mp.py`, then `OPENBLAS_CORETYPE=Haswell .venv/bin/python scripts/generate_fixtures.py` (pinned `numpy==2.5.5`). Only x86-64 output is authoritative: `generate_fixtures.py` refuses other architectures. `reference_mp.py` has no such guard; one local run on Apple Silicon (2026-12-01) rewrote `conics-holdout.json` with last-ulp differences. That observation is not yet recorded in `docs/validation/floating-point.md`, so treat it as unverified. On a Mac, rely on CI's "Fixtures fresh" job or `docker run --platform linux/amd64`. Never commit Mac-generated fixtures. If a local run dirties `fixtures/`, report it and restore the committed bytes.
- **New test conditions.** Write the requirements first, with gates and predictions. The owner approves, and its SHA-256 is committed (with a CI integrity check) **before** any registered run. Pilots are labelled pilots. Results are written once by the runner and never edited by hand.
- **Misses.** Root-cause them: integrator, units, constants, the reference itself, or floating point (`docs/validation/floating-point.md`). Report the measured value next to the gate. A clarification of a gate follows the ADR-0003 §4a pattern: written rationale, before/after numbers, owner approval, original text kept.
- **Mutation evidence.** A new rule or test needs a deliberate bug that it catches: `web/scripts/mutation-check.mjs` for the engine; for Python, a temporary local mutation reported in the PR.
- **Two languages.** Every physics change costs a port and fixtures. Say so in the plan and estimate.
- **Tier impact.** State whether any preset's tier (ADR-0008) changes, and update the methodology entry only from measured results.
