# NEL on the `workers.dev` and preview hosts: implications under Interpretation B (2026-12-09)

**Status: investigation for the owner's decision. Nothing is changed by this document.** Context: the owner chose Interpretation B of WA-N5 and WA-E7 (runtime requests from the user's browser, including hosting-provider telemetry) and made **disabling NEL on the public production domain a release requirement**; this document covers the other hosts, as the owner asked, separately. Background: `docs/validation/wa6/nel-assessment-2026-12-09/` (PR #38). The `_headers` detach test that bears on the options below is PR #39; its result is not in yet.

## 1. Where these hosts are used (repository, `main`)

| Host | Used for | Where |
|---|---|---|
| `orbital-web.<subdomain>.workers.dev` (the temporary production address) | The temporary production address and the Deploy workflow's production target (the workflow is disabled) | `docs/deploy.md`, `.github/workflows/deploy.yml`, ADR-0006 |
| `pr-<n>-orbital-web.<subdomain>.workers.dev` (per-PR Version URL) | The Deploy workflow's PR job uploads a version, checks its headers and runs Lighthouse against it | `deploy.yml` (upload step greps the Version URL and stops with "No Version URL" if there is none) |
| `wa6-rc-orbital-web.<subdomain>.workers.dev` (release-candidate alias) | Device validation (iPhone, Android), Lighthouse and the preview end-to-end runs (`ORBITAL_BASE_URL`) | `docs/deploy.md` "Release-candidate preview"; `docs/validation/wa6/device-validation.md`; `playwright.config.ts`, `e2e/perf.spec.ts` |
| `pr-<n>-orbital-web...` aliases from **earlier** PRs (the Deploy workflow's PR job ran successfully through 2026-12-01, before it was disabled) | May still be reachable and may still serve NEL; **not checked** (no request was made to them) | `gh run list --workflow deploy.yml` |
| `nel-detach-test-orbital-web...` (PR #39's one-off alias, if the owner runs it) | One more unlisted preview host, with no ORBITAL code | `web/spikes/nel-preview-test/` |
| The same preview mechanism for the usability test | WA-7 sessions with real participants on "the private noindex preview in `docs/deploy.md`" | WA-7 protocol (PR #28, not merged) |

Both settings are on in `web/apps/web/wrangler.jsonc`: `"workers_dev": true` and `"preview_urls": true`. Previews are "unlisted, not private" (`docs/deploy.md`): anyone with the address can open it; they are sent with `x-robots-tag: noindex`, which is another header the host adds. This repository is public, so the production and preview addresses are public too (ADR-0006: "Version URLs are public").

What has and has not been observed: NEL headers (`nel`, `report-to`) were captured on the **production** host only (`docs/validation/wa6/coop-assessment-2026-12-08/hosting-headers-2026-12-08.txt`, PR #34). That the **preview** hosts send them too is **not yet observed**; the test in PR #39 will capture one preview host.

## 2. What follows from the owner's decision

1. **The public production domain** is read here as the custom domain (chosen before WA-8): an **inference** from ADR-0006 and the roadmap, not the owner's words, which were "public production domain". The owner's requirement covers it: NEL off there, verified in the served headers.
2. **The production `workers.dev` host does not go away by itself.** With `workers_dev: true` it stays reachable at its current address after the custom domain exists, serving whatever Cloudflare adds there. Anyone who has that address (it is in this repository) can still use it.
3. **Every preview host** (PR Version URLs, the RC alias, the WA-7 preview) is a place where real people's browsers may meet NEL unless the headers are removed or those people use a browser without NEL. Under Interpretation B, running sessions with real participants on a host that still serves NEL needs the owner's explicit written approval of the interim deviation (as ADR-0003 §4a was recorded), not a note.
4. **Who is affected, on the evidence found:** Chromium-based browsers (Chrome 71+ and Edge 79+), not Firefox and not Safari on iOS; desktop Safari was not in the results (`nel-assessment-2026-12-09/` §1). Chrome for Android is **not established** by that note (a recent-version claim came from a search result that is not recorded there). So Chrome or Edge participants and, probably, the Android Chrome device runs could send reports on a failed request to the host (no report has ever been observed, `nel-assessment-2026-12-09/` §7); the iPhone Safari runs would not, on that evidence.

## 3. Options and what each costs

| Option | Effect | Cost or open point |
|---|---|---|
| **O1. Turn both flags off** (`workers_dev` and `preview_urls` false) once the custom domain serves production | No `workers.dev` hosts, so no NEL there | Removes the per-PR Version URLs: the Deploy PR job, the RC preview procedure and the device, Lighthouse and WA-7 runs all depend on them. A replacement preview mechanism is a design change (ADR) and none is established. Whether `preview_urls` can stay on while `workers_dev` is off was not checked in the documentation read. |
| **O2. Detach in `_headers`** (`! nel`, `! report-to`) | Could remove NEL with two lines and no Worker; the #39 test covers **one preview host only**, so the production `workers.dev` host and the custom domain would each need their own captured check | **Depends on the PR #39 test.** Cloudflare's page does not document it for NEL; its detach "removes only what earlier rules have already added". Expected not to work; the positive control in the test shows whether detach works at all. |
| **O3. Ask Cloudflare** whether the NEL setting or the support opt-out covers `workers.dev` hosts | Could remove NEL there without losing previews | Outcome unknown; may need the account owner to ask; slow. |
| **O4. Accept on previews, with the owner's written approval per use with real people; turn off only the production `workers_dev` host after the custom domain** | Public production is clean; previews keep working | Interim deviation on previews; whether previews can stay on without `workers_dev` is the open point in O1. |
| **O5. Choose test browsers without NEL where possible** (Firefox; Safari on iPhone, per the search result) for WA-7 and device runs | Reduces who can send a report | Not a fix: Chrome and Edge users and Android Chrome runs remain; it narrows the deviation and must not be presented as compliance. It also cannot cover the runs that require Chrome or Edge: the WA-N4 browser matrix and NVDA with Chrome (`device-validation.md`). |

Nothing here weakens WA-N5 or WA-E7; O4 and O5 are interim states that need the owner's approval, and O1 to O3 are the ways to remove the cause.

## 4. Not established

- Whether the preview hosts send `nel` and `report-to` (to be captured by the PR #39 test).
- Whether earlier `pr-<n>` aliases still serve, and with NEL.
- Whether `_headers` detach works on any host for these headers (PR #39).
- Whether Cloudflare's NEL setting or support opt-out can apply to `workers.dev` hosts.
- Whether `preview_urls` can stay on with `workers_dev` off.
- Whether the Deploy workflow, the RC procedure or the usability test can run on another kind of host.

## 5. Decisions needed from the owner

1. After the PR #39 result: which of O1 to O4 to pursue for the preview hosts, or whether to ask Cloudflare (O3) in parallel.
2. Whether the production `workers.dev` host is to be switched off once the custom domain serves production.
3. For WA-7 and device runs before NEL is removed from the preview hosts: the written approval of the interim deviation, or a wait.

## Update (2026-12-09, later): the PR #39 result is in

Recorded in `../nel-preview-test-2026-12-09/`. On the one preview host tested, `! nel` and `! report-to` in `_headers` did **not** remove the headers although the positive control worked: O2 does not work there, and it is not generalized to other hosts. That host does send NEL (previously unobserved for previews). The "not established" items about `_headers` detach and about whether preview hosts send NEL are answered for that host only; the rest of §4 stands. The text above is the state before the result.

