# WA-7 usability test protocol (draft for the owner's approval)

**Status:** draft, 2026-12-06; updated 2026-12-10 for Amendment A2 (no custom domain; Version URL; NEL disclosed; §2, §4, §9, §10, §11 rows 7 and 8) and 2026-12-09 for the owner's NEL and host decisions and for the owner's answers to the eight decisions (§11); **not yet reconciled with proposal §15, which the owner requires before this PR merges**. Nothing here has run. Derived from `docs/roadmap-web-alpha.md` (WA-7, G3) and `docs/requirements-web-alpha.md` §9 (J1–J5). The owner's existing proposal (§15, held in the Claude Desktop project) was **not available to this draft**; the items marked **[reconcile]** are the ones to check against it, **but the whole protocol (session length, moderator rules, probes, severity definitions) is this draft's own and is subject to reconciliation**. The report is `docs/validation/usability-alpha.md`, written after the sessions.

## 1. Purpose and gate

Find out whether people from the intended audience can complete the first-use journeys on the release candidate, and whether they understand what the numbers do and do not claim. Passing means **G3**: every *critical* or *high* finding is fixed and re-checked, or explicitly accepted by the owner. This is a qualitative test of five people; it finds problems, it does not estimate rates.

## 2. What is tested

- The **frozen release candidate** (one commit SHA, recorded in the report), served from its **Version URL** on the free `workers.dev` hosting (owner decision 2026-12-10, Amendment A2, `requirements-web-alpha.md` §6.5: no custom domain; the exception for Cloudflare-managed Network Error Logging is disclosed on the Methodology page). The candidate is frozen only after the A2 pull request merges, so it carries the disclosure. Uploading the Version needs the owner's explicit authorization (`docs/deploy.md`, "Release-candidate preview"); no production deployment is needed for the sessions. **Superseded 2026-12-10 by A2 (original text kept):** "The **frozen release candidate** (one commit SHA, recorded in the report), served from a host that **does not serve Network Error Logging**: the owner's custom domain once it is operational and its served headers show no `nel` and no `report-to` (owner decision, 2026-12-09: no third-party participant is exposed to a NEL-serving host; `../wa6/nel-preview-test-2026-12-09/`, `../wa6/nel-hosts-2026-12-09/`). **Not** a `workers.dev` host or a Version URL: those may serve NEL (observed on the production `workers.dev` host and on one preview host, and not established for the others) and the interim deviation for them covers owner-operated WA-6 validation only (`../wa6/device-validation.md` §7, EX-11). **Decided (owner, 2026-12-09, decision 7):** the frozen candidate is deployed to the custom domain as an unannounced pre-release deployment, approved in principle; the **deployment itself still needs the owner's separate authorization** after the candidate is frozen and CI passes. The earlier wording 'production is not touched' therefore no longer holds."
- Desktop browser on a laptop, class A or better. **Decided (owner, 2026-12-09): no separate phone usability session**; mobile testing stays in physical-device validation (`../wa6/device-validation.md`).
- No code changes between sessions. Findings are fixed after the fifth session, then re-checked.

## 3. Participants

**Five** participants, recruited by the owner (decided 2026-12-09). **[reconcile with §15]** Suggested mix, each of whom has not used ORBITAL: two students or self-taught learners of orbital mechanics; one educator or tutor (J5); one general technical user with no orbital-mechanics background; one who uses assistive technology or keyboard only, if one can be found (not a substitute for the VoiceOver and NVDA checks).

Recorded per person: an anonymous ID (P1–P5), role, device and browser. **No names, emails or other identifying details enter the repository**; consent is verbal at the start and noted by ID. **No audio or video recording of participants** (owner decision, 2026-12-09): the moderator and note-taker write anonymized notes by participant ID.

## 4. Session (about 45 minutes, one moderator, one note-taker if available)

| Minute | Step |
|---|---|
| 0–5 | Welcome and consent. "We are testing the software, not you." Think aloud. Moderator will not explain the interface. **Disclosure (A2), said in one sentence:** the site is hosted on Cloudflare's free service, which may make Chrome or Edge send a short technical report to Cloudflare if a request fails (it can include the address requested, which can contain your scenario settings, and it reveals your network address); ORBITAL sets no cookies and has no analytics or tracking. A participant who prefers may use Firefox or Safari, which to our knowledge do not send these reports. |
| 5–8 | Background questions (orbital-mechanics familiarity; whether they have used simulators). |
| 8–38 | Tasks T1–T5, in order, think-aloud. |
| 38–45 | Debrief: three questions (§7), then thanks. |

Moderator rules: say nothing about how the interface works; answer "what do you think?"; after 60 seconds of no progress on a task, offer one neutral nudge ("what would you try?"), then record **assisted**; after 3 minutes, record **not completed** and move on. Never hint at evidence-tier labels before T3's probe.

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

Per task and participant: **completed / assisted / not completed**; time to finish (stopwatch, not a target); wrong turns; confusion points and exact quotes; where on the screen they looked (written in the notes). Per participant: answers to the comprehension probes. Everything is written against the participant ID and the task.

**Comprehension probes (the honesty rule is part of usability):**
1. After T3: "Does this screen say the result is accurate? How do you know?" Correct: a *Tested condition* states a measured error for that case; an *Unvalidated* result makes no accuracy claim.
2. After T4: "Was the first orbit still there? Was the new one a real result?" Correct: invalid input never replaces the valid run.
3. After T2: "Is that period a measured value or a formula?" Correct: it is labelled *exact* or *run*, and they can say which.
A wrong answer to a probe is a finding even if the task was completed.

## 7. Debrief questions

1. What was the most confusing moment? 2. What did you expect to find that was missing? 3. Would you use this to teach or learn, and what would stop you?

## 8. Severity and decisions

| Rating | Meaning | Example |
|---|---|---|
| **Critical** | Blocks a task for most participants, or makes people believe a result is validated or accurate when it is not. | Cannot find the evidence label; reads *Unvalidated* as "correct". |
| **High** | Blocks or seriously slows a task for at least two participants, or one participant misreads a claim. | Two cannot find the step-size control. |
| **Medium** | Causes hesitation or a wrong turn; recovered unaided. | |
| **Low** | Cosmetic, or a preference. | |

Rated by the moderator, then confirmed by the owner. **G3:** every critical and high finding is fixed and re-checked as **approved by the owner on 2026-12-09**: the owner's check of the fixed task on the rebuilt candidate, plus **one new participant** for any fix to a critical finding or to a finding about how people read an evidence label; or the owner accepts it in writing in the report. Medium and low go to `BACKLOG.md`.

## 9. Entry and exit

**Entry (A2, 2026-12-10):** WA-6 acceptance recorded (or its remaining exceptions explicitly approved by the owner); the A2 pull request merged and the release candidate frozen (CI green on that exact commit) and uploaded as a Version URL with the owner's explicit authorization; **before each session, a header and body capture on that Version URL** passing: the `nel` value as observed (`success_fraction` 0.0, Cloudflare collector; any other value stops the session until the owner decides), no `set-cookie`, no application-set `report-to` or `reporting-endpoints`, no injected script in the body, and in a browser network capture no request to another origin other than the Cloudflare NEL collector (the capture file is kept outside the repository unless reviewed for sensitive content); participants recruited; a dry run with the owner as participant on the same URL. If the capture fails (it cannot be made, or any check fails), **the session is postponed** (decision 8). **Superseded 2026-12-10 by A2 (original text kept):** "WA-6 acceptance recorded (or its remaining exceptions explicitly approved by the owner); release candidate frozen and served, with the owner's explicit authorization, on the custom domain; **the served headers captured on that host before each session and showing no `nel` and no `report-to`** (a header capture, not an assumption; the capture file is kept outside the repository unless reviewed for sensitive content); participants recruited; a dry run of the session script with the owner as participant, on the same host. If the capture fails (it cannot be made, or it shows `nel` or `report-to`), **the session is postponed** (owner decision, 2026-12-09); no session with a participant takes place on a host that serves NEL. The actual deployment of the candidate to the custom domain needs the owner's separate authorization after the candidate is frozen and CI passes."

**Exit:** five sessions done; the report written from the template below; findings rated; G3 decided by the owner. Release stays after G3 and the owner's explicit approval.

## 10. Report template (`docs/validation/usability-alpha.md`)

Release-candidate SHA, the host and the date; **per session: the date and time of the header and body capture and its result (the `nel` value observed; no cookie, no injected script, no unexpected third-party request) (A2; earlier template: `nel` absent, `report-to` absent)**; participants (ID, role, device); task outcomes (table: task × participant); probe results; findings (ID, rating, task, evidence, quote, proposed fix, status); changes made and re-check results; owner decision on G3. Facts only: what was observed, not inferred.

## 11. Owner's decisions (2026-12-09)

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

**Precedence:** §15 governs where it differs from this draft. Where §15 would conflict with one of the owner's explicit answers above (any of 1 to 8), the owner rules and the resolution is recorded in the reconciliation. **Open:** the reconciliation with §15 (this repository does not hold it): participant mix and recruiting detail, task wording, session length (45 min) and moderator rules (60 s nudge, 3 min limit), probes, severity definitions, report template. The owner provides §15; I then record each difference and its resolution here before the PR is merged.
