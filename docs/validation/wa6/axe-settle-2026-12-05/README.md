# WA-6: accessibility scans wait for page transitions

Owner-approved, 2026-12-05 (Claude Code working session), provided no assertion, threshold or timeout is weakened. Tests only; no product change.

- `e2e/ui.ts` `transitionsDone`: waits until no animation is running or pending, looked at twice two frames apart. Used by the journey scans (replacing their single look) and by the smoke scan, which scanned straight after navigation and now first waits for the first result (the same condition and 15 s bound the other tests use) and then for the transitions.
- No assertion, rule, threshold or test timeout changed. The smoke scan now always judges the loaded page; before, it judged whichever state it happened to catch, usually during the fade.
- Proof (`slow-proof.log`, `slow-animation-check.ts.txt`, Chromium, animations slowed to 2 %): both scans taken the old way fail on `color-contrast`; both pass after `transitionsDone`. A first version of the helper used `waitForFunction` with an asynchronous condition, which does not re-check it; this experiment caught that before it was committed.
- `e2e.log`: all e2e in three browsers 92 passed, 4 skipped; the three accessibility tests repeated 10 times in three browsers 90 passed.

**Not established:** why the journey scan failed once on CI WebKit although it already waited for running animations. This change closes two gaps in that wait (pending animations; one starting just after the look); whether either was the cause is unknown. **If it recurs, treat it as open.** The WebKit `page.goto` hang is unrelated to this change and remains unexplained.

Not changed here: the scan in `e2e/phone-data.spec.ts` (on pull request #24) keeps its single look until that merges.
