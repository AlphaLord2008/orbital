# Deploy workflow: the `unsafe-inline` header check could not fail (2026-12-08)

**Defect.** In `.github/workflows/deploy.yml`, step "Check deployed headers", the check `! grep -qi 'unsafe-inline' headers.txt` is meant to fail the step when the served CSP contains `unsafe-inline`. GitHub runs a step with no `shell:` key as `bash -e`, and `set -e` does not stop a script on a failing command whose status is inverted with `!`. So the check passed headers it should reject. Found on 2026-12-08 while drafting the replacement for the COOP header check (`docs/validation/wa6/coop-assessment-2026-12-08/` §7 item 4a): the independent review of that draft pointed out that a bare `! grep` cannot fail under `bash -e`, and the same form was already on this line. Confirmed by running `bash -e` on a failing negated command (the next line still ran, exit status 0). It is the only negated command in the repository's workflows.

**Fix.** `if grep -qi 'unsafe-inline' headers.txt; then echo "::error::..."; exit 1; fi`. Nothing else in the workflow changed; the Deploy workflow stays disabled.

**Regression test.** `web/scripts/deploy-headers-check.test.mjs` takes the real header-check lines out of `deploy.yml`, runs them under `bash -e` against fixture headers and checks the exit status. Fixtures: headers that meet every check (must pass); `unsafe-inline` in `style-src` (must fail, and say so); the same in capitals (must fail); `unsafe-inline` added to `script-src` (must fail, and is also caught by the CSP-prefix check); a CSP that does not start as required, or is missing (must fail); no `nosniff` (must fail). The two `style-src` cases are built so that every earlier check passes, so only the `unsafe-inline` check can reject them. Two structural tests keep the test honest: every extracted line must be a `grep -qi` or `if grep -qi` header check (so a drifting marker cannot make it run `curl` or the asset loop, and a negated `! grep` line is rejected), and the "Check deployed headers" step must not set `shell:` (the test reproduces the default `bash -e`). Temporary directories are removed after each run.

**Verification (local, 2026-12-08, Node 26.13.1 from `.nvmrc`).** From `web/`: `pnpm exec vitest run --project node scripts/deploy-headers-check.test.mjs`. For the "before" row, `deploy.yml` was replaced with `git show origin/main:.github/workflows/deploy.yml` and restored afterwards.

| `deploy.yml` | Result |
|---|---|
| As on `main` (`! grep …`) | 9 tests: **3 failed** (the two `unsafe-inline` cases, because the step exits 0, and the structural check, which rejects the negated line), 6 passed |
| With the fix | **9 passed** |

Full local checks on the branch: format, lint, typecheck pass; web unit tests pass. An earlier draft of the test used a fixture that also broke the CSP-prefix check, so it was rejected for a different reason and did not show the defect; it was corrected before the result above.

**Not run.** The Deploy workflow itself (it is disabled, and running it needs the owner), and a live deployment. The test exercises the real lines against fixtures, not a real response. A later change that edits the neighbouring COOP check (ADR-0006 amendment 4a) must extend these fixtures.
