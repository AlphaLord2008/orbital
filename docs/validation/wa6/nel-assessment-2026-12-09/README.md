# Cloudflare Network Error Logging (NEL) against WA-N5 and WA-E7 (2026-12-09)

**Status: assessment and a proposed resolution for the owner's approval. Nothing is implemented; no requirement, ADR, header, test or workflow is changed or reinterpreted by this document.** It answers the open question recorded in ADR-0006 §4a ("Hosting environment"), which is raised by the amendment PR and not decided there.

## 1. What was observed

Live production on the temporary `workers.dev` domain, one GET per path on 2026-12-08, capture in `docs/validation/wa6/coop-assessment-2026-12-08/hosting-headers-2026-12-08.txt` (PR #34): every response carries

- `report-to` with group `cf-nel`, one endpoint on a Cloudflare reporting host, `max_age` 604800 (7 days);
- `nel` with `report_to: cf-nel`, `success_fraction: 0.0`, `max_age: 604800`, and **no `failure_fraction`**.

`public/_headers` sets neither; Cloudflare adds both. The NEL specification and [MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Network_Error_Logging) give `failure_fraction` a default of 1, so a supporting browser reports **every** failed request to the origin and none of the successful ones (the default is from those two sources, not from Cloudflare's page). No `Set-Cookie` was sent.

What NEL does: after a browser has received that header from the origin, it remembers the policy for `max_age` and, when a later request to the origin fails (DNS, connection, TLS, an HTTP error status, and so on), the browser itself sends a report to the endpoint. ORBITAL's code takes no part, and the page's CSP does not govern it (NEL reports are sent by the browser's reporting machinery, not by a page fetch; stated from the specification's design, not tested here).

Browser support (caniuse and MDN, read through a search, not opened in full): Chrome 71+ and Edge 79+; **not** Firefox and **not** Safari on iOS (desktop Safari was not in the results). So it concerns Chromium users only.

## 2. What the requirements say (exact wording, `docs/requirements-web-alpha.md`)

- **WA-N5:** "Privacy: no cookies, accounts, telemetry, or third-party requests at runtime."
- **WA-E7:** "No `dangerouslySetInnerHTML` (ESLint rule). No runtime third-party requests."
- ADR-0003 §Consequences: "no server means no persistence or analytics in Web Alpha."
- ORBITAL's own runtime requests, by repository search: one `fetch` (the Earth texture, same origin), the worker, and CSP `connect-src 'self'`, `img-src 'self' data: blob:`. No `sendBeacon`, `ReportingObserver`, `XMLHttpRequest`, `WebSocket` or `EventSource`.

## 3. Assessment against the wording (not a reinterpretation)

The words do not settle it, and I do not settle it by choosing a meaning. Two readings, and what each gives:

| Reading | NEL |
|---|---|
| **A. The requirement constrains what ORBITAL's code does** (the app makes no telemetry or third-party requests). WA-E7 sits among code-level rules (an ESLint rule); WA-N5's list is headed "Privacy" but the items are things an app does. | Not a violation: ORBITAL's code makes no such request; the browser makes it at the host's instruction. |
| **B. The requirement constrains what the user's browser sends to anyone other than the site's own origin as a result of using ORBITAL.** This is how a user would read "no telemetry, no third-party requests". | **In conflict with the literal words**: "telemetry" (error and network-condition data about the user's connection, which Cloudflare's own page says "could be considered sensitive") and a request to another origin (the Cloudflare reporting host), made when the user's visit fails. It is not a cookie or an account. |

Points that bear on how serious it is, none of which changes the reading:

- **Who receives it.** Cloudflare is ORBITAL's hosting provider and already serves, and can log, every request. Cloudflare's NEL page says reports "are sent to Cloudflare's infrastructure and are not shared with third parties" and "do not contain personally identifiable information"; they carry the URL, status code, elapsed time, protocol, server IP, referrer and phase, and the client IP is used only to derive ASN, country and metro area and is "only stored in volatile memory for the lifetime of the request" (Cloudflare's statements, read 2026-12-09; not verified by anything here). Under reading B the cross-origin request is still a request to a party other than the origin; whether the hosting provider counts as "third party" is itself a reading.
- **When it fires.** Only after an earlier successful visit cached the policy (7 days), and only on a failure. Never on a successful load (`success_fraction` 0.0). It does not fire for a first-time visitor, nor in Firefox or Safari.
- **What it is not.** Not a cookie, not an identifier set by ORBITAL, not something ORBITAL's code can see, read or control.

## 4. Can it be turned off through the hosting configuration?

From Cloudflare's documentation, read 2026-12-09 (`developers.cloudflare.com/network-error-logging/`, `/workers/static-assets/headers/`, `/workers/configuration/routing/workers-dev/`):

| Route | Finding |
|---|---|
| Zone setting for NEL (dashboard toggle or the `nel` zone-settings API; "can be re-enabled by any zone administrator at any time") | **Documented**, for a zone the account administers, i.e. a **custom domain on Cloudflare**. |
| Support request for a permanent opt-out (the NEL feature flag; "cannot be reversed by zone administrators") | **Documented as available**; which zones it covers is not stated. |
| `workers.dev` hostname | **Not established.** The documentation calls it "the Cloudflare-managed `workers.dev` zone" and does not say whether the NEL setting can be changed for it. The account owner does not administer that zone, so a zone-setting route is probably unavailable there; I have not tested or confirmed this. |
| `_headers` detach (`! nel`, `! report-to`) | **Not documented for NEL.** The page says `!` "removes only what earlier rules have already added" and lists the default headers (Content-Type, Cache-Control, ETag, CF-Cache-Status); `nel`/`report-to` are not among them. Whether it removes edge-added headers is unknown; it can only be tested on a deployed preview, which needs the owner's authorization. |
| A Worker script removing the headers | Not documented. It would also add a Worker to an assets-only deployment (ADR-0006 decision), which is an architectural change, not a narrow fix. **Not proposed.** |

So: **disabling NEL is documented for a custom domain on Cloudflare, and is unsupported or unestablished on the temporary `workers.dev` domain.** The custom domain is already planned "before WA-8" (roadmap; ADR-0006).

## 5. Proposed narrowly scoped resolution (for the owner's approval)

Three decisions, in order of how little they change:

1. **Which reading of WA-N5/WA-E7 applies to browser-originated reports sent at the host's instruction (A or B)?** This is the owner's call. If A, the owner may record it as a clarification of the requirement (a dated amendment made by the owner; I will not edit the requirement). If B, NEL is a deviation that needs resolving before public release.
2. **If B: make disabling NEL a release gate tied to the custom domain, with no code change now.**
   - Before the public release, on the custom domain, disable NEL with the documented zone setting, then verify the served headers contain neither `nel` nor `report-to` (a dated capture like the one for COOP).
   - At that point add a Deploy header check that fails when either is present, in the `if grep … exit 1` form with a fixture in the regression test added by PR #36. It cannot be added now: on `workers.dev` it would fail every deploy.
   - Until then, the temporary domain (used for previews and the usability test, not the public release) keeps the header; the deviation is recorded here and in the device and release checklists.
3. **Optional, only if the owner authorizes a preview deployment:** one test on a preview Version URL of `! nel` and `! report-to` in `_headers`. If the headers disappear, that is a two-line fix that works on `workers.dev` too and removes the interim deviation; if not, nothing changes. The documentation suggests it will not work, so I do not expect it to.

Not proposed: reinterpreting either requirement myself, adding a Worker, changing the CSP (it does not govern these reports), or disabling anything in the Cloudflare account (not mine to touch).

## 6. Implications to record

- **Until a custom domain with NEL disabled exists**, a Chromium user who visited the temporary domain and later has a failed request to it may have a report sent to a Cloudflare reporting host.
- **After**, none, provided the zone setting is verified in the served headers (not assumed).
- **Interaction with the COOP change:** none. NEL is independent of the header being removed; the post-change header capture (COOP assessment §8) will show whether `nel` and `report-to` are unchanged.

## 7. Not established

- Whether NEL can be disabled, or the `_headers` detach works, on `workers.dev`.
- Cloudflare's claims about report contents, retention and non-sharing (taken from its page).
- Any NEL report actually being sent by a browser to this site: not observed; only the headers were.
- Desktop Safari's support (not in the results; Firefox and Safari on iOS are listed as unsupported).
- Preview Version URLs: not checked.
