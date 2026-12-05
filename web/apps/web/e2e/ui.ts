/**
 * WA-6B UI helpers. Presets live in the scenario popover (desktop) behind the scenario chip; in
 * Analyze the same chip opens it, and the full Setup tab keeps the native preset select.
 */
import type { Page } from '@playwright/test';

/** Open the scenario popover (desktop) or sheet (phone) from the scenario chip. */
export async function openScenario(page: Page): Promise<void> {
  const chip = page.getByRole('button', { name: /Scenario$/ });
  if ((await chip.getAttribute('aria-expanded')) !== 'true') await chip.click();
}

/** Load a preset from its pill, then close the popover (Esc), as a keyboard user would. */
export async function pickPreset(page: Page, id: string): Promise<void> {
  await openScenario(page);
  await page.getByRole('button', { name: new RegExp(`^${id} `) }).click();
  await page.keyboard.press('Escape');
}

/**
 * Let page transitions (150–200 ms fades and slides) finish, so a scan judges the colours the
 * user reads and not a frame of a fade. Looked at twice, two frames apart, so that an animation
 * starting just after the first look is waited for as well.
 */
export async function transitionsDone(page: Page): Promise<void> {
  // A loop in the page, not waitForFunction: that does not poll an asynchronous condition.
  // The test's own time limit bounds it.
  await page.evaluate(async () => {
    const idle = () =>
      document.getAnimations().every((a) => a.playState !== 'running' && !a.pending);
    const twoFrames = () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (;;) {
      const first = idle();
      await twoFrames();
      if (first && idle()) return;
    }
  });
}
