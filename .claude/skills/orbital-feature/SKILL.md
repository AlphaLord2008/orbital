---
name: orbital-feature
description: Run ORBITAL's development workflow for a roadmap item, fix or feature, from intake to a draft PR awaiting the owner. Use when starting any non-trivial ORBITAL change. Scales down for docs-only or trivial changes.
argument-hint: "<roadmap item, requirement IDs or task>"
---

# ORBITAL change workflow

Task: $ARGUMENTS

Follow `CLAUDE.md` (Workflow). Do each step only when it applies, and say in one line which steps you skip and why.

1. **Intake.** Find the roadmap entry (`docs/roadmap-web-alpha.md`) and requirement IDs. If none exist, draft them and stop for the owner. Write the acceptance criteria you will verify, quoting existing gates rather than inventing numbers.
2. **Branch.** `git fetch origin`, then `git switch -c <milestone>/<slug> origin/main`, then `git branch --unset-upstream`. Never work on `main`.
3. **Architecture** (ADR-governed surface or new dependency): `/orbital-arch-review`. If it returns "ADR revision needed", "New ADR needed" or "Conflicts", stop for the owner.
4. **Physics** (physics change only): delegate to the `astrodynamics-engineer` agent. A new test condition needs pre-registration approved by the owner before any registered run.
5. **Implement.** Test first (show the failing test), then the smallest change. UI: `orbital-design-director` and `orbital-threejs-engineering`. Commit in small steps: `<milestone>: <what>`.
6. **Test.** The affected local checks from `CLAUDE.md`. Use the `qa-engineer` agent when the run is broad (several suites or e2e). UI: `orbital-visual-qa`. Performance: `/orbital-perf-audit`. If the acceptance guard asks about a threshold change, stop and explain to the owner; never work around it.
7. **Independent review.** The `independent-reviewer` agent on `git diff origin/main...HEAD`. Fix the findings, then ask it to re-check only those. Skip only for docs-only changes under ~20 lines.
8. **Draft PR.** Push the branch (the owner confirms the push). Then `gh pr create --draft`, with `.github/pull_request_template.md` completely filled in: tests run with results, conformance and validation status, and decisions. Watch CI with `gh pr checks <n>`, and fix failures at their root.
9. **Hand-off.** Report the PR URL, the CI state, the review verdict, and what remains for the owner (merge, device tests, approvals). Do not mark the PR ready and do not merge.
