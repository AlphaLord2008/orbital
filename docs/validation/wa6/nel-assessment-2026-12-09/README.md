# Cloudflare Network Error Logging (NEL) against WA-N5 and WA-E7 (2026-12-09)

**Status: assessment and a proposed resolution for the owner's approval. Nothing is implemented; no requirement, ADR, header, test or workflow is changed or reinterpreted by this document.** It prepares the owner's decision on the open question recorded in ADR-0006 §4a ("Hosting environment"), which that PR leaves undecided. **Merge-order dependency:** this document cites the header capture from PR #34 and ADR-0006 §4a from PR #35; neither is on `main` yet.

## 1. What was observed

Live production on the temporary `workers.dev` domain, one GET per path on 2026-12-08, capture in `docs/validation/wa6/coop-assessment-2026-12-08/hosting-headers-2026-12-08.txt` (PR #34): every response carries

- `report-to` with group `cf-nel`, one endpoint on a Cloudflare reporting host, `max_age` 604800 (7 days);
- `nel` with `report_to: cf-nel`, `success_fraction: 0.0`, `max_age: 604800`, and **no `failure_fraction`**.

`public/_headers` sets neither; Cloudflare adds both. The NEL specification and [MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Network_Error_Logging) give `failure_fraction` a default of 1 (read through a search result, not the specification itself), so a supporting browser would report **every** failed request to the origin and none of the successful ones (that default is not from Cloudflare's page). No `Set-Cookie` was sent.

What NEL does: once a browser has received that header in **any** response from the origin (the capture shows it on the 404 too), it remembers the policy for `max_age`, and a later request to the origin that fails (DNS, connection, TLS, an HTTP error status, and so on) can be reported by the browser to the endpoint, including a failure later in the same visit. ORBITAL's code takes no part. Whether the page's CSP governs it was not tested here; reports are sent by the browser's reporting machinery rather than a page fetch, which suggests it does not, and ADR-0006 §4a (PR #35) states that without a hedge.

Browser support (caniuse and MDN, read through a search, not opened in full): Chrome 71+ and Edge 79+; listed as not supported in Firefox and in Safari on iOS; **desktop Safari was not in the results**. So, on that evidence, it concerns Chromium-based browsers; the rest is not established.

## 2. What the requirements say (exact wording, `docs/requirements-web-alpha.md`)

- **WA-N5:** "Privacy: no cookies, accounts, telemetry, or third-party requests at runtime."
- **WA-E7:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests."
- ADR-0003 §Consequences: "no server means no persistence or analytics in Web Alpha."
- ORBITAL's own runtime requests, by repository search: one `fetch` (the Earth texture, same origin), the worker, and CSP `connect-src 'self'`, `img-src 'self' data: blob:`. No `sendBeacon`, `ReportingObserver`, `XMLHttpRequest`, `WebSocket` or `EventSource`.

## 3. Assessment against the wording (not a reinterpretation)

The words do not settle it, and I do not settle it by choosing a meaning. Two readings, and what each gives:

| Reading | NEL |
|---|---|
| **A. The requirement constrains what ORBITAL's code does** (the app makes no telemetry or third-party requests). WA-E7 is in §8 "Errors, validation and security", next to an ESLint rule; WA-N5 is in §5 "Nonfunctional requirements", headed "Privacy". | Reading A: no conflict, because ORBITAL's code makes no such request; the browser makes it at the host's instruction. |
| **B. The requirement constrains what the user's browser sends to anyone other than the site's own origin as a result of using ORBITAL.** | Reading B: conflict with "telemetry" (error and network-condition data about the user's connection, which Cloudflare's own page says "could be considered sensitive") and with "third-party requests" (a request to another origin, the Cloudflare reporting host, made when a request to the site fails). It is not a cookie or an account. |

Points that bear on how serious it is, none of which changes the reading:

- **Who receives it.** Cloudflare is ORBITAL's hosting provider and already serves, and can log, every request. Cloudflare's NEL page says reports "are sent to Cloudflare's infrastructure and are not shared with third parties" and "do not contain personally identifiable information"; they carry the URL, status code, elapsed time, protocol, server IP, referrer and phase, and the client IP is used only to derive ASN, country and metro area and is "only stored in volatile memory for the lifetime of the request" (Cloudflare's statements, read 2026-12-09; not verified by anything here). Under reading B the cross-origin request is still a request to a party other than the origin; whether the hosting provider counts as "third party" is itself a reading.
- **When it fires.** Only on a failed request to the site, after the browser has received the policy in any earlier response (it lasts 7 days; the same visit counts, for example a missing asset after a deploy or a dropped connection). Never on a successful load (`success_fraction` 0.0). On the evidence in §1, only in Chromium-based browsers.
- **What it is not.** Not a cookie, not an identifier set by ORBITAL, not something ORBITAL's code can see, read or control. The report endpoint URL in the header carries a query token whose content and scope are unknown (redacted in the capture).

## 4. Can it be turned off through the hosting configuration?

From Cloudflare's documentation, read 2026-12-09 (`developers.cloudflare.com/network-error-logging/`, `/workers/static-assets/headers/`, `/workers/configuration/routing/workers-dev/`):

| Route | Finding |
|---|---|
| Zone setting for NEL (dashboard toggle or the `nel` zone-settings API; "can be re-enabled by any zone administrator at any time") | **Documented**, for a zone the account administers, i.e. a **custom domain on Cloudflare**. |
| Support request for a permanent opt-out (the NEL feature flag; "cannot be reversed by zone administrators") | **Documented as available**; which zones it covers, including `workers.dev`, is not stated. Asking Cloudflare whether it applies to the `workers.dev` hosts is an option to try; the outcome is not established. |
| `workers.dev` hostname | **Not documented.** The documentation calls it "the Cloudflare-managed `workers.dev` zone" and does not say whether the NEL setting can be changed for it. The documentation says nothing of whether the account owner can change zone settings there; I have not tested or confirmed either way. |
| `_headers` detach (`! nel`, `! report-to`) | **Not documented for NEL.** The page says `!` "removes only what earlier rules have already added" and lists the default headers (Content-Type, Cache-Control, ETag, CF-Cache-Status); `nel`/`report-to` are not among them. Whether it removes edge-added headers is unknown; it can only be tested on a deployed preview, which needs the owner's authorization. |
| A Worker script removing the headers | Not documented. It would also add a Worker to an assets-only deployment (ADR-0006 decision), which is an architectural change, not a narrow fix. **Not proposed.** |

So: **disabling NEL is documented for a custom domain on Cloudflare; for the `workers.dev` hosts it is not documented, and nothing here shows it is unsupported.** The custom domain is already planned "before WA-8" (roadmap; ADR-0006). **A custom domain does not by itself end NEL on the other hosts:** `web/apps/web/wrangler.jsonc` sets `"workers_dev": true` and `"preview_urls": true`, so the `workers.dev` production host and every Version URL stay live and keep serving whatever Cloudflare adds there (ADR-0006 §2 and `deploy.yml`, whose header check takes the preview or production `workers.dev` URL).

## 5. Proposed narrowly scoped resolution (for the owner's approval)

Three decisions, in order of how little they change:

1. **Which reading of WA-N5/WA-E7 applies to browser-originated reports sent at the host's instruction (A or B)?** This is the owner's call. If A, the owner may record it as a clarification of the requirement (a dated amendment made by the owner; I will not edit the requirement). If B, NEL is a deviation that needs resolving before public release.
2. **If B: make disabling NEL a release gate tied to the custom domain; no code change now.** Proposed, not agreed:
   - Before the public release, on the custom domain, disable NEL with the documented zone setting, then capture the served headers and confirm neither `nel` nor `report-to` is present (a dated capture like the one for COOP).
   - The `workers.dev` hosts are a separate question, and the choice is the owner's: (i) set `workers_dev` and `preview_urls` to false in `wrangler.jsonc` once the custom domain serves production (a configuration change; it also removes the per-PR Version URLs the Deploy workflow uses), (ii) record the remaining exposure on those hosts as accepted, or (iii) first ask Cloudflare whether the zone setting or the support opt-out covers them.
   - A Deploy check for `nel` and `report-to` (in the `if grep … exit 1` form, with a fixture in the regression test added by PR #36) cannot be added as things stand: the check takes the `workers.dev` URL, so it would fail every deploy. It becomes possible only if the check is retargeted at the custom-domain host, which is a workflow change needing the owner's approval, or after (i) or (iii) succeeds.
   - Until then, the temporary domain keeps the header. The deviation under reading B would be recorded in the device and release checklists (not done: no checklist mentions NEL and this PR changes none). My inference, not stated in the roadmap, is that the temporary domain is used for previews and the usability test rather than the public release. **WA-7 sessions involve real participants:** under reading B, running them with NEL on needs the owner's explicit written approval of the interim deviation, recorded as ADR-0003 §4a was, not just a note here.
3. **Optional, only if the owner authorizes a preview deployment:** one test on a preview Version URL of `! nel` and `! report-to` in `_headers`. If the headers disappear, that is a two-line fix that works on `workers.dev` too and removes the interim deviation; if not, nothing changes. The documentation suggests it will not work, so I do not expect it to.

Not proposed: reinterpreting either requirement myself, adding a Worker, changing the CSP (on the evidence in §1 it likely does not govern these reports; not tested, see §7), or disabling anything in the Cloudflare account (not mine to touch).

## 6. Implications to record

- **Until a custom domain with NEL disabled exists**, a Chromium user who visited the temporary domain and later has a failed request to it may have a report sent to a Cloudflare reporting host.
- **After**, on the custom-domain host, none, provided the zone setting is verified in the served headers (not assumed). On the `workers.dev` production and preview hosts, NEL stays unless one of the choices in §5.2 is taken.
- **Interaction with the COOP change:** none. NEL is independent of the header being removed; the post-change header capture (COOP assessment §8) will show whether `nel` and `report-to` are unchanged.

## 7. Not established

- Whether NEL can be disabled, or the `_headers` detach works, on `workers.dev`, and whether Cloudflare's support opt-out would cover it.
- Whether a report is generated for the very response that delivers the policy, and whether CSP governs report delivery (neither tested).
- Cloudflare's claims about report contents, retention and non-sharing (taken from its page).
- Any NEL report actually being sent by a browser to this site: not observed; only the headers were.
- Desktop Safari's support (not in the results; Firefox and Safari on iOS are listed as unsupported).
- Preview Version URLs: not checked.

## Owner's decision (2026-12-09, appended)

The owner chose **Interpretation B** (reading B in §3): WA-N5 and WA-E7 apply to runtime requests from the user's browser, including hosting-provider telemetry. §5.1 above is left as written (evidence is append-only); this section supersedes it. Consequences, as stated by the owner:

- **Disabling NEL on the public production domain is a release requirement.**
- **The `workers.dev` and preview-URL implications are investigated separately** (the second step below).
- **No Worker script** is introduced, and no existing privacy requirement is weakened.
- **One isolated preview deployment is authorized** to test whether `! nel` and `! report-to` in `_headers` remove the headers. Production deployment is not enabled.
- The corrected assessment gets an independent re-check (done: the one open finding, the unhedged CSP clause, is fixed above).
- NEL work stays separate from the COOP implementation.

What follows from B for this document: the options in §5.2 are no longer conditional on the reading. The release gate (NEL off on the custom-domain host, verified in the served headers, with a dated capture) is required; the choice about the `workers.dev` hosts (turn them off, accept and record, ask Cloudflare, or the `_headers` detach if the preview test shows it works) is still open and is taken with the results of the preview test; and running WA-7 sessions or other tests with real people on a host that still serves NEL needs the owner's explicit written approval of the interim deviation (§5.2).
