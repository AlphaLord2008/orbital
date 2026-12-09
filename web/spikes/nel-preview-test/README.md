# NEL header test (investigation only)

Question (owner-authorized one-off, 2026-12-09): does `! nel` / `! report-to` in a Workers Static Assets `_headers` file remove the Network Error Logging headers Cloudflare adds? `docs/validation/wa6/nel-assessment-2026-12-09/` explains why it matters (the owner chose Interpretation B of WA-N5 and WA-E7).

- `site/`: a throwaway static site with no ORBITAL code: three folders, and a `_headers` file with a **positive control** (a broad rule sets `X-Nel-Test-Broad`; the narrower `/detach-*` rules detach it and the NEL headers, in lower and in upper case).
- `wrangler.jsonc`: names the existing Worker so that `versions upload` can add a version. A version is **not live**; production is unchanged.
- `capture.py`: one GET per path, a summary table, and a redacted raw capture.

Procedure (the owner logs in; only these two wrangler commands, as in `docs/deploy.md`):

```sh
cd web/spikes/nel-preview-test
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 login            # owner only: opens a browser
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 versions upload \
  --preview-alias nel-detach-test --message "NEL header test (no ORBITAL code)" 2>&1 | ../../scripts/redact-log.sh
python3 -I capture.py <the Version URL printed above> /tmp/nel-capture.txt
```

Before and after the upload, check that production is unchanged (curl only, as in `docs/deploy.md`: fetch the production page and compare the entry bundle name; an uploaded version is not live, so it must not change).

Reading the result. `capture.py` retries (a just-uploaded version can answer 404 for a few seconds) and then prints either a table with a per-folder verdict or **INCONCLUSIVE** (exit code 1). It is conclusive only when all four content paths return 200, `x-nel-test-broad` is present on `/control/a.txt`, and `nel` and `report-to` are present on `/` and `/control/a.txt`. Anything else, including NEL being absent everywhere on the preview host (not yet observed; see `nel-assessment-2026-12-09/` §7), is inconclusive: do not read the detach paths. When conclusive: `x-nel-test-broad` gone from `/detach-*` shows detach works on rule-added headers; if `nel` and `report-to` are also gone there, `_headers` detach removes NEL on that host; if they stay, it does not. If the control header is still present on a detach path, that path's NEL result is inconclusive. `/nope-404` shows what the host adds to a not-found response in **this** test configuration, which has no `not_found_handling`; production uses `"404-page"`, so it does not describe production's 404 path.

Redaction in `capture.py` covers the host, the NEL report token, `cf-ray` and cookie values, but it is a script: **the owner reads the raw capture file before anything is committed.**

What this procedure changes. It adds one non-live version to the existing `orbital-web` Worker's version list; it does not put it live, and live traffic is unchanged. Remaining points: that version becomes the Worker's latest version, and promoting it from the dashboard or with a wrangler versions command would make the test site live, so nobody should; and the alias `nel-detach-test-orbital-web...` stays reachable (unlisted, not private). Its content is harmless (no ORBITAL code).

Not part of the product; nothing here is built or published by CI.
