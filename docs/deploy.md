# Deploying ORBITAL Web Alpha

Hosting: Cloudflare Workers Static Assets, assets only, Free plan (ADR-0006 rev 2).
Production (temporary domain until the custom domain is chosen): **https://orbital-web.harshuvaibhav.workers.dev**
PR previews: `https://pr-<n>-orbital-web.harshuvaibhav.workers.dev` (sent with `x-robots-tag: noindex`, so Lighthouse SEO reads 63 there; production reads 100).

## One-time setup (done 2026-11-25)

These steps need your own Cloudflare login, so Claude cannot do them.

1. **Account.** Sign up or log in at dash.cloudflare.com. The Free plan is enough.
2. **workers.dev subdomain.** In the dashboard, open **Workers & Pages**. On first visit Cloudflare asks you to pick a `workers.dev` subdomain (for example `alphalord2008`). This becomes part of every URL, so pick something you're happy to show.
3. **API token.** Go to **My Profile → API Tokens → Create Token** and use the **Edit Cloudflare Workers** template. Under *Account Resources*, choose only your account. Under *Zone Resources*, choose **All zones from an account**, which is enough for workers.dev. Create the token and copy it. Cloudflare shows it only once.
4. **Account ID.** Find it in the dashboard (**Workers & Pages → Overview**, right-hand column, or the account home page).
5. **GitHub secrets.** In `AlphaLord2008/orbital`, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `CLOUDFLARE_API_TOKEN`: the token from step 3
   - `CLOUDFLARE_ACCOUNT_ID`: the ID from step 4
6. **Recommended: protect `main`.** Go to **Settings → Branches → Add branch ruleset** for `main`. Require a pull request, and require these status checks to pass: `Python 3.11 (v0.1 suite)`, `Python 3.12 (v0.1 suite)`, `Pre-registration integrity (requirements-0.1.1 frozen)`, `Web (format, lint, typecheck, unit, boundary, build, size)`, the three `E2E smoke (…)` checks and `Lighthouse (local build, production headers)`.

Never commit the token. It belongs only in GitHub secrets.

## What happens after setup

| Event | Result |
|---|---|
| Pull request from this repository | A new Worker *version* is uploaded but not made live. The PR gets a comment with `https://pr-<n>-orbital-web.<subdomain>.workers.dev`. The job checks the served CSP and caching headers with `curl` and runs Lighthouse against that URL. |
| Push to `main` (a merged PR) | **Nothing is deployed.** Production changes only by a manual run (next row). |
| **Actions → Deploy → Run workflow**, action `deploy`, with `commit_sha` (owner only) | `wrangler deploy` makes exactly that commit live at `https://orbital-web.<subdomain>.workers.dev`. The run must start from `main`, and `commit_sha` is the full 40-character hash of a commit that is on `main`'s first-parent history (a merge commit on `main`, not a commit underneath one). **"Validated" is your own check:** the workflow does not look up CI results, so confirm that CI passed on exactly that commit before you run it. The workflow checks out that commit, confirms the above, builds it alone, deploys, checks headers, compares the two pages and every script byte for byte with the build (not CSS, fonts, textures or source maps), then runs the E2E smoke tests and Lighthouse. |
| **Actions → Deploy → Run workflow** with a version ID | Production rolls back to that version (`wrangler rollback`). |

Without the secrets, the Deploy workflow runs but every job is skipped with a notice. CI is unaffected.

## Release-candidate preview (manual, owner only)

Gives one build an HTTPS address for device testing **without changing production**: `versions upload` stores a Worker version and does not deploy it. The Deploy workflow stays disabled. Use no other wrangler command than the two below: the others can change what production serves.

**The address is unlisted, not private:** anyone who has it can open it. Restricting it needs Cloudflare Access, an account setting that would also block the automated device runs unless they were given credentials. This repository and the naming pattern are public.

`SHA` is the full hash of the release-candidate commit on `main`, with CI green on exactly that commit. Run from your clone, in zsh, one line at a time, and stop if a line fails:

```sh
setopt interactive_comments
SHA=                                                # paste the full commit hash after "="
PROD=https://orbital-web.harshuvaibhav.workers.dev
curl -s $PROD/ | grep -Eo '/assets/index-[A-Za-z0-9_-]+\.js' | head -1   # production, before

git fetch origin
git merge-base --is-ancestor "${SHA:?set SHA first}" origin/main && echo "on main"   # must print
git worktree add --detach ../orbital-rc "${SHA:?set SHA first}"
cd ../orbital-rc/web
fnm exec --using=../.nvmrc -- pnpm install --frozen-lockfile
env -u GITHUB_SHA fnm exec --using=../.nvmrc -- pnpm build               # stamps $SHA into the page
cd apps/web
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 login     # opens your browser
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 versions upload \
  --preview-alias wa6-rc --message "WA-6 RC @ ${SHA:0:7}" 2>&1 | ../../scripts/redact-log.sh

curl -s $PROD/ | grep -Eo '/assets/index-[A-Za-z0-9_-]+\.js' | head -1   # must equal "before"
RC=https://wa6-rc-orbital-web.harshuvaibhav.workers.dev                  # use the URL wrangler prints
curl -sI $RC/ | grep -i -E 'content-security-policy|x-robots-tag'
```

Record `$SHA`, the version ID and the URL, then open the URL and check the build hash (Analyze view). A new candidate is a new upload: note its hash and re-test whatever the change affects. Cloudflare's current documentation steers aliased version URLs towards its newer "Previews" feature; this keeps the pinned wrangler command that `deploy.yml` uses. The procedure has not yet been run by hand from a local machine.

## Rolling back

Use **Actions → Deploy → Run workflow**, choose action `rollback` and paste a version ID (from **Workers & Pages → orbital-web → Deployments**, or `npx wrangler versions list` on your own machine, never in CI); the run prints which bundle production serves afterwards. To put a build into production (also how the Worker was first created), run it from `main` with action `deploy` and the full hash of the validated release-candidate commit in `commit_sha`; a branch name, a short hash or a commit that is not on `main` is refused. The workflow stays disabled until you enable it for that run; disable it again afterwards, because while it is enabled every pull request also uploads a preview version. Rehearsed 2026-11-25 (ADR-0006 §3).

## Public-log privacy

Actions logs on this public repository are public. Two rules, both enforced by the CI job "Deploy log privacy guard" (`web/scripts/check-workflow-privacy.sh`):

- No account-listing wrangler commands in workflows (`whoami`, `deployments list|status`, `versions list|view`, `secret list`). They print the account e-mail.
- Every wrangler call is piped through `web/scripts/redact-log.sh`, which replaces e-mail addresses. Workflow inputs reach scripts through `env`, never `${{ }}` inside `run`.

Secrets are masked by GitHub; the account ID is a secret, so it is masked too.

**Incident 2026-11-25.** The first rollback rehearsal ran `wrangler deployments list`, which printed the Cloudflare account e-mail into the public log of run 45712365837. No credentials were exposed. The run's logs were deleted through the API the same day (verified: 404), the command was removed (ee1c121), and the two rules above were added in WA-2.

## Original rehearsal procedure

1. After two production deploys exist, list the versions with `npx wrangler versions list --name orbital-web`. You can also get it from **Workers & Pages → orbital-web → Deployments**.
2. Run **Actions → Deploy → Run workflow** with the older version ID.
3. Check that the production URL serves the older build. The commit shown under the ORBITAL title changes back.
4. Roll forward the same way to the newer version ID, then record both run links in `docs/validation/wa1-verification.md`.
