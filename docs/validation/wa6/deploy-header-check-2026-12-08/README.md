# Deploy workflow: the `unsafe-inline` header check could not fail (2026-12-08)

**Defect.** In `.github/workflows/deploy.yml`, step "Check deployed headers", the check `! grep -qi 'unsafe-inline' headers.txt` is meant to fail the step when the served CSP contains `unsafe-inline`. GitHub runs a step with no `shell:` key as `bash -e`, and `set -e` does not stop a script on a failing command whose status is inverted with `!`. So the check passed headers it should reject. Found on 2026-12-08 by the independent reviewer of the COOP assessment, then confirmed by running `bash -e` on a failing negated command (the next line still ran, exit status 0). It is the only negated command in the repository's workflows.

**Fix.** `if grep -qi 'unsafe-inline' headers.txt; then echo "::error::..."; exit 1; fi`. Nothing else in the workflow changed; the Deploy workflow stays disabled.

**Regression test.** `web/scripts/deploy-headers-check.test.mjs` takes the real header-check lines out of `deploy.yml`, runs them under `bash -e` against fixture headers and checks the exit status. Fixtures: headers that meet every check (must pass); `unsafe-inline` in `style-src` (must fail, and say so); the same in capitals (must fail); `unsafe-inline` added to `script-src` (must fail, and is also caught by the CSP-prefix check); a CSP that does not start as required, or is missing (must fail); no `nosniff` (must fail). The two `unsafe-inline` cases above are built so that every earlier check passes, so only the `unsafe-inline` check can reject them.

**Verification (local, 2026-12-08).**

| `deploy.yml` | Result |
|---|---|
| As on `main` (`! grep …`) | 7 tests: **2 failed** (the two `unsafe-inline` cases: the step exited 0), 5 passed |
| With the fix | **7 passed** |

An earlier draft of the test used a fixture that also broke the CSP-prefix check, so it was rejected for a different reason and did not show the defect; it was corrected before this result.

**Not run.** The Deploy workflow itself (it is disabled, and running it needs the owner), and a live deployment. The test exercises the real lines against fixtures, not a real response. A later change that edits the neighbouring COOP check (ADR-0006 amendment 4a) must extend these fixtures.
