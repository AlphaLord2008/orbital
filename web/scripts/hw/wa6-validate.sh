#!/usr/bin/env bash
# WA-6 hardware validation: WA-6A (PR #11) against WA-6B (PR #12) on a reference device.
#
#   bash web/scripts/hw/wa6-validate.sh [path-to-orbital-clone]
#
# Chromium (GPU, ANGLE Metal on macOS): perf, render and smoke, RUNS times per build, the order
# alternating each round (A→B, B→A, …). Each build is built fresh from a clean dist immediately
# before its first run; that run is the "cold" run. Later runs reuse the build (warm). Then
# Firefox and WebKit run the whole e2e suite once per build on the hardware, and Lighthouse
# (startup gates) runs once per build. Nothing is retried: a failed run is kept and reported.
# Thresholds live in the specs and lighthouserc.json and are not touched here.
#
# Results: ../wa6-hw-<timestamp>/ next to the clone: results.json, summary.md, every run's log
# and Playwright JSON report, environment.json. Read-only for the repository: detached worktrees.
set -uo pipefail

REPO=$(cd "${1:-$PWD}" && git rev-parse --show-toplevel) || { echo "Not a git clone: ${1:-$PWD}"; exit 2; }
RUNS=${RUNS:-5}
A_REF=origin/wa6/visual-perf-hardening
B_REF=origin/wa6b/hybrid-identity
OUT="$(dirname "$REPO")/wa6-hw-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT/runs"
exec > >(tee -a "$OUT/runner.log") 2>&1
say() { printf '\n== %s  %s\n' "$(date +%H:%M:%S)" "$*"; }

# ---- Preflight -------------------------------------------------------------------------------
say "Preflight"
cd "$REPO" && git fetch origin wa6/visual-perf-hardening wa6b/hybrid-identity || exit 2
A_SHA=$(git rev-parse "$A_REF"); B_SHA=$(git rev-parse "$B_REF")
# Use the pinned Node if a version manager is available.
NODE_WANT=$(git show "$B_SHA:.nvmrc" | tr -d '[:space:]')
if [ "$(node -v 2>/dev/null)" != "v$NODE_WANT" ]; then
  if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"; nvm install "$NODE_WANT" >/dev/null && nvm use "$NODE_WANT" >/dev/null
  elif command -v fnm >/dev/null; then eval "$(fnm env)"; fnm install "$NODE_WANT" && fnm use "$NODE_WANT"; fi
fi
[ "$(node -v 2>/dev/null)" = "v$NODE_WANT" ] || { echo "Need Node $NODE_WANT (found $(node -v 2>/dev/null))."; exit 2; }
command -v corepack >/dev/null || npm install -g corepack@latest >/dev/null
corepack enable >/dev/null 2>&1 || true
POWER=$(pmset -g batt 2>/dev/null | head -1 | sed "s/.*'\(.*\)'.*/\1/")
LOWPOWER=$(pmset -g 2>/dev/null | awk '/lowpowermode/ {print $2}')
[ "$POWER" = "AC Power" ] || echo "WARNING: not on AC power ($POWER). Results are still recorded; note it."
[ "${LOWPOWER:-0}" = "0" ] || echo "WARNING: Low Power Mode is on. Results are still recorded; note it."
cat > "$OUT/environment.json" <<JSON
{"date":"$(date -u +%FT%TZ)","machine":"$(sysctl -n hw.model 2>/dev/null)","cpu":"$(sysctl -n machdep.cpu.brand_string 2>/dev/null)",
 "memoryGB":$(( $(sysctl -n hw.memsize 2>/dev/null || echo 0) / 1073741824 )),"macOS":"$(sw_vers -productVersion 2>/dev/null)",
 "power":"$POWER","lowPowerMode":"${LOWPOWER:-unknown}","node":"$(node -v)","runsPerBuild":$RUNS,
 "displays":"$(system_profiler SPDisplaysDataType 2>/dev/null | awk -F': ' '/Resolution/ {print $2}' | paste -sd ';' -)",
 "A":{"ref":"$A_REF","sha":"$A_SHA"},"B":{"ref":"$B_REF","sha":"$B_SHA"}}
JSON
cat "$OUT/environment.json"

# ---- Worktrees and dependencies ---------------------------------------------------------------
for V in A B; do
  SHA=$A_SHA; [ "$V" = B ] && SHA=$B_SHA
  say "Worktree $V at ${SHA:0:7}"
  git worktree add --detach "$OUT/wt-$V" "$SHA" >/dev/null || exit 2
  (cd "$OUT/wt-$V/web" && pnpm install --frozen-lockfile) || exit 2
done
git show "$B_SHA:web/scripts/hw/wa6-summary.mjs" > "$OUT/wa6-summary.mjs"
(cd "$OUT/wt-B/web/apps/web" && pnpm exec playwright install chromium firefox webkit) || exit 2
# Same instrumentation in both builds: perf.spec must record worstInteraction and earthTexture.
for V in A B; do
  grep -q worstInteraction "$OUT/wt-$V/web/apps/web/e2e/perf.spec.ts" \
    || { echo "Build $V lacks the perf diagnostics; fetch the latest branches."; exit 2; }
done

keep_artifacts() { # traces and screenshots of failures survive the worktree removal
  local d="$OUT/wt-$1/web/apps/web/test-results"
  if [ -d "$d" ] && [ -n "$(ls -A "$d" 2>/dev/null)" ]; then cp -R "$d" "$OUT/runs/$2-test-results"; fi
}
free_ports() { for p in 4173 4174; do lsof -ti "tcp:$p" | xargs kill 2>/dev/null; done; sleep 1; }
build() { # fresh production build from a clean dist
  say "Fresh build $1"
  (cd "$OUT/wt-$1/web" && rm -rf apps/web/dist && pnpm build) > "$OUT/runs/build-$1.log" 2>&1 \
    || { echo "Build $1 failed: see runs/build-$1.log"; exit 2; }
}
run_chromium() { # variant, run number, cold|warm
  local id="chromium-$1-run$2"
  free_ports
  say "$id ($3)"
  local t0=$(date +%s)
  (cd "$OUT/wt-$1/web/apps/web" && PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/runs/$id.json" PLAYWRIGHT_JSON_OUTPUT_FILE="$OUT/runs/$id.json" \
    pnpm exec playwright test -c playwright.hw.config.ts perf render smoke --project=chromium \
      --retries=0 --reporter=list,json) > "$OUT/runs/$id.log" 2>&1
  local code=$?
  printf '{"id":"%s","browser":"chromium","variant":"%s","run":%s,"phase":"%s","exit":%s,"seconds":%s}\n' \
    "$id" "$1" "$2" "$3" "$code" "$(( $(date +%s) - t0 ))" >> "$OUT/runs/index.jsonl"
  keep_artifacts "$1" "$id"
  grep -E '\[perf\]|input→orbit|passed|failed|flaky' "$OUT/runs/$id.log" | cut -c1-240
}

# ---- Chromium: alternating, cold then warm ----------------------------------------------------
for i in $(seq 1 "$RUNS"); do
  if [ $((i % 2)) -eq 1 ]; then ORDER="A B"; else ORDER="B A"; fi
  for V in $ORDER; do
    if [ "$i" -eq 1 ]; then build "$V"; run_chromium "$V" 1 cold; else run_chromium "$V" "$i" warm; fi
  done
done

# ---- Firefox and WebKit on the hardware: whole suite, once per build --------------------------
for V in A B; do
  for BR in firefox webkit; do
    id="$BR-$V"; free_ports; say "$id (full e2e suite)"; t0=$(date +%s)
    (cd "$OUT/wt-$V/web/apps/web" && PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/runs/$id.json" PLAYWRIGHT_JSON_OUTPUT_FILE="$OUT/runs/$id.json" \
      pnpm exec playwright test -c playwright.hw.config.ts --project="$BR" --retries=0 --reporter=list,json) > "$OUT/runs/$id.log" 2>&1
    printf '{"id":"%s","browser":"%s","variant":"%s","run":1,"phase":"warm","exit":%s,"seconds":%s}\n' \
      "$id" "$BR" "$V" "$?" "$(( $(date +%s) - t0 ))" >> "$OUT/runs/index.jsonl"
    keep_artifacts "$V" "$id"
    grep -E 'passed|failed|skipped|flaky' "$OUT/runs/$id.log" | tail -4
  done
done

# ---- Lighthouse startup gates, once per build (3 runs each, as in CI) ------------------------
CHROME_PATH=$(cd "$OUT/wt-B/web/apps/web" && node -e "import('@playwright/test').then(m=>console.log(m.chromium.executablePath()))")
for V in A B; do
  free_ports; say "lighthouse-$V"
  (cd "$OUT/wt-$V/web/apps/web" && rm -rf .lighthouseci && CHROME_PATH="$CHROME_PATH" pnpm exec lhci autorun) > "$OUT/runs/lighthouse-$V.log" 2>&1
  printf '{"id":"lighthouse-%s","browser":"lighthouse","variant":"%s","run":1,"phase":"warm","exit":%s,"seconds":0}\n' \
    "$V" "$V" "$?" >> "$OUT/runs/index.jsonl"
  cp -R "$OUT/wt-$V/web/apps/web/.lighthouseci" "$OUT/runs/lighthouse-$V" 2>/dev/null || true
done

# ---- Summary ----------------------------------------------------------------------------------
free_ports
say "Summary"
node "$OUT/wa6-summary.mjs" "$OUT"
for V in A B; do git -C "$REPO" worktree remove --force "$OUT/wt-$V" >/dev/null 2>&1; done
echo; echo "Results: $OUT  (send summary.md and results.json)"
