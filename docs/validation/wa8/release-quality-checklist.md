# WA-8 release-quality checklist

Proposal §18 (transcribed from the owner's paste of 2026-12-10; §18 is not otherwise in this repository), with later approved amendments and exceptions applied. "WA-8 is done when every box is ticked with linked evidence: a CI run, a report or a recording. The v0.1 rule applies: a box ticked on a test that was not run is a defect." (§18). Item text is §18's, verbatim; the second column applies the changes. **No box is ticked yet: none has been evidenced on a release candidate.** State as of 2026-12-10.

## Before the freeze

Changes to the repository that the release needs, so they must merge before the release candidate is frozen (or be waived by the owner in writing):

1. `pnpm audit`: one critical and two high advisories, all `cross-spawn` 7.0.6 reached through the lint tooling, titled as Windows command or argument injection; `pnpm audit --prod` reports none. Output with advisory IDs: [`pnpm-audit-2026-12-10.txt`](pnpm-audit-2026-12-10.txt).
2. Malformed-URL fuzz test: only example-based rejection tests exist (`web/apps/web/src/sim/url.test.ts`).
3. Production deployment only by explicit authorization (the workflow still deploys on push to `main`; the workflow is disabled).
4. `THIRD_PARTY_NOTICES.md`: missing.
5. README: no live link, screenshot, web architecture summary or conformance explanation.

**Update 2026-12-11 (the pre-freeze pull request; the list above is the state before it, and nothing below is on `main` until it merges).** All five are addressed there: (1) `cross-spawn` pinned to 7.1.1, so the critical and high advisories are gone, one low and one moderate remain in dev tooling, and `--prod` is clean ([`pnpm-audit-2026-12-11.txt`](pnpm-audit-2026-12-11.txt)); (2) deterministic fuzz test `url.fuzz.test.ts` (fixed seed, 4000 queries); (3) the workflow no longer deploys on push to `main`, a manual run needs an exact commit on `main`, and the workflow itself has not been run (it is disabled), so its behaviour is checked by review, by CI's privacy guard and by local runs of its comparison logic only; (4) `THIRD_PARTY_NOTICES.md`; (5) README status, screenshot, architecture and conformance, with no live link because nothing is released. The "fails today" and "no such test" rows below stay as written until the merge and a green CI run on the release commit.

## Correctness

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Python suite green on 3.11 and 3.12: 166 v0.1.0 tests unmodified, v0.1.1 cases V0, P1, E1, X1, I1, P2 passing; v0.1.1 tagged; v0.1.0 tag unmoved | — | CI run on the release commit; both tags exist; "unmoved" to check |
| [ ] Fixtures fresh (regeneration produces no diff) | — | CI |
| [ ] Conformance C1–C8 green in Node, Chromium, Firefox, WebKit; worst-case deviations recorded in the conformance report | — | CI; confirm the report is current |
| [ ] Ported T1–T12 green; mutation table re-run, every mutation caught | — | CI |
| [ ] On-screen values equal fixture values in J2–J4 | — | link the tests at the release check |
| [ ] Evidence tier correct for every preset, and Unvalidated after a one-step nudge away from each | — | link the tests at the release check |

## Performance

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Every section 10 budget measured on device classes A–D, including large runs and the responsiveness invariant, with numbers in the release notes | Budgets are requirements §6. EX-7 approved; EX-1 to EX-3, EX-8, EX-10 undecided; an unmeasured class is named, never "passed" | device guide §4, §5: **not run** |
| [ ] Lighthouse ≥ 90 performance on the production URL | **Replaced by A1** (§6.4): FCP ≤ 1.8 s, LCP ≤ 2.5 s, CLS ≤ 0.1, accessibility 100; the score is a recorded warning | on the production URL after deployment |

## Accessibility

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] axe: zero violations in J1–J7 | Methodology page: no axe on Firefox (owner-approved 2026-12-10); manual check B2.9 | CI; B2.9 **not run** |
| [ ] Keyboard-only run of J2–J6 recorded | — | guide §6: **not run** |
| [ ] VoiceOver and NVDA passes recorded; issues fixed or listed as known limitations | EX-4 if no Windows machine | guide §7: **not run** |
| [ ] Reduced-motion and 200% zoom checked | — | guide §8 L1, L5: **not run** |

## Compatibility

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Manual pass on real Safari (macOS and iOS), Chrome, Firefox and Edge | ADR-0006 4a: the Safari 50-load check on macOS and iPhone, no exception | guide §6: **not run** |
| [ ] WebGL-unavailable path shows the 2D fallback or a clear message | — | CI test; confirm in the stock-browser pass |

## Security and privacy

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Security headers verified on production (CSP with no violations) | ADR-0006 4a: no COOP | production capture (guide §2) after deployment |
| [ ] No third-party requests at runtime (network panel checked) | **A2**: Cloudflare NEL failure reports are the one named exception, conditional on the observed policy | guide §2 on production |
| [ ] `pnpm audit` clean of high severity; dependencies pinned | — | **fails today** (see "Before the freeze") |
| [ ] Malformed-URL fuzz test passes | — | **no such test** |

## Design quality

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Design review against the approved WA-0 designs, every deviation approved | The visual reference is the WA-6B hybrid (approved 2026-11-28) | `../wa6b/`; deviations to be confirmed as approved |
| [ ] No placeholder text, lorem ipsum, TODO or console noise | — | at the release check |
| [ ] Number formatting audit: units, minus signs, significant figures | — | **not recorded** |

## Usability

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] Five external sessions completed; report published | Plus one pilot, not counted | `../usability-alpha.md`: **not run** |
| [ ] Every critical and high finding fixed and re-checked, or explicitly accepted by you | Re-check rule of 2026-12-09 (protocol §8) | after the sessions |

## Documentation

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] README: live link, screenshot, architecture summary, how conformance works | — | **missing** |
| [ ] Methodology page: model, constants with sources, validation, limits, NASA credit | Adds "Privacy and hosting" (A2); "Known limits" must name approved exceptions and unmeasured items | page exists; update at release |
| [ ] THIRD\_PARTY\_NOTICES.md (fonts, imagery, libraries) | — | **missing** |
| [ ] ADR-0003 to ADR-0008 Accepted; requirements status updated; PROJECT\_INDEX.md updated | PROJECT_INDEX may follow the release (2026-12-09) | ADRs are Accepted; requirements status at release |

## Release mechanics

| §18 item | Applied changes | Evidence needed / state |
|---|---|---|
| [ ] `web-v0.1.0` annotated tag; GitHub release with notes and known limitations | Owner's authorization | — |
| [ ] Production deploy from the tagged commit; rollback rehearsed once on a preview | Owner's authorization; A2 order: deploy, capture, then tag **that same commit** | rollback rehearsed 2026-11-25 (`docs/deploy.md`), on the temporary production domain |
| [ ] 60-second demo recording for the portfolio | Before the LinkedIn announcement; not a tag blocker (2026-12-09) | — |

## Order

Merge the "Before the freeze" changes → freeze → authorized upload → WA-6 (`../wa6/device-guide.md`) → WA-7 (`../wa7/usability-protocol.md`) → G3 fixes, re-freeze, re-upload, re-check → `/orbital-release-check` → owner's Go → authorized production deployment → production capture → tag and release → demo video → LinkedIn → PROJECT_INDEX.
