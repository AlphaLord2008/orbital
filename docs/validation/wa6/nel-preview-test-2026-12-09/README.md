# NEL header detach test on one preview host: result (2026-12-09)

Owner-authorized one-off (Interpretation B of WA-N5 and WA-E7; no production deployment; no Worker script). Kit: `web/spikes/nel-preview-test/` (PR #39). Background: `../nel-assessment-2026-12-09/`, `../nel-hosts-2026-12-09/`. The owner ran the two wrangler commands and `capture.py`; this note records the owner's report and the raw capture they supplied.

**Result: `! nel` and `! report-to` in a Workers Static Assets `_headers` file did not remove Network Error Logging from the tested preview host. Option O2 does not work on that host. This is not generalized to any other host.**

## What ran

- One version of the existing `orbital-web` Worker uploaded with `--preview-alias nel-detach-test` (version prefix `e52546ea`). One host tested: the `workers.dev` preview URL printed for that version (whether the version-ID URL or the `nel-detach-test` alias URL was used is not recorded).
- Two consecutive captures produced identical results (owner's report). Only the later raw capture was kept: `nel-capture-2026-12-09.txt` (host, NEL report token and `cf-ray` redacted by `capture.py`; checked for other sensitive content before it was committed: none found).

| Path | Status | `x-nel-test-broad` (control) | `nel` | `report-to` | `set-cookie` |
|---|---|---|---|---|---|
| `/` | 200 | present | present | present | absent |
| `/control/a.txt` | 200 | present | present | present | absent |
| `/detach-lower/a.txt` (`! x-nel-test-broad`, `! nel`, `! report-to`) | 200 | **absent** | **present** | **present** | absent |
| `/detach-upper/a.txt` (`! X-Nel-Test-Broad`, `! NEL`, `! Report-To`) | 200 | **absent** | **present** | **present** | absent |
| `/nope-404` | 404 | present | present | present | absent |

The `report-to` endpoint is a Cloudflare NEL collector (`a.nel.cloudflare.com`).

## What it shows, and does not

- **The positive control succeeded:** detach removed a header that a `_headers` rule had set, in both letter cases, so the syntax and rule order were effective. The test could have shown removal.
- **Neither case removed `nel` or `report-to`.** This is consistent with those headers being added outside `_headers` processing, as the documentation's wording ("removes only what earlier rules have already added") suggested but did not state; the capture shows only that detach did not remove them.
- **New observation:** this preview host **does send** NEL (`{"report_to":"cf-nel","success_fraction":0.0,"max_age":604800}`) and the `report-to` group; previously only the production `workers.dev` host had been captured (`../coop-assessment-2026-12-08/hosting-headers-2026-12-08.txt`). `success_fraction` 0.0 means no reports for successful requests; `failure_fraction` is not sent, and its default would be 1 (reports for failed requests) per the NEL specification and MDN as read through a search result (`../nel-assessment-2026-12-09/` §1), not re-verified here. **Whether a report is ever sent was not tested.**
- The not-found response carries the same `nel`, `report-to` and control headers (this test configuration has no `not_found_handling`; production uses `"404-page"`, so this is not production's 404 path).
- **Not established:** behaviour on the production `workers.dev` host, on the custom domain, on this account's other preview hosts (the `wa6-rc` alias and `pr-<n>` Version URLs, which use the production configuration), on other accounts or configurations, or after any Cloudflare change. The result is one host, one day.

## Production unchanged (owner's verification)

Active deployment remained `c61812d4`; the production entry bundle remained `assets/index-CIIpQe6P.js`, checked before and after. The uploaded version is not live and has no ORBITAL code. The `nel-detach-test` alias stays reachable (unlisted); the version is not to be promoted.

## What this means for the open decisions

O2 (detach in `_headers`) is closed for the tested preview host and, without evidence for other hosts, is not a basis for the release requirement. Still open, as listed in `../nel-hosts-2026-12-09/` §3: O1 (turn the `workers.dev` flags off), O3 (ask Cloudflare), O4 (accept on previews with the owner's written approval) and O5 (browser choice, a mitigation only), alongside the documented zone setting for a custom domain on Cloudflare. The owner's decisions of 2026-12-09 on these are recorded in a separate change (the WA-6 execution checklist and the interim-deviation record), not here.
