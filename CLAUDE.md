# ORBITAL: engineering instructions for Claude Code

ORBITAL is a physics-validated orbital mechanics simulator: an authoritative Python engine (`src/orbital/`) and the Web Alpha browser app (`web/`), whose TypeScript engine is held to the Python one by fixtures. This file holds standing engineering rules. It is **not** a status tracker: project status lives in `docs/roadmap-web-alpha.md` (milestones, gates, acceptance state) and `BACKLOG.md`. The owner's cross-project `PROJECT_INDEX.md` is kept outside this repository; do not recreate or edit it here.

## Sources of truth: read the relevant one before changing its area

| Area | Document |
|---|---|
| Toolchain and physics-core boundary | ADR-0001 |
| Frame, units, constants, state, timestep, impact | ADR-0002 |
| Browser engine, fixture contract, Python → fixtures → TS governance | ADR-0003 §3.3 and §4a |
| Scene frame, Earth, camera; display fidelity | ADR-0004; ADR-0005 |
| Hosting, deploy, headers | ADR-0006; `docs/deploy.md` |
| Frontend stack, repository layout, PR workflow | ADR-0007 |
| Evidence tiers and what may be claimed | ADR-0008 |
| Requirements | `docs/requirements-0.1.md`; `docs/requirements-0.1.1.md` (frozen); `docs/requirements-web-alpha.md` |
| Evidence | `docs/validation/` |
| Design identity and tokens | `docs/design/`; the owner's user-level skills (synced from claude.ai, not in this repository) `orbital-design-director`, `orbital-threejs-engineering`, `orbital-visual-qa` |

Physics-specific procedure loads automatically from `.claude/rules/physics-validation.md` when physics files are touched.

## Non-negotiables

1. **Python is the physics authority.** A physics change starts in `src/orbital/` with requirements, tests and validation, then regenerated fixtures, then the TS port (ADR-0003 §3.3).
2. **Never weaken acceptance to get a pass.** Do not loosen a tolerance, gate, budget or comparison, skip/xfail/only a test, delete an assertion or drop a mutation. A miss is root-caused (ADR-0003 §3.3(5)). A changed acceptance value needs the owner's written approval, recorded like ADR-0003 §4a.
3. **`docs/requirements-0.1.1.md` is pre-registered** and SHA-256-checked in CI. Never edit it. New conditions need a new pre-registration whose hash is committed before any registered run.
4. **`fixtures/` is generated**, never hand-edited (generators and platform caveat in the physics rule).
5. **Evidence is append-only.** Never delete or rewrite recorded results, failures or screenshots in `docs/validation/`, or ADR history. Add a dated correction instead.
6. **Claim only what ran.** Tiers follow ADR-0008 (exact match; conservation never raises a tier; unvalidated means no accuracy claim). Report a check you did not run as "not run", with the reason. Hardware, real-device, screen-reader and stock-browser results are never inferred from CI.
7. **No casual dependencies.** `@orbital/engine` has zero runtime dependencies and no DOM (`pnpm check:boundary`). Any new runtime dependency needs a one-line justification in the PR, and usually an ADR note.

## Authorization

Claude may create branches, commit, push feature branches, open **draft** PRs and comment on them.
Without the owner's explicit approval of that specific action, Claude never merges; pushes to `main`; force-pushes; pushes tags; creates releases; runs, enables or disables workflows (Deploy is intentionally disabled); deploys or rolls back with wrangler; changes repository settings, rulesets, secrets or the Claude guards in `.claude/`; or marks a PR ready.
The hooks in `.claude/hooks/` are a safety net, not a grant of permission. CI and the `main` ruleset are the gates.

## Local commands (repository root unless noted)

- Python 3.12 venv, once: `.venv/bin/python -m pip install -e '.[dev]'`
- `.venv/bin/python -m pytest -q` and `.venv/bin/python scripts/validation/run_v0_1_1.py --check`
- Web, in `web/`, with Node and pnpm from `.nvmrc` and `packageManager`. On a machine whose default Node differs, prefix with `fnm exec --using=../.nvmrc --`:
  - `pnpm install --frozen-lockfile`
  - `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm mutation && pnpm check:boundary && pnpm build && pnpm size`
  - `pnpm --filter @orbital/web exec playwright test --project=chromium` (software rendering, like CI; real GPU: `playwright.hw.config.ts`)
  - `pnpm exec vitest run --project browser --browser=chromium` (engine conformance in a browser)
- CI (`.github/workflows/ci.yml`) is authoritative. Fixture freshness (x86-64) and Firefox/WebKit may only be verifiable there; say so.

## Conventions

- One branch per task from a freshly fetched `origin/main`: `<milestone>/<slug>` (e.g. `wa7/usability-protocol`). Never leave `origin/main` as a branch's upstream.
- Commit subjects: `<milestone>: <what>` (e.g. `WA-6: ...`). Small commits.
- PRs fill in `.github/pull_request_template.md` completely, including conformance and validation status ("not affected" or "pending" explicitly).
- Evidence goes under `docs/validation/<milestone>/`; screenshots as compressed JPEG.
- Do not add documents that restate an ADR, a requirement or the roadmap. Link instead.

## Workflow (proportionate: skip what does not apply)

1. **Intake:** the roadmap item and requirement IDs. If none exist, draft them for the owner's approval.
2. **Architecture:** only for an ADR-governed surface or a new dependency: `/orbital-arch-review`. A new or revised ADR needs the owner's approval.
3. **Physics:** only for physics changes: the `astrodynamics-engineer` agent with `orbital-physics-validation`. New test cases are pre-registered and approved before they run.
4. **Implement:** test first; the smallest change. UI work follows `orbital-design-director` and `orbital-threejs-engineering`.
5. **Test:** the affected local checks (the `qa-engineer` agent for broad runs). UI: `orbital-visual-qa`. Performance: `/orbital-perf-audit`.
6. **Independent review:** the `independent-reviewer` agent on the final diff. Fix, then re-check only the open findings.
7. **Draft PR:** template complete; CI green.
8. **Owner:** reviews, marks ready, merges. Releases: `/orbital-release-check` reports Go/No-Go; tagging and deploying are the owner's.

A docs-only or trivial change needs steps 4, 7 and, if useful, 6. One agent edits at a time. Use agents at gates, not for every edit. `/orbital-feature` runs this workflow.
