# WA-6 and WA-7 execution checklist, 2026-12-09

Prepared for the owner. **The classification below (blocker or deferrable) is a proposal for the owner to confirm; nothing here changes a requirement, gate, budget or exception.** Sources: `docs/roadmap-web-alpha.md` (WA-6, WA-7, WA-8, G3), `device-validation.md` (checklist and exceptions), `../wa7/usability-protocol.md` (PR #28, draft), `docs/deploy.md`, ADR-0006 §4a, and the owner's decisions of 2026-12-09 (NEL). Status words are "done", "not run" or "open"; "not run" is never "passed".

Constraints that hold throughout: no production deployment, merge, domain purchase or version upload without the owner's explicit authorization; no Worker script or extra backend infrastructure; no further experimental uploads unless essential to release; no acceptance criterion, tolerance or timeout changed to get a pass.

**Owner's confirmations (2026-12-09, after this checklist was prepared):** EX-11's wording, scope, exclusions and expiry are confirmed; the blocker and deferrable classifications below are approved; the 60-second demonstration video must be completed **before the LinkedIn announcement** but does **not** block the release tag; updating PROJECT_INDEX **can follow the release**; the outdated references to PR #25 are corrected in the next relevant documentation update (done in this PR, `device-validation.md` L6 and L7). Custom-domain setup: `docs/custom-domain-setup.md`. **Correction (2026-12-09, later):** the eight WA-7 protocol decisions are answered (protocol §11); the §15 reconciliation is still required before PR #28 merges; PR #42 is merged (the "pending" wording in section A below is out of date).

**Superseded 2026-12-10 by Amendment A2 (owner-approved; no custom domain).** Items B1.1 to B1.3, B3.2, the "Interim NEL deviation for B2" paragraph (EX-11 is superseded; its borrowed-device precaution is kept), the §C row "Not needed once NEL is off on the public domain" (reporting-pipeline checks stay out of scope: no further NEL investigation) and §D below are replaced in effect by `nel-amendment-2026-12-10.md` §4 (hosting on `workers.dev`; the release candidate frozen after the A2 PR merges; Version URL for WA-6 and WA-7; per-capture checks of the observed `nel` value, cookies, injected scripts and unexpected third-party requests, with the Cloudflare collector excepted; B3.5 conditions carried; release with production capture). The original text below is kept unchanged.

## A. Done (engineering state on `main`)

| Item | State | Evidence |
|---|---|---|
| CSV memory fix (1,000-row chunks) | Done: budget met on class A Chromium (peak ≤ 240 MB; ≤ 231 MB after the COOP change) | `csv-chunk-2026-12-06/`, `coop-removal-2026-12-09/` |
| ADR-0006 amendment 4a (COOP removed), Deploy header checks corrected | Merged; not yet deployed | ADR-0006 §4a, `deploy-header-check-2026-12-08/` |
| WebKit navigation stall isolated to COOP (reproduction; monitored in CI) | Open as monitoring only | `webkit-goto-2026-12-08/` |
| NEL: `_headers` detach does not remove it on the tested preview host | Investigation closed by the owner; the evidence note is in PR #42 and **is not on `main` until #42 is merged** | `nel-preview-test-2026-12-09/` (PR #42, pending) |
| Accessibility in CI (axe 0, Lighthouse), phone sheet and 44 px target fixes, scene geometry, CSV hold | Done in CI and emulation; no real phone yet | roadmap WA-6 status |

## B. Genuine release blockers

Each is needed before the public release, on the owner's own criteria (WA-6 acceptance, G3, the owner's NEL and Safari conditions).

**B1. Host and NEL (owner's release requirement)**

1. Custom domain chosen and configured on a Cloudflare zone (owner; purchase and DNS are the owner's, not mine). Brought forward by the owner's decision so WA-7 can run with NEL disabled.
2. NEL disabled on the custom domain through the documented zone setting, **verified by capturing the served headers** (no `nel`, no `report-to`). Not run. The support opt-out is a **proposed** fallback, not a decision (`nel-assessment-2026-12-09/`).
3. Production `workers.dev` address disabled (`workers_dev: false`) after the custom domain is operational and verified. **Preview URLs are not assumed to keep working**: whether an explicit `preview_urls: true` works with `workers_dev: false` is **not established**. This is a change to the hosting design, so it needs an **ADR-0006 revision with the owner's approval** (the decision names a Version URL per pull request and the Deploy workflow's PR job uses it), plus a PR re-pointing `deploy.yml`, `docs/deploy.md`, the Lighthouse and header-check steps and the RC procedure at the custom domain or removing them, with the owner's approval of the changed Deploy workflow. It must not take effect while owner-operated B2 runs still depend on the preview host (or those runs move to the custom domain). I can prepare both once the domain name is known.
4. Header parity on the deployed host: COOP absent (including any COOP Cloudflare might add), the other ADR-0006 §4 headers present, no cookies. Not run; needs the owner's deployment.

**B2. WA-6 device and browser validation (owner-operated; `device-validation.md`)**

| # | Item | State |
|---|---|---|
| B2.1 | Release candidate frozen: the commit on `main` after the approved WA-6 PRs, CI green on exactly it; hash recorded | open (owner merges; the RC preview upload is on hold until the open product decisions are settled) |
| B2.2 | Class A (the Mac): automated hardware run on the RC, Lighthouse on the RC | not run on a release candidate |
| B2.3 | Classes B, C, D: measure (a laptop, a phone, an Android), or approve an exception: EX-1 (no class B), EX-2 (no class C; **not recommended**), EX-3 (no class D). The owner decides each by naming its ID | open (no device runs yet) |
| B2.4 | Stock Safari on macOS **and** on iPhone: the approved 50-load compatibility check, plus the stock-browser journeys J1–J6 and J8 and the CSV check (`device-validation.md` §5). **No exception** (EX-5 unapproved) | not run |
| B2.5 | Stock Firefox, Chrome and Edge as installed (WA-N4); Firefox 3D needs WebGL 2 (verified only with Playwright's Firefox on a GPU) | not run |
| B2.6 | Screen readers (WA-A10): VoiceOver with Safari on macOS and iOS; NVDA with Firefox and with Chrome on Windows. EX-4 (no Windows machine) is an owner decision; borrowing a machine is preferable | not run |
| B2.7 | Layout and touch (L1–L8 on the devices each row names; L1 is desktop), M8 memory on each device, J7 (≥ 30 fps on class C) | not run |
| B2.8 | Exceptions decided and recorded: EX-1 to EX-6, EX-8, EX-10, and EX-9's remaining device measurement (an exception is never "passed"; named in the release notes and "Known limits") | open |
| B2.9 | (added 2026-12-10, owner-approved) Manual accessibility check of the Methodology page (`/methodology.html`) in stock Firefox on the RC: Developer Tools → Accessibility → "Check for issues: All issues" reports none (or each is recorded); Tab reaches every link in order with visible focus; headings and the "Privacy and hosting" section are listed in the accessibility tree. Needed because axe crashes Playwright's Firefox on this page (`../wa5-firefox-axe-crash.md`) | not run |

**Interim NEL deviation for B2 (owner-approved 2026-12-09; EX-11 in `device-validation.md` §7):** owner-operated WA-6 device and browser validation only, on `workers.dev` or Version URL hosts that still serve NEL; **expires at the public release**; no third-party participant on such a host; record the host on every run; not compliance, only a bounded deviation.

**B3. WA-7 usability test (`../wa7/usability-protocol.md`, PR #28)**

1. The owner has answered the eight protocol decisions (2026-12-09; protocol §11). **Proposal §15 governs where it differs, and the reconciliation must be completed before PR #28 merges**; §15 is not in this repository, so the owner provides it and the differences are recorded in the protocol.
2. The frozen release candidate is deployed, unannounced, to the custom domain (approved in principle; **the deployment itself needs the owner's separate authorization once the candidate is frozen and CI passes**), with the headers captured and NEL absent **before each session**; a failed capture postpones that session.
3. Five participants recruited by the owner; no audio or video recording (anonymized participant-ID notes); no separate phone session; dry run with the owner as participant; five sessions; findings rated; the report `docs/validation/usability-alpha.md` written from the template.
4. **G3:** every critical and high finding fixed and re-checked (protocol §8, approved wording: the owner's check of the fixed task on the rebuilt candidate, plus one new participant for any fix to a critical finding or to a finding about how people read an evidence label), or accepted by the owner in writing.
5. **A fix after the sessions produces a new build.** The final build to be released needs, at minimum, the Safari 50-load check on it (B2.4: it is "against the build to be released") and header parity (B1.4), plus CI green on that exact commit; whether anything else from B2 must be repeated is an **owner decision**, recorded before the tag.

**B4. Release (WA-8) quality steps the owner needs before authorizing the tag**

0. The roadmap's WA-8 "release-quality checklist (proposal §18)" is not in this repository, like §15 for WA-7: the owner reconciles it with this list.

1. `/orbital-release-check` reports Go (I run it; the Go/No-Go decision and everything below are the owner's).
2. Release notes and the methodology "Known limits" name every approved exception and the unmeasured items (Safari and Firefox memory, classes not measured).
3. Production deployment, `web-v0.1.0` tag and release: the owner's explicit authorization, after WA-7 and G3.

## C. Can be deferred until after Web Alpha (proposal; owner to confirm)

| Item | Why it can wait |
|---|---|
| Replacement preview mechanism for `workers.dev` Version URLs; further NEL experiments (production `workers.dev`, previews with the flags changed) | Owner decision 2026-12-09: no more uploads unless essential; the release does not depend on them |
| Reporting-pipeline checks (whether any NEL report is ever sent) | Not needed once NEL is off on the public domain |
| Altitude-strip rebuild optimization (heap investigation) | Budget met without it |
| Memory measurements on Safari, Firefox, and slower devices beyond what B2 requires | Recorded as "not run" in the notes; part of B2.3 where a device is measured |
| Medium and low usability findings | Go to `BACKLOG.md` (protocol §8) |
| Monitoring the WebKit stall upstream (bug 327297); reinstating COOP or COEP | Reinstatement and re-evaluation follow the triggers in ADR-0006 §4a (including a stable WebKit that does not stall, and a recurrence after removal); not paraphrased here |
| Playwright upgrade past 1.65.1 | Stable version retained by the owner's decision |
| 60 s demo recording and PROJECT_INDEX update (WA-8) | Owner's ruling 2026-12-09: the demo video is required **before the LinkedIn announcement**, not before the tag; PROJECT_INDEX can follow the release |

## D. Final execution sequence (shortest responsible path; updated 2026-12-09 after the owner's WA-7 decisions)

**Superseded 2026-12-10 by Amendment A2: the table and the fallback paragraph below describe the custom-domain route, which is not pursued (kept as history).** The current order, from `nel-amendment-2026-12-10.md` §4: (1) owner provides proposal §15; differences are recorded in PR #28; owner reviews and merges it; (2) freeze the release candidate (commit on `main`, CI green on exactly it, hash recorded); (3) owner **authorizes** and runs the Version URL upload (`docs/deploy.md`, "Release-candidate preview"); (4) header and body capture on that URL (COOP absent, other ADR-0006 §4 headers present, observed `nel` value, no cookie, no injected script, no unexpected third-party request); (5) B2 on that URL, including B2.9; (6) exceptions decided and WA-6 acceptance recorded; (7) WA-7 dry run and five sessions, capture before each (protocol §9); (8) G3: fixes, re-freeze and re-upload with a new authorization, protocol §8 re-check, Safari 50-load check and capture on the final build, B3.5 decision recorded; (9) `/orbital-release-check`; owner decides and authorizes the production deployment, then a production capture, the tag, the demo video before LinkedIn, PROJECT_INDEX after.

Deployment stays disabled until the owner authorizes it, step by step. "Me" is Claude; everything outside a draft PR or a note is the owner's.

| # | Who | Step | Gate or output |
|---|---|---|---|
| 1 | Owner | Provide proposal §15 | Unblocks the reconciliation |
| 2 | Me | Record each difference between §15 and the protocol, and its resolution, in PR #28 | Reconciliation complete; **then** the owner reviews and merges #28 |
| 3 | Owner | Choose the name; buy the domain; make it an Active Cloudflare zone; turn NEL off on the zone; attach it to `orbital-web` (this makes the hostname serve the **current production deployment**, which still sends COOP, not a release candidate); verify with `curl` (`../../custom-domain-setup.md`) | `curl` output with no `nel`, no `report-to`; send it to me |
| 4 | Me | From the verified hostname: the ADR-0006 revision (custom domain, production host, `workers.dev` disabled) and one draft PR re-pointing the Deploy workflow and docs, declaring the route, **and setting `"workers_dev": false`**, so that the frozen candidate in step 5 already contains it and no later commit changes the tested build. It takes effect only with the deployment at step 6. After it merges, the EX-11 `workers.dev` fallback (a Version URL) is no longer available. Both are for the owner's approval | Owner approves and merges |
| 5 | Owner | Merge the approved WA-6 pull requests; freeze the release candidate (commit on `main`, CI green on exactly it; record the hash) | RC hash |
| 6 | Owner | **Authorize** the deployment of the frozen candidate to the custom domain (separate, explicit) | The frozen candidate replaces the step-3 deployment on the custom domain; live, unannounced |
| 7 | Owner (me: evidence) | Capture headers on the custom domain: COOP absent, the other ADR-0006 headers present, NEL absent, no cookies | Dated note |
| 8 | Owner | Run B2 on that host: class A automated runs, classes B to D (or exceptions), stock Safari macOS and iPhone (the 50-load check), Firefox, Chrome, Edge, screen readers, layout and touch. NEL is off there, so EX-11 is not needed and no further `workers.dev` upload is expected | Results under `docs/validation/wa6/devices/` |
| 9 | Owner | Decide the exceptions; record WA-6 acceptance (or approve the remaining exceptions in writing) | **Entry condition for WA-7** |
| 10 | Owner | Dry run of the session script with the owner as participant, on the same host; then five WA-7 sessions: headers verified before each; a failed capture (cannot be made, or `nel` or `report-to` present) postpones the session | `usability-alpha.md` |
| 11 | Owner + me | G3: fixes; **freeze the rebuilt candidate** (hash recorded, CI green on that exact commit) before the redeployment is authorized (each production deployment separately); the G3 re-check per protocol §8 (the owner's check of the fixed task, plus one new participant, recruited in addition to the five, for a fix to a critical finding or an evidence-label finding), under the §9 conditions (custom domain, headers checked before the session, no recording); re-run the Safari 50-load check and the header capture on the final build; **the owner records what else from B2 is repeated (B3.5) before the tag** | G3 decision |
| 12 | Me, then owner | `/orbital-release-check` Go/No-Go; owner decides; release notes name every exception and the unmeasured items; `workers_dev: false` is already in the frozen build (step 4); owner authorizes the tag and release | `web-v0.1.0` |
| 13 | Owner | The 60 s demo video, **before the LinkedIn announcement** (not a tag blocker); PROJECT_INDEX after the release | |

**No `workers.dev` fallback exists after the step-4 PR merges** (`workers_dev: false` is in the frozen candidate). If the owner wants EX-11's `workers.dev` fallback for owner-operated runs (it expires at the public release and never covers a participant), that must be decided **before** step 4 merges, by leaving `workers_dev: false` out of the candidate and making it a later, separately authorized commit with the B3.5 re-checks.
