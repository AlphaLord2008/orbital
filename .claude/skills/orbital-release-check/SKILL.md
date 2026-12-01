---
name: orbital-release-check
description: Owner-invoked Go/No-Go readiness report for an ORBITAL PR, milestone or release. Read-only; never merges, tags, deploys or runs workflows.
argument-hint: "<PR number | milestone (e.g. WA-6) | release (e.g. web-v0.1.0)>"
disable-model-invocation: true
context: fork
agent: independent-reviewer
---

Produce a Go/No-Go readiness report for: $ARGUMENTS. This is a report only. Do not change anything.

Check and cite evidence for each item:
1. **CI:** `gh pr checks <n>`, or `gh run list --branch main --limit 5`, on the exact head commit. Every required check in "CI" passed. Deploy is intentionally disabled; report its state and do not treat it as a check.
2. **Acceptance:** the roadmap entry's "Accepted when" (`docs/roadmap-web-alpha.md`) and its gate (G1–G3). List every criterion as met (with evidence link), not met, or excepted (with the owner's approval on record).
3. **Validation integrity:** no unapproved change to tolerances, gates, budgets, skip markers, fixtures or `requirements-0.1.1.md` since the last release tag or merge base (`git diff <base>...<head>` on those paths).
4. **Evidence:** `docs/validation/<milestone>/` exists. Claims match the runs. The not-verified items are listed (device classes, real phones, screen readers, stock browsers).
5. **PR hygiene:** the template is complete, and decisions and ADR revisions are recorded. Draft or ready state reported.
6. **Release notes and docs** (for a release): release notes drafted. The README status and roadmap status are consistent with the evidence.

Output:
- **Verdict:** `GO` | `NO-GO` | `GO with owner-accepted exceptions`
- A table with columns item | status | evidence
- **Blocking items**
- **Owner actions** (only the owner performs these): approve exceptions, mark ready, merge, re-enable Deploy or deploy, tag, publish release, update `PROJECT_INDEX.md`
