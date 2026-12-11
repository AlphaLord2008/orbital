# WA-7 usability test protocol

**Status:** reconciled with proposal §15 on 2026-12-10 (§11); for the owner's review. Nothing here has run. The report is `docs/validation/usability-alpha.md`, written after the sessions.

**Governing order:** proposal §15, except where a later decision the owner explicitly approved supersedes it (§11.2).

**Purpose:** internal product usability and development (owner, 2026-12-01). It is not academic research and no later academic publication is assumed.

## 1. Gate

Passing means **G3**: every *critical* or *high* finding is fixed and re-checked, or explicitly accepted by the owner. This is a qualitative test of five people; it finds problems, it does not estimate rates.

## 2. What is tested

- The **frozen release candidate** (one commit SHA, recorded in the report), served from its **Version URL** on the free `workers.dev` hosting (Amendment A2, `requirements-web-alpha.md` §6.5). Each upload needs the owner's explicit authorization (`docs/deploy.md`, "Release-candidate preview"). No production deployment is needed.
- A desktop or laptop browser; the device and browser are recorded. No separate phone session: mobile testing is WA-6.
- No code changes between sessions. Findings are fixed after the fifth session, then re-checked.

## 3. Participants

**Five** external participants, recruited by the owner, **none of whom has seen the project during development**: two students, one educator or teaching assistant, one engineer or recruiter, one space enthusiast.

**Plus one pilot** (ID P0) before the first session, to check the script and the setup. The pilot is not one of the five and its results are not counted. No approved text says who the pilot is; the owner chooses.

Sessions are in person or by video call. Recorded per person: ID (P1–P5), role, device and browser. **No names, emails or other identifying details enter the repository.** Consent is verbal and noted by ID. **No audio or video recording**; the moderator and note-taker write anonymized notes.

## 4. Session (30–40 minutes, moderated think-aloud)

| Minute | Step |
|---|---|
| 0–4 | Welcome and consent (script below). |
| 4–6 | Background: orbital-mechanics familiarity; use of simulators. |
| 6–30 | Tasks T1–T5 in order. |
| 30–34 | System Usability Scale (§7). |
| 34–40 | Three open questions (§7), then thanks. |

**Consent script (read aloud):** "We are testing the software, not you. Please think aloud. I won't explain the interface. Nothing is recorded: I take notes under a number, not your name. You can stop at any time. The site is hosted on Cloudflare's free service, which may make Chrome or Edge send a short technical report to Cloudflare if a request fails; it can include the address requested, which can contain your scenario settings, and it reveals your network address. ORBITAL sets no cookies and has no analytics or tracking. If you prefer, use Firefox or Safari, which to our knowledge don't send these reports, and a private window. Are you happy to continue?"

Moderator rules: say nothing about how the interface works; answer questions with "what do you think?"; after 60 seconds without progress offer one neutral nudge ("what would you try?") and record **assisted**; after 3 minutes record **not completed** and move on. Never hint at evidence-tier labels before T3's probe.

## 5. Tasks (from J1–J5)

Prompts are read aloud and never name controls. "Done when" is what the note-taker observes.

| Task | Journey | Participant prompt | Done when (observed) |
|---|---|---|---|
| **T1** First look | J1 | "Open this link. Tell me what you see and what you think this is." Then: "Where would you go to find out how it works?" | Describes a spacecraft orbiting Earth; opens the methodology page without help. |
| **T2** Change the orbit | J2 | "Make the satellite orbit higher, and tell me what happens to the time one lap takes. Then find the orbit that keeps pace with Earth's rotation." | Changes altitude; reads the period; reaches the geostationary preset or altitude; says the period matches the time Earth takes to turn once (a sidereal day, about 23 h 56 min). |
| **T3** Trust | J4 | "Start from the ISS orbit. Make the simulation less precise, in whatever way you can find, and see what changes. Now tell me how much you would trust these numbers, and why." | Finds the step-size control; reads the evidence label and measured error; says in their own words what the label does or does not promise. |
| **T4** Break it | J3, J6 | "Make the orbit slightly more oval. Then try to make the satellite hit the ground. Then try to make it leave Earth for good. Then try to type something that doesn't make sense." | Reaches an impact and an escape result; makes an invalid entry; reports what the app said and that the previous orbit stayed. |
| **T5** Share | J5 | "You're teaching a class. Send a colleague exactly what you have on screen, and get ready to show it to a room." | Copies the link; finds presentation mode; (moderator opens the link) the colleague's view matches. |

J6 (invalid input) is added to T4 although the roadmap names J1–J5. **Decided (owner, 2026-12-09): retained.**

## 6. What is recorded

Per task and participant: **completed / assisted / not completed**; time; hesitations and errors (including wrong turns); **questions asked**; exact quotes at points of confusion. Per participant: probe answers, SUS answers, answers to the three open questions. Everything is written against the participant ID.

**Comprehension probes (the honesty rule is part of usability):**
1. After T3: "Does this screen say the result is accurate? How do you know?" Correct: a *Tested condition* states a measured error for that case; an *Unvalidated* result makes no accuracy claim.
2. After T4: "Was the first orbit still there? Was the new one a real result?" Correct: invalid input never replaces the valid run.
3. After T2: "Is that period a measured value or a formula?" Correct: it is labelled *exact* or *run*, and they can say which.
A wrong answer to a probe is a finding even if the task was completed.

## 7. After the tasks

**System Usability Scale** (each 1 = strongly disagree to 5 = strongly agree):

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Score per participant: (sum of odd items − 5) + (25 − sum of even items), times 2.5. Reported per participant; §15 sets no pass threshold.

**Three open questions:** (1) What was the most confusing moment? (2) What did you expect to find that was missing? (3) Would you use this to teach or learn, and what would stop you?

## 8. Severity and decisions

| Rating | Meaning | Example |
|---|---|---|
| **Critical** | Blocks a task for most participants, or makes people believe a result is validated or accurate when it is not. | Cannot find the evidence label; reads *Unvalidated* as "correct". |
| **High** | Blocks or seriously slows a task for at least two participants, or one participant misreads a claim. | Two cannot find the step-size control. |
| **Medium** | Causes hesitation or a wrong turn; recovered unaided. | |
| **Low** | Cosmetic, or a preference. | |

Each finding is recorded with the observation behind it. Rated by the moderator, confirmed by the owner. **G3:** every critical and high finding is fixed and re-checked, or explicitly accepted by the owner in writing. Re-check (owner, 2026-12-09): the owner's check of the fixed task on the rebuilt candidate, **plus one new participant** for any fix to a critical finding or to a finding about how people read an evidence label. Medium and low go to `BACKLOG.md`.

## 9. Entry and exit

**Entry:**
- WA-6 accepted, or its remaining exceptions approved by the owner in writing.
- Release candidate frozen (CI green on that exact commit) and uploaded as a Version URL with the owner's authorization.
- Five participants and the pilot arranged; pilot done on the same URL.
- **Before each session**, the header, body and network check of [`../wa6/device-guide.md`](../wa6/device-guide.md) §2 passes. If it cannot be made or any item fails, **the session is postponed**.

**Exit:** five sessions done; report written; findings rated; G3 decided by the owner. Release stays after G3 and the owner's explicit approval.

## 10. Report template (`docs/validation/usability-alpha.md`)

Release-candidate SHA, URL and version ID; per session: date, in person or video, time and result of the pre-session check (the `nel` value observed; no cookie, injected script or unexpected third-party request); participants (ID, role, device, browser); task table (task × participant); probe results; SUS per participant; answers to the open questions; findings (ID, rating, task, observation, quote, proposed fix, status); changes and re-check results; owner's decision on G3. Facts only.

## 11. Decisions and reconciliation

### 11.1 Proposal §15, WA-7 usability protocol (verbatim)

> - **Participants (5):** two students, one educator or TA, one engineer or recruiter, one space enthusiast. None of them has seen the project during development.
> - **Session:** 30–40 minutes, moderated think-aloud, in person or by video call. Tasks are J1–J5 phrased as goals (“find out how long a GEO orbit takes”), never as instructions.
> - **Measured:** task completion, time, hesitations and errors, questions asked; then the 10-item System Usability Scale and three open questions.
> - **Consent and privacy:** verbal consent; no recording without permission; notes use P1–P5 with no personal data kept.
> - **Output:** findings rated critical, high, medium or low, with the observation behind each. Critical and high findings are fixed and re-checked with at least one participant; the rest go to BACKLOG.md.

Accepted when (§15, WA-7 row): five sessions done; every finding rated by severity; every critical or high finding fixed and re-checked, or explicitly accepted (**G3**).

**Owner's statements of 2026-12-01** (given in the owner's claude.ai chat; quoted from the owner's paste of 2026-12-10):

> 2. Sessions: Allow both remote and in-person participants.
> 3. Recording: Notes only by default. Any recording requires separate, explicit consent.
> 4. Research purpose: Internal product usability and development for now. Do not represent this as academic research or assume that future academic publication is automatically permitted.
> 5. Retain five participants plus one pilot.

### 11.2 Differences from the 2026-12-06 draft and §15, and their resolution

| # | Topic | Difference | Resolution |
|---|---|---|---|
| R1 | Participant mix | Draft suggested two students, one educator, one general technical user, one assistive-technology user | **§15** mix. Assistive-technology coverage stays with WA-6 screen-reader checks |
| R2 | Prior exposure | Draft: has not used ORBITAL; §15: has not seen the project during development | **§15** |
| R3 | Pilot | §15: none; draft: owner dry run | **One pilot** besides the five (owner, 2026-12-01 and 2026-12-10); who it is stays the owner's choice |
| R4 | Session length | Draft: about 45 minutes | **§15**: 30–40 minutes |
| R5 | Session mode | Draft: not stated | **§15** and owner 2026-12-01: in person or video call |
| R6 | Questionnaire | Draft: three debrief questions only | **§15**: SUS and three open questions. §15 gives no question wording; the draft's three are used |
| R7 | Measures | Draft lacked "questions asked" and "hesitations" by name | **§15** |
| R8 | Recording | §15: none without permission; owner 2026-12-01: only with separate consent | **No audio or video** (owner, 2026-12-09, decision 4) |
| R9 | Journeys | §15: J1–J5; draft adds J6 | **J6 retained** (decision 5) |
| R10 | Re-check | §15: critical and high fixes re-checked with at least one participant | **Decision 3 (2026-12-09) supersedes**: a new participant only for critical or evidence-label fixes; other high fixes are re-checked by the owner. This is narrower than §15 |
| R11 | Host | §15: silent | Version URL (Amendment A2) |
| R12 | Phone | §15: silent | No phone session (decision 2) |
| R13 | Task wording, moderator limits, probes, severity definitions, report template | §15: not specified beyond "goals, never instructions" and four rating names | Draft text kept; consistent with §15 |

### 11.3 Owner's decisions of 2026-12-09

| # | Decision | Answer |
|---|---|---|
| 1 | Participants | Five, recruited by the owner |
| 2 | Phone session | None; mobile testing stays in WA-6 |
| 3 | G3 re-check rule | Approved: the owner's check of the fixed task on the rebuilt candidate, **plus** one new participant for any fix to a critical finding or to a finding about how people read an evidence label (§8) |
| 4 | Recording | No audio or video; anonymized participant-ID notes |
| 5 | J6 in T4 | Retained |
| 6 | Which document governs | Proposal §15 governs where it differs; **reconciliation must be completed before this PR merges** |
| 7 | Serving the candidate on the custom domain | Approved in principle: an unannounced pre-release deployment; the actual deployment needs the owner's separate authorization after the candidate is frozen and CI passes. **Superseded 2026-12-10 (A2): no custom domain; the candidate is served from its Version URL (upload needs the owner's explicit authorization); no production deployment before release.** |
| 8 | Failed header capture | Postpone the session; verify the headers before each session. **A2 (2026-12-10): stands; the pass condition is now §9 Entry (observed `nel` value, no cookie, no injected script, no unexpected third-party request) instead of "`nel` absent".** |

## Appendix: text superseded by Amendment A2 (kept)

**§2:** **Superseded 2026-12-10 by A2 (original text kept):** "The **frozen release candidate** (one commit SHA, recorded in the report), served from a host that **does not serve Network Error Logging**: the owner's custom domain once it is operational and its served headers show no `nel` and no `report-to` (owner decision, 2026-12-09: no third-party participant is exposed to a NEL-serving host; `../wa6/nel-preview-test-2026-12-09/`, `../wa6/nel-hosts-2026-12-09/`). **Not** a `workers.dev` host or a Version URL: those may serve NEL (observed on the production `workers.dev` host and on one preview host, and not established for the others) and the interim deviation for them covers owner-operated WA-6 validation only (`../wa6/device-validation.md` §7, EX-11). **Decided (owner, 2026-12-09, decision 7):** the frozen candidate is deployed to the custom domain as an unannounced pre-release deployment, approved in principle; the **deployment itself still needs the owner's separate authorization** after the candidate is frozen and CI passes. The earlier wording 'production is not touched' therefore no longer holds."

**§9:** **Superseded 2026-12-10 by A2 (original text kept):** "WA-6 acceptance recorded (or its remaining exceptions explicitly approved by the owner); release candidate frozen and served, with the owner's explicit authorization, on the custom domain; **the served headers captured on that host before each session and showing no `nel` and no `report-to`** (a header capture, not an assumption; the capture file is kept outside the repository unless reviewed for sensitive content); participants recruited; a dry run of the session script with the owner as participant, on the same host. If the capture fails (it cannot be made, or it shows `nel` or `report-to`), **the session is postponed** (owner decision, 2026-12-09); no session with a participant takes place on a host that serves NEL. The actual deployment of the candidate to the custom domain needs the owner's separate authorization after the candidate is frozen and CI passes."
