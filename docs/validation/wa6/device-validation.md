# WA-6 physical-device validation: checklist

For the owner. Budgets and classes: requirements-web-alpha §6; accessibility: §7. State before these sessions: [`perf-audit-2026-12-03/`](perf-audit-2026-12-03/README.md). **Nothing below has been run on a release candidate.** Current state: [`final-2026-12-05/`](final-2026-12-05/README.md). **The release-candidate upload is on hold** until the outstanding product changes are settled.

Rules: test the one release-candidate build (check the build hash on screen). Emulated devices, simulators, Playwright's phone viewports and software rendering never count as a device. A failure is recorded as it happened; no test or budget is edited. Anything a device cannot report is written "not run", with the reason.

## 0. Before any session

**Release candidate.** The commit on `main` after the owner has merged the approved WA-6 pull requests, with CI green on exactly that commit. Upload it only once the open product decisions (EX-9 below; the phone findings in L6 and L7 were corrected in #25 and still need a real-phone check) are settled; otherwise device results may have to be repeated. Write down its hash and check it on every device (Analyze view).

1. The release-candidate preview is uploaded (`docs/deploy.md`, "Release-candidate preview"). Below, `RC` is its URL.
2. Note for each device: class, maker and model, year, CPU/GPU, RAM, OS version, browser versions, display resolution and scaling, mains or battery. Battery saver and Low Power Mode off.

## 1. Automated runs (desktops)

**Class A, your Mac** (zsh, from your clone; first set `SHA` as in `docs/deploy.md`; skip the `worktree add` line if `../orbital-rc` exists from the upload):

```sh
git fetch origin
git worktree add --detach ../orbital-rc "${SHA:?set SHA to the release-candidate commit}"
cd ../orbital-rc/web
fnm exec --using=../.nvmrc -- pnpm install --frozen-lockfile
fnm exec --using=../.nvmrc -- pnpm --filter @orbital/web exec playwright install chromium firefox webkit
cd apps/web
export ORBITAL_BASE_URL=https://wa6-rc-orbital-web.harshuvaibhav.workers.dev
fnm exec --using=../../../.nvmrc -- pnpm exec playwright test -c playwright.hw.config.ts 2>&1 | tee ~/wa6-class-A.log
fnm exec --using=../../../.nvmrc -- pnpm exec lhci autorun --config=lighthouserc.preview.json --collect.url="$ORBITAL_BASE_URL/" 2>&1 | tee ~/wa6-lighthouse.log
```

If `lhci` finds no Chrome, set `CHROME_PATH` to a Chrome or Chromium executable first (the audit used Playwright's Chromium).

**Class B, Windows laptop** (PowerShell; first install Git and Node 26.13.1 from nodejs.org). These commands have not been tried on Windows.

```powershell
npm install -g pnpm@12.23.0
git clone https://github.com/AlphaLord2008/orbital.git; cd orbital
git checkout <SHA>
cd web
pnpm install --frozen-lockfile
pnpm --filter @orbital/web exec playwright install chromium
cd apps/web
$env:ORBITAL_BASE_URL = "https://wa6-rc-orbital-web.harshuvaibhav.workers.dev"
pnpm exec playwright test -c playwright.hw.config.ts perf smoke render --project=chromium 2>&1 | Tee-Object "$HOME\wa6-class-B.log"
```

Check that the `[perf]` line names your GPU, not SwiftShader or "Basic Render". **A passing run is not a class pass:** `perf.spec.ts` gates only liveness and INP. Compare its figures with §3 by hand.

## 2. Measurements on every device

Use [`device-measure.js`](device-measure.js): paste the whole file into the console of the RC page. (It was tried on 2026-12-03 in Playwright Chromium, Firefox and a phone-sized WebKit against a local build, to check that the script works: `perf-audit-2026-12-03/11-measure-script-check.log` (in its second run, only the first line per browser is an uncached load). That is not device evidence.)

- iPhone: Settings → Safari → Advanced → Web Inspector; connect by cable; Mac Safari → Develop menu → the phone → the page.
- Android: enable USB debugging; connect; desktop Chrome → `chrome://inspect` → Inspect.
- An attached inspector adds some overhead. If a figure narrowly fails, note it and repeat; keep both.

| Step | Do | Run | Record |
|---|---|---|---|
| M1 | New private window (empty cache), open `RC/`, wait 10 s | `orbital.state()` | `transferKB`, `largerTextureKB`, `fontKB`, build |
| M2 | Let the ISS preset play | `await orbital.frames()` | fps, p95, long tasks, `playing: true` |
| M3 | Open the scenario controls | `await orbital.runs()` | normal p95 (steps ≤ 100,000) |
| M4 | Open `RC/?v=1&h=400000&k=1&dt=1&d=999000s&m=e`, paste the file again, open the scenario controls | `await orbital.runs()` | large p95 (steps 999,000), long tasks |
| M5 | During one large run, scrub and turn the view | by eye | stays usable; progress shown |
| M6 | By hand: pause, play, scrub, change rate and preset; zoom fully in; wait 5 s | `orbital.state()` | worst interaction, Earth texture tier and size (`jsHeapMB` is the main-thread heap only and does **not** answer the memory budget) |
| M7 | Classes A and D: screen-record a reload of `RC/` | count video frames | seconds until the orbit is visible |
| M8 | Every class, Chromium only: memory at the step cap (below) | `memory-measure.mjs` | the printed JSON line |

Reading M1: `transferKB` leaves out the 4K and 8K Earth textures, which load only after the first orbit and are listed as `largerTextureKB`. It still includes anything else fetched after the first orbit, so it is an upper bound on the §6.2 transfer budget (1.2 MB).

Copy each printed JSON line into a text file per device.

### M8: memory at the step cap

Owner's ruling (2026-12-03, given in the Claude Code working session): array buffers count; the **peak without forced garbage collection** is judged; main-thread and worker memory are added, each buffer once. Do not take a heap snapshot for this: it forces a collection.

[`memory-measure.mjs`](memory-measure.mjs) reads a Chromium browser over its remote debugging port (Node 26, no packages). Close DevTools on that page first.

- **Class A, macOS:** `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --user-data-dir="$(mktemp -d)"`
- **Class B, Windows (PowerShell, untried):** `& "$env:ProgramFiles\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="$env:TEMP\orbital-mem"`
- **Classes C and D, Android (untried):** enable USB debugging, then on the computer `adb forward tcp:9222 localabstract:chrome_devtools_remote`.

While that temporary browser runs, any program on the computer can control it through the port: use it only for this and close it afterwards. Then:

1. Open `RC/?v=1&h=400000&k=1&dt=1&d=1000000s&m=e`.
2. In a terminal: `node memory-measure.mjs wa6-rc`
3. On the page, by hand: at least 20 new altitudes, one after each result; change the altitude quickly about 20 times without waiting; switch to Analyze and let it play for 30 s. Then, five times in a row: open Data view, download the CSV, close the sheet while it says "Preparing CSV", and change the altitude a few times; check that the notice says the change is waiting and that the last altitude typed is what appears afterwards.
   Then open `RC/?v=1&h=400000&k=1&dt=60&d=60000000s&m=e` (about 10,800 revolutions) and repeat the 20 new altitudes. Record the two URLs' peaks separately (run the script once for each).
4. Press Ctrl+C in the terminal. The script prints `peak.totalMB` and `safePeakMB`. The two threads are read at slightly different instants, so `totalMB` can count a buffer in transit twice; `safePeakMB` takes the smallest neighbouring worker reading and so cannot. Pass: `peak.totalMB` ≤ 250. Fail: `safePeakMB` > 250. In between: repeat and record both. `samplesIncludingWorker` must be above zero.

Safari (macOS and iOS) and Firefox expose neither figure this way: record memory there as **not run**.

## 3. Pass limits

| Measure | A | B | C | D |
|---|---|---|---|---|
| Normal p95 | ≤ 100 ms | ≤ 200 ms | ≤ 200 ms | ≤ 400 ms |
| Large p95 | ≤ 400 ms | ≤ 1.0 s | ≤ 1.5 s | ≤ 3.0 s |
| Frame rate | 60 | ≥ 30 | ≥ 30 | ≥ 24 |
| Frame p95 | ≤ 25 ms | ≤ 50 ms | ≤ 50 ms | ≤ 63 ms |
| Orbit visible | ≤ 3.0 s | — | — | ≤ 5.0 s |
| Earth texture (§6.1) | 8K | 4K | 4K | 2K |
| GPU texture | ≤ 192 MB | — | ≤ 64 MB | ≤ 64 MB |

All classes: heap at the step cap ≤ 250 MB, measured as in M8; INP ≤ 200 ms; playback long-task blocking ≤ 5 % (400 ms in an 8 s sample); no task over 50 ms from receiving or drawing a result. Where the browser reports no long tasks or interaction times (Safari, partly Firefox), write "not run".

## 4. Screen readers (WA-A10)

Pairs: VoiceOver with Safari on macOS; VoiceOver with Safari on iOS; NVDA (free, nvaccess.org) with Firefox and with Chrome on Windows. On macOS turn on Safari → Settings → Advanced → "Press Tab to highlight each item". Mark each row pass or fail and quote what was spoken when it fails.

| # | Task | Passes when |
|---|---|---|
| S1 | Load `RC/`, read from the top | Title, headline and readouts are read with units; the 3D view is announced as an image that names the scenario, period, classification and status (WA-A1) |
| S2 | Tab (or swipe) through the page | Order is logical; every control has a name and state; no trap |
| S3 | Switch Explore → Analyze | The mode control announces which option is checked |
| S4 | Open the scenario controls, load the E1 preset | Run completion and the evidence tier are announced; no continuous narration during playback (WA-A3) |
| S5 | Type an out-of-range altitude, press Enter | The error is announced and tied to the field; the old run is not presented as new |
| S6 | Open Data view, move through the table, close it | Dialog name and table headers are read; focus returns to the button |
| S7 | Play, pause and step the timeline | Button name and state change; the slider reads a time with units |
| S8 | Desktop: open keyboard shortcuts with `?`, close with Esc | Sheet is announced; focus returns to where it was |

## 5. Stock browsers (WA-N4)

Safari on macOS and on iOS, Firefox, Chrome and Edge as installed (Edge also runs on the Mac) (not Playwright's builds). Record versions. In each: J1 (orbit playing, methodology one click away, no console errors); J2 (drag altitude, GEO preset); J3 (E1, k = 1.11, I1, X1); J4 (ISS, then Coarse step, drift plots grow); J5 (copy link, reopen it, presentation mode); J6 (invalid input); J8 (switch modes while playing, reload the link); CSV download (in Safari check that the file actually arrives: it is now started after the click, which is untried there); on a long run, the page stays usable while the CSV is prepared; zoom the view; resize or rotate. Phones: open the Data view from the header, scroll the table, download the CSV and close it. While a long CSV is prepared, change an input: the notice appears, and the change runs afterwards; try "Discard change" once.

**Update (2026-12-08).** Owner's decision (ADR-0006 amendment 4a): stock Safari on macOS **and** on iPhone must be validated before public release; no exception is approved for either (EX-5 stays unapproved). **Proposed procedure, not yet agreed by the owner:** on each, against the build to be released (served without `Cross-Origin-Opener-Policy`), load the preview 50 times (25 from the address bar or a bookmark, 25 from a link on a page of another origin hosted by the tester) and record whether every load completes without a blank page or a reload; record the Safari and iOS or macOS versions. A blank page or a stall is a failure reported to the owner; it does not change the pass limits in this document.

**Update (2026-12-09).** The owner approved the 50-load procedure above for stock Safari on macOS and iPhone before public release, as a **compatibility check, not statistical proof** that the issue is absent. The wording above ("Proposed procedure, not yet agreed by the owner") is kept as the record of 2026-12-08.

## 6. Layout and touch

| # | Check | Where |
|---|---|---|
| L1 | 200 % browser zoom: nothing lost or overlapping (WA-A9) | desktops |
| L2 | With the on-screen keyboard open, the focused field and its sheet stay visible; playback controls cover no input (WA-A12) | iPhone, Android |
| L3 | Portrait and landscape; notch and home-bar areas respected | iPhone, Android |
| L4 | All controls reachable, targets at least 44 px; frame rate holds while playing (J7) | class C phone |
| L5 | Reduced motion on: paused on load, nothing moves by itself (WA-A7) | one desktop, one phone |
| L6 | Bottom sheet: both row buttons fully on screen and working; Diagnostics, Evidence and Setup sheets with nothing cut off sideways. Failed on `main` in emulation before 2026-12-07 (row buttons off screen at 320–390 px wide); the correction was merged in pull request #25 (2026-12-07); **not yet checked on a real phone** | iPhone, Android |
| L7 | Explore / Analyze switch targets at least 44 × 44 px (WA-A9). 40 px before 2026-12-07; the correction was merged in pull request #25 (2026-12-07); **not yet checked on a real phone** | iPhone, Android |
| L8 | Seen on `main` in emulation, not changed under the scope freeze: at about 561 × 320 the headline readouts collide; the phone Evidence sheet shows the build line twice. Record whether either appears on a device | phones |

## 7. Exceptions (EX-7 and EX-11 are approved; no hardware exception)

The roadmap accepts WA-6 when every §6 budget "is met or has an exception you approved", with accessibility evidence recorded. Approve an item by naming its ID in writing; it is then recorded here with the date. An exception never turns "not run" into "passed", and the release notes and methodology "Known limits" should name each one.

| ID | Applies | Unmet criteria | Proposal |
|---|---|---|---|
| EX-1 | No class B laptop | §6.2 class B: normal ≤ 200 ms, large ≤ 1.0 s, ≥ 30 fps; §6.4 frame p95 ≤ 50 ms, INP, blocking; §6.1 class B quality | Release the Alpha with class B "not measured"; measure before any release claims it |
| EX-2 | No class C phone | §6.2 class C: normal ≤ 200 ms, large ≤ 1.5 s, ≥ 30 fps, texture ≤ 64 MB; §6.4 frame p95 ≤ 50 ms, INP, blocking; J7 | **Not recommended:** phone viewing is a stated journey and a phone is easy to borrow |
| EX-3 | No class D Android | §6.2 class D: normal ≤ 400 ms, large ≤ 3.0 s, ≥ 24 fps, orbit visible ≤ 5.0 s, texture ≤ 64 MB; §6.4 frame p95 ≤ 63 ms, INP, blocking; §6.1 class D quality | As EX-1, for class D |
| EX-4 | No Windows machine | WA-A10 NVDA pass; Firefox on Windows | Release with NVDA "not run". WA-A10 names NVDA, so borrowing a machine is preferable |
| EX-5 | No iPhone or iPad | WA-N4 Safari on iOS; WA-A12 on iOS; VoiceOver on iOS | **Not recommended** |
| EX-6 | Only current browser versions available | WA-N4 previous major version of Chrome, Edge, Firefox and Safari | Test current versions only, and record them |
| EX-7 | **Approved 2026-12-03 and 2026-12-04** by the owner (Claude Code working session), temporary | §6.2 fonts ≤ 120 KB | Ceilings (bytes): **Explore** 146,000 cold, 186,000 after interaction; **Analyze** 152,000 cold, 186,000 after interaction; **Methodology** 121,000 cold and after interaction. Measured on the combined build: 145,808 / 185,704; 151,040 / 185,704; 120,928 / 120,928. For `web-v0.1.0` only: expires at the first release after it; no new font faces; named in the release notes and "Known limits"; reopened if a physical device or WA-7 shows a consequential loading or readability problem |
| EX-8 | After classes B and D are measured | §6.1 pixel ratio, texture and MSAA settings for B and D are not implemented | If their §6.2 figures pass, accept the current settings; otherwise implement §6.1 and re-measure |
| EX-9 | **Owner's ruling, 2026-12-03; no exception approved** | §6.2 heap at the step cap ≤ 250 MB: array buffers count; peak without forced garbage collection; main thread and worker, no buffer counted twice | None. On the combined build (class A, Chromium) three scenarios still exceed it: inputs during repeated CSV exports (2 of 6 sessions including an earlier trial, up to 260 MB); and on about 10,800 revolutions, inputs during exports (5 of 5, up to 303 MB) and rapid inputs (3 of 5, up to 297 MB). [`final-2026-12-05/`](final-2026-12-05/README.md). Cause investigated and a one-constant correction measured, not implemented *when written, 2026-12-05*: [`heap-investigation-2026-12-05/`](heap-investigation-2026-12-05/README.md). **Superseded, 2026-12-09:** that correction (`ROWS_PER_CHUNK` 20,000 → 1,000) was owner-approved on 2026-12-06 and merged in #30; afterwards every kept session was under 250 MB in every scenario on this machine and browser, peak at most 240 MB ([`csv-chunk-2026-12-06/`](csv-chunk-2026-12-06/README.md)), and at most 231 MB with the Cross-Origin-Opener-Policy header removed ([`coop-removal-2026-12-09/`](coop-removal-2026-12-09/README.md)). Not measured: class D hardware, Safari, Firefox, slower devices. The "three scenarios still exceed it" text above is the 2026-12-05 state |
| EX-10 | Now | §6.3.3 progress display (M5 checks it by eye) and §6.3.4 supersession within one frame: no timing measurement on any class | For §6.3.4, accept the evidence that exists: runs yield between 50,000-step chunks and the last input wins (smoke test). Otherwise a measurement must be written |
| EX-11 | **Superseded 2026-12-10 by Amendment A2** (`requirements-web-alpha.md` §6.5; the owner approved the NEL exception and the free `workers.dev` hosting). The borrowed-device precaution below is kept. Original row follows. **Approved 2026-12-09** by the owner (decision 3 of their message of that date), temporary | WA-N5 and WA-E7 as the owner reads them (Interpretation B: runtime requests from the user's browser, including hosting-provider telemetry): Cloudflare adds `nel` and `report-to`: observed on the production `workers.dev` host (2026-12-08) and on one preview host with no ORBITAL code, where `_headers` detach did not remove them; the `wa6-rc` alias and `pr-<n>` Version URLs are not established (`nel-preview-test-2026-12-09/`) | **Scope: owner-operated WA-6 device and browser validation only**, on `workers.dev` or Version URL hosts (for example the release-candidate alias). **Not covered:** any third-party usability participant (the owner's decision 4: none is exposed to a NEL-serving host; WA-7 runs on the custom domain with NEL verified off), any public use, and the public production domain, where disabling NEL is a release requirement. **Limitations:** the header goes to every browser and is acted on by Chromium-based browsers (Chrome, Edge) on the evidence found, not Firefox or Safari on iOS; desktop Safari and Android Chrome are not established (so class D Android runs are covered with that caveat); a browser keeps the policy for 7 days (`max_age` 604800), so use a private window or a fresh profile on borrowed devices; no report has ever been observed, and the capture shows `success_fraction` 0.0 and a Cloudflare collector, so failed requests could be reported; this is a bounded deviation, not compliance. Record the host on every run. **Expires at the public release** (the owner's release requirement then applies). Not run: any check on other preview hosts |

EX-1 to EX-3 also leave §6.3 items 2–4 unverified on the missing class.

**History of these rows** (they are rewritten as the state changes). EX-7: 2026-12-03 approved in principle, then with cold ceilings and 186,000 after interaction; a 121,000 methodology ceiling after interaction was recorded as proposed, not approved, until 2026-12-04. EX-9: 2026-12-03 ruling; first combined build (`final-2026-12-03/`): CSV export while new runs arrived 217–263 MB, about 10,800 revolutions 488–515 MB; superseded by `final-2026-12-05/`. 2026-12-06 to 2026-12-09: chunk-size correction merged (#30), budget met on class A Chromium; see the row. EX-11: added 2026-12-09 on the owner's approval; superseded by A2 on 2026-12-10 (row kept); the section title said "only EX-7 is approved" until then.

## 8. What to send back

Per device: the details from §0, the log files, the JSON lines, the M5 and M7 notes, the M8 line, the S, J and L results, and screenshots of anything wrong. Remove e-mail addresses and personal names first: the repository is public. Results are recorded under `docs/validation/wa6/devices/` and each criterion reported as met, missed or not run.

A finding **blocks** WA-6 if it misses a budget or requirement without an approved exception, gives a wrong or unreadable result, or stops a journey. Cosmetic findings are logged and deferred.
