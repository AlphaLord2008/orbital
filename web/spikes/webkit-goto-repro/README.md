# Minimal reproduction: intermittent WebKit `page.goto` stall

Investigation only (WA-6; evidence in `docs/validation/wa6/webkit-goto-2026-12-08/`). No ORBITAL application code: a static page served by the project's own test server (`scripts/serve-dist.mjs`) with ORBITAL's response headers (`apps/web/public/_headers`) or a variant of them. N workers each launch their own WebKit and navigate in a loop; a navigation that does not reach the awaited event (`--until`, default `load`) within the timeout (`--timeout`, default 10 s) is a stall. Other navigation errors and setup errors are counted separately, not as stalls. Each stall is matched afterwards with the server log when exactly one document request reached the server from 50 ms before to 100 ms after it started; otherwise it is reported as ambiguous or unmatched.

Variants (see `run.mjs`): `--coop on|off|unsafe-none|allow-popups` (the only header varied), `--workers`, `--ctx new|reuse|page`, `--ka on|off` (`Connection: close`), `--load N` (busy loops), `--until load|domcontentloaded|commit`, `--timeout MS`, `--probe on` (after a stall: the page URL and one more `goto`).

On CI it runs from `.github/workflows/webkit-goto-repro.yml` (pull requests that change this folder only). Locally: `node spikes/webkit-goto-repro/run.mjs --seconds 60` from `web/`. A local macOS run says nothing about the Linux CI browser.
