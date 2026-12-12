# ORBITAL ADR-0006: Hosting and deployment

| | |
| --- | --- |
| **Status** | **Accepted** (2026-11-25, WA-1), decision D7. Every check in §3 passed on real deployments; the custom domain is deferred to before WA-8. **Update 2026-12-10 (rev 6): the custom domain is not pursued for Web Alpha; production stays on `workers.dev`.** |
| **Date** | 2026-11-23 |
| **Decider** | Harshith Vaibhav |
| **Advisors** | Claude; ChatGPT (review) |
| **Scope** | Web Alpha static site. |

**Decision:** deploy Web Alpha as static files on **Cloudflare Workers Static Assets** (assets only, no Worker script), Free plan, built and tested by GitHub Actions, with a Version URL per pull request and production deploys from `main`. ~~Until the custom domain is chosen (before WA-8), production runs on~~ (2026-12-10, rev 6: not pursued for Web Alpha; production stays on) the temporary domain `orbital-web.<account-subdomain>.workers.dev`.

## 1. Options (checked 2026-11-23)

| Option | Cost | Relevant terms | Fit |
| --- | --- | --- | --- |
| **Cloudflare Pages Free** | $0 | Unlimited sites, requests and bandwidth; 500 builds/month; 25 MiB per file; 20,000 files | Preferred |
| Cloudflare Workers Static Assets | $0 tier | Cloudflare's limits page points large static sites here | Alternative from the same provider; chosen in WA-1 |
| Vercel Hobby | $0 | Restricted to non-commercial, personal use | Rejected: the long-term goal is commercial |
| GitHub Pages | $0 | Terms not verified for this decision | Fallback |

### 1a. Pages vs Workers Static Assets (WA-1, checked 2026-11-25)

Workers Static Assets is chosen. Reasons, from Cloudflare's current documentation:

- Cloudflare now points new projects to Workers Static Assets; Pages remains supported but new capabilities land on Workers.
- On Workers, "requests to static assets are free and unlimited" (Workers pricing and Static Assets billing pages). An assets-only project never invokes a Worker script, so the Free plan's 100,000 requests/day limit for Worker invocations does not apply to page loads.
- Same limits that mattered for Pages: 25 MiB per file, 20,000 files per version on Free.
- `_headers` is supported for assets-only projects (up to 100 rules, 2,000 characters per line), so the CSP and caching rules below need no Worker code.
- Every uploaded version can get a Version URL (`wrangler versions upload --preview-alias pr-<n>` gives `pr-<n>-orbital-web.<subdomain>.workers.dev`), and `wrangler rollback` restores any of the 100 most recent versions (versions older than 30 days may be deleted).

Trade-offs accepted: Version URLs are public (fine for a public repository and a non-secret app); preview logs are not available for Version URLs; build-minute limits do not apply because GitHub Actions builds and `wrangler` uploads.

## 2. Pipeline

1. PR → GitHub Actions: Python tests (3.11, 3.12), fixture freshness, typecheck, lint, unit, analytic validation, conformance, build, size-limit, Playwright in three engines.
2. Same repository PR → `.github/workflows/deploy.yml` uploads a Worker version with a scoped API token stored as a GitHub secret, checks the served headers with `curl`, runs Lighthouse CI against the Version URL and comments the URL on the PR. Without the secrets the job is skipped with a notice.
3. Merge to `main` → `wrangler deploy` to production (temporary workers.dev domain until the custom domain). Releases are tagged `web-v*`.
4. Caching: hashed assets `public, max-age=31536000, immutable`; `index.html` `no-cache`.
5. Rollback: `Deploy` workflow run by hand with a version ID (`wrangler rollback <id>`), rehearsed once before WA-1 closes.

## 3. Verification required before acceptance (WA-1)

| Check | Status (2026-11-25) | Evidence |
|---|---|---|
| Terms allow a free-plan site that may later become commercial | **Done (documentation).** The Self-Serve Subscription Agreement (updated 2025-09-12) has no personal or non-commercial restriction; it lets Cloudflare end Free Services at its discretion and forbids undue burden on the network. Risk accepted: no SLA on Free. | cloudflare.com/terms |
| Pages vs Workers Static Assets chosen, reason recorded | **Done.** Workers Static Assets (§1a) | this ADR |
| Largest asset under the per-file cap; file and build limits | **Done (limits).** 25 MiB per file, 20,000 files on Free; no build minutes used. The 8K texture's size is measured in WA-3 and must stay under 25 MiB. | Workers limits page |
| Header rules support the CSP and caching below | **Passed on Cloudflare.** All six security headers and both caching rules served as written; e2e (zero CSP violations, CSP enforced, axe) passes against the live URLs | Deploy runs 45711741434 (preview), 45712039445 (production) |
| Temporary domain and HTTPS; preview deploys from Actions | **Passed.** Production `https://orbital-web.harshuvaibhav.workers.dev`; PR preview `https://pr-2-orbital-web.harshuvaibhav.workers.dev`. The `workers.dev` subdomain already existed; no manual registration needed. Token scope used: Workers Scripts Edit + Account Settings Read, one account | Deploy runs 45711317381, 45711741434 |
| Rollback rehearsed | **Passed** both ways: production `7d353ef9` → `c03f930f` (served bundle changed `index-TJX_3Go5.js` → `index-BwQ6K86h.js`) → `7d353ef9` (back to `index-TJX_3Go5.js`) | Deploy runs 45712365837 (logs deleted, see below), 45712559926 |
| Custom domain | **Deferred** to before WA-8 (temporary domain approved 2026-11-25) | roadmap |

If any item fails, take the next option in §1 and record why.

## 4. Security headers

```
Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

WA-1 must show the stack runs under this policy with no violations. No `'unsafe-inline'` for scripts.

The list above is the set to be served after amendment 4a below, which removed `Cross-Origin-Opener-Policy: same-origin`. The implementation pull request of 4a (PR #41) removes it from `public/_headers` and so from the test server; the live site keeps sending it until the next production deployment, which the owner authorizes (Deploy is disabled). §3 records what was served and checked on 2026-11-25 and is not changed.

## 4a. Amendment: no `Cross-Origin-Opener-Policy` (Accepted 2026-12-08, rev 4)

**Status.** Approved by Harshith on 2026-12-08, with the conditions below. The header removal, the test assertion and the Deploy check are a separate implementation pull request, prepared after this amendment is merged; the Deploy workflow stays disabled and production deployment needs the owner's authorization.

**Decision.** `Cross-Origin-Opener-Policy` is removed from the header list in this section, in production and in the end-to-end test server together (the test server applies `public/_headers`, so one change covers both). The end-to-end test is to assert the header is absent, and the Deploy workflow's header check is to fail if it is present; the owner's written approval of changing the assertion at `e2e/smoke.spec.ts:50` and of correcting the Deploy COOP check (conditions 3 and 4 of 2026-12-08, "explicitly approved") is recorded here. Every other header above, the browsers tested, all other test assertions, timeouts and acceptance criteria are unchanged.

**Why.**

- Web Alpha uses nothing that depends on it. By repository search on 2026-12-08: no COEP, `crossOriginIsolated`, `SharedArrayBuffer`, `Atomics`, popup, cross-origin window relationship, cookie, browser storage or framing; one same-origin dedicated worker; no planned Web Alpha capability needs isolation (`docs/validation/wa6/coop-assessment-2026-12-08/`, §2).
- In Playwright's Linux WebKit on the CI runner the header makes a navigation sometimes never commit. A reproduction with no ORBITAL application code, run four times over fifteen variants (the `same-origin-allow-popups` and `unsafe-none` variants in runs 2 to 4 only; `unsafe-none` only with one shared context), gave 881 stalls in 142,423 navigations with `same-origin`, 188 in 18,226 with `same-origin-allow-popups`, 0 in 135,368 with the header removed and 0 in 31,094 with `unsafe-none`. Waiting for `commit` or `domcontentloaded` stalls as often as `load`; none of the 56 stalled navigations of the 60 s variant (runs 3 and 4) completed; one request per connection showed no sign of an effect (a modest one is not excluded). The stall matches, as far as the logs can show, the signature of the recurring WebKit end-to-end timeouts (five occurrences; only the fifth has a server log, and there the server answered `200` in 1 ms); that those timeouts have this cause is not proven, so removing the header may not end them, and the validation plan monitors it. Evidence: `docs/validation/wa6/webkit-goto-2026-12-08/`.
- No fix exists in a stable release. Playwright 1.65.1 (in use) and the latest stable release, 1.65.2, both ship WebKit revision 2388; the newest eligible pre-release (WebKit 2403) still stalled at the same rate (one run of two variants); WebKit bug 327297 (the closest match) and the related bugs 325840, 331241 and 331250 were open on 2026-12-08 (`docs/validation/wa6/coop-assessment-2026-12-08/` §6, which also states that whether any of them is the cause here is not established). Playwright 1.65.1 is retained and the pre-release is not adopted.

**Hosting environment (checked 2026-12-08, live production on `workers.dev`; capture in `docs/validation/wa6/coop-assessment-2026-12-08/hosting-headers-2026-12-08.txt`).** The six headers in the list above (which then still included COOP, because `public/_headers` still sets it) were served exactly as in `public/_headers` on `/`, on a missing path and on an asset. No `Set-Cookie` was sent on any of the three. Cloudflare adds `report-to` and `nel` (Network Error Logging; the header sets `success_fraction` 0.0 and no `failure_fraction`, and points the browser's reports of failed loads at a Cloudflare reporting endpoint), `alt-svc`, `cf-cache-status`, `cf-ray` and `server`. No COEP, CORP or `X-Frame-Options` was added, and no second COOP header was seen; whether Cloudflare adds one once `public/_headers` omits it is checked after the change (production-test parity, assessment §8). None of these headers interacts with COOP. **Resolved 2026-12-10 (rev 6): Amendment A2 names these NEL reports as the one exception to WA-N5 and WA-E7, with disclosure.** (Original text:) **Open question for the owner, not decided here:** whether the browser-originated NEL reports to Cloudflare fall under WA-N5 ("no cookies, accounts, telemetry, or third-party requests at runtime") and WA-E7; the CSP does not cover them. One GET per path, one day, one location, the temporary domain only; preview Version URLs and a real browser were not checked (Cloudflare can vary its response for browsers). Repeat the check when the custom domain is chosen (before WA-8).

**Accepted residual risks.**

1. A page that opens ORBITAL keeps a window reference: it can observe cross-site signals through it (XS-Leaks; ORBITAL has no per-user state to learn) and could later navigate that tab to another page (low impact).
2. Process separation from a cross-origin opener is lost; ORBITAL's process holds nothing secret.
3. ORBITAL cannot become cross-origin isolated while COOP is not sent; nothing uses or plans to use that.
4. The effect on stock Safari, on macOS and iPhone, was not established.
5. The link between the reproduced stall and the suite's recurring timeouts is a match of signature, not a proof: removing the header may not end them.

**Conditions of the approval.**

1. Implementation pull request: remove the header from `public/_headers`; change `e2e/smoke.spec.ts` to assert it is absent; correct the Deploy workflow's COOP check so that it fails when the header is present; preserve all other headers, the browsers covered, all other assertions, timeouts and acceptance criteria.
2. A separate, narrowly scoped pull request fixes the existing Deploy `unsafe-inline` check, which cannot fail under `bash -e`, with regression verification.
3. The validation plan in `docs/validation/wa6/coop-assessment-2026-12-08/` §8 is completed, including production-test parity and independent review.
4. Stock Safari on macOS **and** on iPhone is validated before public release (`docs/validation/wa6/device-validation.md` §5); no exception is approved for it.
5. Production deployment stays disabled until the owner authorizes it.

**Reinstating the header.** Add it back (with COEP if isolation is needed) through a new revision of this ADR when Web Alpha gains per-user state (accounts, saved scenarios, browser storage), opens windows or links to other origins, needs cross-origin isolation, or when a stable Playwright/WebKit release is shown not to stall (then on its merits). Re-evaluate the decision, instead, if the same-signature WebKit timeout recurs after the header is removed (the issue reopens, `docs/validation/wa6/webkit-goto-2026-12-08/`), if third-party scripts or cross-origin content are allowed (the process-separation argument rests on WA-E7), or if the CSP `frame-ancestors` restriction is relaxed.

## 5. Cost

About $10–15/year for the domain. Everything else is $0 at Web Alpha scale.

## 6. Revision history

| Rev | Date | Change |
| --- | --- | --- |
| 1 | 2026-11-23 | Provisionally accepted. |
| 2 | 2026-11-25 | WA-1: Workers Static Assets chosen over Pages; documentation checks done; temporary workers.dev domain; deploy, header check, Lighthouse and rollback workflows. |
| 3 | 2026-11-25 | Accepted: first deploys, preview URL, live header, e2e and Lighthouse checks, and rollback rehearsal all passed. `wrangler deployments list` removed from the workflow because it prints the account e-mail into public Actions logs; the one affected run's logs were deleted. |
| 4 | 2026-12-08 | Amendment 4a accepted by the owner: `Cross-Origin-Opener-Policy` removed from §4 (WebKit navigation stall; no use in Web Alpha); decision, evidence, hosting check, residual risks and conditions recorded. The header stays in `public/_headers` and the test server until the implementation pull request merges, and on the live site until the next production deployment, which the owner authorizes. |
| 5 | 2026-12-09 | Amendment 4a implemented (PR #41): the header is removed from `public/_headers` and the test server, `e2e/smoke.spec.ts` asserts it is absent, and the Deploy header check fails if it is served. Production still sends it until the next production deployment, which the owner authorizes. |
| 6 | 2026-12-10 | Amendment A2 (`requirements-web-alpha.md` §6.5) approved by the owner: no custom domain for Web Alpha; production and Version URLs stay on `workers.dev`. Cloudflare's NEL headers are an accepted, disclosed residual exposure (no documented way to turn them off on `workers.dev`; one `_headers` detach attempt on one preview host failed; asking Cloudflare was not tried), conditional on the observed `nel` policy, checked at every capture. The §4a reinstatement trigger tied to WA-E7 is unaffected. The custom-domain wording above (Status, Decision, §2 step 3, §3, §5 Cost ("About $10–15/year for the domain": no domain is bought) and the 2026-12-08 hosting note's "repeat when the custom domain is chosen") is superseded by this row; original text kept. |
| 7 | 2026-12-11 | Production releases are separated from merges (owner decision, implemented in WA-8). **Supersedes** the Decision line's "production deploys from `main`" and §2 step 3 ("Merge to `main` → `wrangler deploy` to production"); original text kept. A merge or push to `main` no longer deploys. Production changes only by a manual run of the Deploy workflow, started from `main` with the full hash of a commit on `main`'s first-parent history; whether that commit is validated (CI green on exactly it) is the owner's check before the run, not the workflow's. The build is made from that commit alone, and the two pages and every script are compared byte for byte with what production serves. Previews and rollback are unchanged. The workflow stays disabled until the owner enables it for an authorized release. |
