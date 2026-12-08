# WA-6: new runs wait while a CSV is written

Owner-approved, 2026-12-04 (Claude Code working session): hold new simulation runs during an export, show it clearly, lose no input, resume after success or failure.

- A run asked for during an export is not started; the inputs stay, the run on screen is dimmed as not matching them, and a notice offers to discard the change. The latest inputs run when the export ends, however it ends. A run already computing when the export starts is stopped and started again afterwards. Inputs that cannot run are reported at once.
- Test first: the 7 store tests (`state/exportHold.test.ts`) and the rewritten browser test failed before the change. After: unit 255/255, mutation, build, size (JS 257.71 kB).
- Browser tests (`e2e-runs.log`): the first full run, made while a pixel comparison was drawing in software on the same machine (load about 36), had 102 passed and **2 failed**: the near-escape test over 30 s and the rapid-inputs guard at 1,527.6 ms against < 1,000 ms (`failed-*.md`). Three further full runs: 104 passed, 4 skipped each. In those, near-escape took 19.3–21.0 s on Chromium.

Memory with the hold is measured on the combined build (pull request #19).

## After review (2026-12-05)

- A waiting change is now announced through the live region (the notice alone is not reliably read).
- The export notice is its own element, listed first, so an input or link error no longer replaces it. A new browser test found that a first attempt left "Discard change" dead on the error notice: the press closed the popover, which cleared the error and removed the button before the click landed. It failed in all three browsers until the notices were separated.
- Unit 257/257; e2e (`e2e-after-review.log`); format, lint, typecheck, mutation pass. Memory not rerun after these changes.

**Correction (2026-12-05).** The note above was wrong when written: commit `75565ce` was pushed with 1 Chromium browser test failing (106 passed, 1 failed, 4 skipped; `e2e-after-review.log`). The failure was in the new test's last assertion, which also matched the screen-reader live region still holding the announced words; the notice itself had gone. The assertion now looks only in the notices. The full run after that change is in `e2e-after-correction.log`.
