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

Reading the table: `x-nel-test-broad` present on `/control/a.txt` and absent on `/detach-*` shows detach works on rule-added headers. If `nel` and `report-to` are also absent on `/detach-*`, the `_headers` detach removes NEL on that host; if they stay present, it does not. `/` and `/nope-404` show what the host adds by default (the 404 shows whether `_headers` and the edge headers reach not-found responses).

Not part of the product; nothing here is built or published by CI.
