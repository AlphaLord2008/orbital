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
