# WA-6 device validation: owner's guide

One page to follow, top to bottom. It consolidates `device-validation.md` (procedures, limits, exceptions), the release checklist (B2) and Amendment A2. It adds no requirement. If it disagrees with the requirements or `device-validation.md`, they govern. **Nothing here has been run on a release candidate.**

Rules: test **one** build and check its hash on every device (Analyze view). Emulators, simulators, Playwright phone viewports and software rendering never count as a device. Record a failure as it happened; edit no test or budget. What a device cannot report is "not run", with the reason. On a borrowed device use a private window or a fresh profile.

## 1. Freeze and upload the candidate (Mac)

Before this: every change that must be in the release is merged (see `../wa8/release-quality-checklist.md`, "Before the freeze"). Pick the commit on `main`, check on GitHub that CI is green on exactly that commit, and write the hash down.

**The upload is yours to authorize and run.** `versions upload` stores a version and does not change production. Use no other wrangler command than these two. In zsh, one line at a time; stop if a line fails:

```sh
setopt interactive_comments
cd ~/Developer/orbital                # your clone
SHA=                                  # paste the full commit hash after "="
PROD=                                 # production address, from docs/deploy.md
curl -s $PROD/ | grep -Eo '/assets/index-[A-Za-z0-9_-]+\.js' | head -1    # note it ("before")

git fetch origin
git merge-base --is-ancestor "${SHA:?set SHA first}" origin/main && echo "on main"    # must print
git worktree add --detach ../orbital-rc "${SHA:?set SHA first}"
cd ../orbital-rc/web
fnm exec --using=../.nvmrc -- pnpm install --frozen-lockfile
env -u GITHUB_SHA fnm exec --using=../.nvmrc -- pnpm build
cd apps/web
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 login
fnm exec --using=../../../.nvmrc -- npx --yes wrangler@4.165.0 versions upload \
  --preview-alias wa6-rc --message "WA-6 RC @ ${SHA:0:7}" 2>&1 | ../../scripts/redact-log.sh

curl -s $PROD/ | grep -Eo '/assets/index-[A-Za-z0-9_-]+\.js' | head -1    # must equal "before"
```

Write down the hash, the version ID and the URL wrangler prints. Below, **RC** is that URL. It is unlisted, not private.

## 2. Header, body and network check

Run once after the upload, again before **each** WA-7 session, and on the final build.

```sh
RC=                                   # the URL from step 1, no trailing slash
mkdir -p ~/orbital-captures && cd ~/orbital-captures
STAMP=$(date +%Y%m%d-%H%M)
curl -sD headers-$STAMP.txt -o body-$STAMP.html "$RC/"
grep -iE '^(content-security-policy|x-content-type-options|referrer-policy|permissions-policy|strict-transport-security|cross-origin-opener-policy|set-cookie|reporting-endpoints|report-to|nel):' headers-$STAMP.txt
grep -o '<script[^>]*>' body-$STAMP.html
```

It passes only if all of these hold:

- Present: `content-security-policy` equal in full to `default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `permissions-policy: camera=(), microphone=(), geolocation=()`, `strict-transport-security: max-age=31536000; includeSubDomains`.
- Absent: `cross-origin-opener-policy`, `set-cookie`, `reporting-endpoints`.
- `nel` has `"success_fraction":0.0`, and `report-to` names only a Cloudflare collector (`a.nel.cloudflare.com`). These two are Cloudflare's. **Any other value: stop and decide.**
- The only `<script>` is the app's own, from `/assets/`.
- In a browser: private window, DevTools → Network, load `RC/`, use the app for a minute. Every request goes to the RC host (the Cloudflare collector is the one permitted exception).

Keep the capture files outside the repository until you have looked at them.

## 3. What to test where

| Class | Device | Do | If you have none |
|---|---|---|---|
| A | Your Mac | §4, §5, §6 (macOS), §7, §8, §9 | required |
| B | Windows laptop | §4, §5, NVDA in §7, §6 | EX-1 (device), EX-4 (NVDA) |
| C | Mid-range phone | §5, §6 (including the phone steps), §8 | EX-2 (not recommended) |
| D | Budget Android | §5, §6 (including the phone steps), §8 | EX-3 |
| iPhone | Safari | §5 (every device; it may also be your class C phone), §6, §7, §8 | EX-5 (not recommended). The Safari 50-load check on iPhone has **no** exception |

Note for each device: class, maker and model, year, CPU/GPU, RAM, OS, browser versions, display resolution and scaling, mains or battery. Battery saver and Low Power Mode off.

## 4. Automated runs (desktops)

Class A:

```sh
cd ~/Developer/orbital-rc/web
fnm exec --using=../.nvmrc -- pnpm --filter @orbital/web exec playwright install chromium firefox webkit
cd apps/web
export ORBITAL_BASE_URL=$RC
fnm exec --using=../../../.nvmrc -- pnpm exec playwright test -c playwright.hw.config.ts 2>&1 | tee ~/orbital-captures/class-A.log
fnm exec --using=../../../.nvmrc -- pnpm exec lhci autorun --config=lighthouserc.preview.json --collect.url="$ORBITAL_BASE_URL/" 2>&1 | tee ~/orbital-captures/lighthouse.log
```

If `lhci` finds no Chrome, set `CHROME_PATH` first. Class B (PowerShell, **untried on Windows**): the commands are in `device-validation.md` §1.

The `[perf]` line must name your GPU. **A passing run is not a class pass:** only liveness and INP are gated; compare the figures with the table in §5 yourself.

## 5. Measurements (every device)

Paste the whole of [`device-measure.js`](device-measure.js) into the console of the RC page. Phones: iPhone, enable Web Inspector and use Mac Safari's Develop menu; Android, enable USB debugging and use `chrome://inspect`.

| Step | Do | Run |
|---|---|---|
| M1 | New private window, open `RC/`, wait 10 s | `orbital.state()` |
| M2 | Let the ISS preset play | `await orbital.frames()` |
| M3 | Open the scenario controls | `await orbital.runs()` |
| M4 | Open `RC/?v=1&h=400000&k=1&dt=1&d=999000s&m=e`, paste the file again, open the controls | `await orbital.runs()` |
| M5 | During one large run, scrub and turn the view | by eye: stays usable, progress shown |
| M6 | Pause, play, scrub, change rate and preset, zoom fully in, wait 5 s | `orbital.state()` (`jsHeapMB` is the main-thread heap only and does **not** answer the memory budget) |
| M7 | A and D only: screen-record a reload | seconds until the orbit is visible |

Save each printed line in one text file per device. An attached inspector adds some overhead: if a figure narrowly fails, note it and repeat; keep both. M1's `transferKB` leaves out the 4K and 8K textures (listed as `largerTextureKB`) and is an upper bound on the transfer budget. Where a browser reports no long tasks or interaction times (Safari, partly Firefox), write "not run".

| Limit | A | B | C | D |
|---|---|---|---|---|
| Normal p95 (M3) | ≤ 100 ms | ≤ 200 ms | ≤ 200 ms | ≤ 400 ms |
| Large p95 (M4) | ≤ 400 ms | ≤ 1.0 s | ≤ 1.5 s | ≤ 3.0 s |
| Frame rate | 60 | ≥ 30 | ≥ 30 | ≥ 24 |
| Frame p95 | ≤ 25 ms | ≤ 50 ms | ≤ 50 ms | ≤ 63 ms |
| Orbit visible | ≤ 3.0 s | — | — | ≤ 5.0 s |
| Earth texture | 8K | 4K | 4K | 2K |
| GPU texture | ≤ 192 MB | — | ≤ 64 MB | ≤ 64 MB |

All classes: INP ≤ 200 ms; playback blocking ≤ 5 % (400 ms in 8 s); no task over 50 ms from receiving or drawing a result; `transferKB` ≤ 1200 and fonts within the EX-7 ceilings.

**M8, memory (Chromium only; ≤ 250 MB).** While the temporary browser below runs, any program on the computer can control it through the port: use it only for this. Close DevTools. Start a temporary browser: macOS `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --user-data-dir="$(mktemp -d)"` (Windows and Android commands: `device-validation.md` M8). Open `RC/?v=1&h=400000&k=1&dt=1&d=1000000s&m=e`, run `node memory-measure.mjs wa6-rc` from `docs/validation/wa6/`. Then: 20 new altitudes one at a time; about 20 quick changes; Analyze playing 30 s; five times: Data view, download CSV, close the sheet while "Preparing CSV", change the altitude a few times; check that the notice says the change is waiting and that the last altitude typed is what appears afterwards. Press Ctrl+C and record `peak.totalMB` and `safePeakMB`. Then open `RC/?v=1&h=400000&k=1&dt=60&d=60000000s&m=e` and repeat the 20 new altitudes, running the script again so the two URLs' peaks are recorded separately. `samplesIncludingWorker` must be above zero. Pass: `peak.totalMB` ≤ 250. Fail: `safePeakMB` > 250. In between: repeat and record both. Close that browser afterwards. Safari and Firefox: memory "not run".

## 6. Stock browsers

Safari (macOS and iPhone), Firefox, Chrome, Edge, as installed. Record versions.

| # | Journey | Passes when |
|---|---|---|
| J1 | Open `RC/` | Orbit already playing; one-line explanation; methodology one click away; no console errors |
| J2 | Drag altitude; then the GEO preset | Every drag value gives a run; GEO period equals one sidereal day, 2π/ω_E within 10⁻⁵ (about 86,164 s); Earth turns once per orbit |
| J3 | E1 preset, set speed factor 1.11, then I1, then X1 | E1 is "tested"; 1.11 is "Unvalidated"; I1 ends in impact, at a step boundary; X1 in escape |
| J4 | ISS preset, then Coarse step | Coarse step shows its measured error; drift plots grow |
| J5 | Copy the link, open it; presentation mode | Same inputs and evidence label |
| J6 | Type an invalid value | No crash or NaN; error announced; previous orbit dimmed |
| J8 | Switch Explore → Analyze → Explore while playing; reload the link | Same run, sample and camera after each switch; no recompute; the link restores the mode |
| CSV | Download on a normal and a long run | The file arrives; the page stays usable; a change made while preparing runs afterwards; "Discard change" works once |
| View | Zoom the view; resize or rotate | Nothing breaks |
| Phones | Open the Data view from the header, scroll the table, download the CSV and close it | All work |

**Safari 50-load check** (macOS **and** iPhone; no exception). On the Mac: `mkdir -p ~/orbital-link && echo "<a href=\"$RC/\">RC</a>" > ~/orbital-link/index.html && cd ~/orbital-link && python3 -m http.server 8000`. Open `http://localhost:8000` (Mac) or `http://<Mac's Wi-Fi address>:8000` (iPhone). Load RC 25 times from the address bar or a bookmark and 25 times from that link. Pass: 50 of 50 load with no blank page and no reload. Record versions. It is a compatibility check, not statistical proof.

**Keyboard only** (one desktop; proposal §18, "Keyboard-only run of J2–J6 recorded"): do J2 to J6 without the pointer. Pass: every control reachable and operable, focus visible, no trap. Record it.

## 7. Screen readers

VoiceOver with Safari (macOS and iOS); NVDA with Firefox and with Chrome (Windows). macOS Safari: turn on "Press Tab to highlight each item". Pass or fail per row; quote what was spoken on a fail.

| # | Task | Passes when |
|---|---|---|
| S1 | Read from the top | Title, headline, readouts with units; 3D view announced as an image naming scenario, period, classification, status |
| S2 | Tab or swipe through | Logical order; every control named with state; no trap |
| S3 | Explore → Analyze | The checked mode is announced |
| S4 | Load E1 | Completion and evidence label announced; no continuous narration while playing |
| S5 | Enter an out-of-range altitude | Error announced and tied to the field; old run not presented as new |
| S6 | Data view: open, move in table, close | Dialog and headers read; focus returns |
| S7 | Play, pause, step | Name and state change; slider reads a time with units |
| S8 | `?` shortcuts, Esc (desktop) | Announced; focus returns |

## 8. Layout and touch

| # | Check | Where |
|---|---|---|
| L1 | 200 % zoom: nothing lost or overlapping | desktops |
| L2 | Keyboard open: focused field and sheet stay visible; controls cover no input | phones |
| L3 | Portrait and landscape; notch and home bar respected | phones |
| L4 | All controls reachable, targets ≥ 44 px, smooth while playing (J7, ≥ 30 fps) | class C |
| L5 | Reduced motion: paused on load, nothing moves by itself | one desktop, one phone |
| L6 | Bottom sheet: both row buttons on screen; Diagnostics, Evidence, Setup not cut off | phones |
| L7 | Explore / Analyze switch ≥ 44 × 44 px | phones |
| L8 | Note whether readouts collide near 561 × 320, or the Evidence sheet shows the build line twice | phones |

## 9. Methodology page in Firefox (required, B2.9)

Stock Firefox, `RC/methodology.html`. DevTools → Accessibility → "Check for issues: All issues": none, or record each. Tab reaches every link in order with visible focus. Headings and "Privacy and hosting" appear in the accessibility tree. Automated axe cannot run there on Firefox.

## 10. Record and decide

Send back, per device: the details from §3, the log files, the JSON lines, the M5 and M7 notes, the M8 line, the S, J and L results, and screenshots of anything wrong. **Remove e-mail addresses and personal names first: the repository is public.** Results are recorded under `docs/validation/wa6/devices/` and each criterion reported as met, missed or not run.

A finding **blocks** WA-6 if it misses a budget or requirement without an approved exception, gives a wrong or unreadable result, or stops a journey. Cosmetic findings are logged and deferred.

Then decide each exception by ID, in writing:

| ID | Meaning | State |
|---|---|---|
| EX-1, EX-2, EX-3 | No class B, C, D device | undecided |
| EX-4 | No Windows machine (NVDA "not run") | undecided |
| EX-5 | No iPhone or iPad | undecided; **not recommended** |
| EX-6 | Current browser versions only | undecided |
| EX-7 | Font budget ceilings | **approved** |
| EX-8 | Keep current quality settings on B and D if their figures pass | after B and D |
| EX-10 | Progress and supersession timing not measured | undecided |

(EX-9: no exception; the memory budget is met on class A Chromium. EX-11: superseded by A2.) Then record **WA-6 accepted**, or approve the remaining exceptions. That is the entry condition for WA-7.
