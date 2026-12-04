/**
 * WA-6 CSV export responsiveness (WA-F15, requirements §6.3): writing a long run hands the page
 * back between chunks, and the file is still the whole of the run that was asked for.
 */
import { expect, test } from '@playwright/test';
import { openScenario } from './ui';

// As in memory.spec.ts: a smaller window keeps software rendering from slowing the run.
test.use({ viewport: { width: 960, height: 600 } });

test('a long export returns the click at once, survives closing the sheet and changing the run, and is complete', async ({
  page,
}) => {
  // Paused: nothing here is about playback.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const main = page.locator('main');
  await page.goto('/?v=1&h=400000&k=1&dt=1&d=600000s&m=e');
  await expect(main).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Data view' }).click();
  const button = page.getByRole('button', { name: /Download CSV|Preparing CSV/ });
  await expect(button).toBeVisible();
  const download = page.waitForEvent('download');
  // One task for the click; a microtask lets React render. The file cannot be finished yet,
  // because it needs further tasks: no timing is involved.
  const state = await button.evaluate(async (b: HTMLButtonElement) => {
    b.click();
    await Promise.resolve();
    return { text: b.textContent, busy: b.getAttribute('aria-disabled') };
  });
  expect(state.busy).toBe('true');
  expect(state.text).toContain('Preparing CSV');
  await page.getByRole('button', { name: 'Close' }).click();
  await openScenario(page);
  const alt = page
    .getByRole('dialog', { name: 'Scenario' })
    .getByLabel('Altitude', { exact: true });
  await alt.fill('500.000');
  await alt.press('Enter');
  await expect(main).toHaveAttribute('data-run-r0', '6878137', { timeout: 15_000 });
  const { readFileSync } = await import('node:fs');
  const lines = readFileSync(await (await download).path(), 'utf8')
    .trimEnd()
    .split('\n');
  expect(lines[0]).toBe('t_s,x_m,y_m,vx_m_per_s,vy_m_per_s');
  expect(lines.length - 1).toBe(600_001); // complete, and the run that was on screen at the click
  expect(Number((lines[1] ?? '').split(',')[1])).toBe(6_378_137 + 400_000);
  expect((lines.at(-1) ?? '').split(',')[0]).toBe('600000');
  // The button is ready again.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Data view' }).click();
  await expect(page.getByRole('button', { name: /Download CSV/ })).toBeEnabled();
  expect(errors).toEqual([]);
});
