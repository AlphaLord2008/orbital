/**
 * WA-6 CSV export (WA-F15, requirements §6.2, §6.3): writing a long run hands the page back
 * between chunks; new runs wait until the file is written, without losing the inputs; and the
 * file is the whole of the run that was asked for.
 */
import { expect, test } from '@playwright/test';

// As in memory.spec.ts: a smaller window keeps software rendering from slowing the run.
test.use({ viewport: { width: 960, height: 600 } });

test('a long export returns the click at once, holds a change until the file is written, and is complete', async ({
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
  // Everything below happens in one task, with only microtasks in between so React renders. The
  // file needs further tasks, so it cannot be finished: no timing is involved.
  const during = await button.evaluate(async (b: HTMLButtonElement) => {
    const rendered = () => Promise.resolve();
    b.click();
    await rendered();
    const busy = { text: b.textContent, disabled: b.getAttribute('aria-disabled') };
    document.querySelector<HTMLButtonElement>('dialog[open] button[aria-label="Close"]')?.click();
    const chip = [...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find(
      (x) => x.textContent.includes('Scenario'),
    );
    chip?.click();
    await rendered();
    const label = [
      ...document.querySelectorAll<HTMLLabelElement>(
        '[role="dialog"][aria-label="Scenario"] label',
      ),
    ].find((l) => l.textContent.trim() === 'Altitude');
    const input = label?.control as HTMLInputElement;
    // React tracks the value property: set it through the element's own setter.
    Reflect.set(HTMLInputElement.prototype, 'value', '500.000', input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await rendered();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await rendered();
    const main = document.querySelector('main');
    return {
      ...busy,
      banner: document.querySelector('.scene-banner')?.textContent ?? '',
      shown: main?.dataset['runR0'],
      typed: input.value,
    };
  });
  expect(during.disabled).toBe('true');
  expect(during.text).toContain('Preparing CSV');
  // The change is kept and said to be waiting; the run on screen is still the old one.
  expect(during.typed).toBe('500.000');
  expect(during.banner).toContain('Your latest change runs as soon as the file is ready');
  expect(during.shown).toBe('6778137');
  // Then the file arrives, and the held change runs.
  await expect(main).toHaveAttribute('data-run-r0', '6878137', { timeout: 15_000 });
  await expect(page.locator('.scene-banner')).toHaveCount(0);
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

test('an input error during an export does not hide that a change is waiting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?v=1&h=400000&k=1&dt=1&d=2o&m=e');
  await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Data view' }).click();
  const button = page.getByRole('button', { name: /Download CSV/ });
  await expect(button).toBeVisible();
  // Keep the export unfinished: from here on, its own tasks never run.
  await page.evaluate(() => {
    window.MessageChannel = class {
      port1 = { close: () => undefined };
      port2 = { postMessage: () => undefined };
    } as unknown as typeof MessageChannel;
  });
  await button.click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Scenario$/ }).click();
  const alt = page
    .getByRole('dialog', { name: 'Scenario' })
    .getByLabel('Altitude', { exact: true });
  await alt.fill('500.000');
  await alt.press('Enter');
  const banner = page.locator('.scene-banner');
  await expect(banner).toContainText('Your latest change runs as soon as the file is ready');
  await alt.fill('5'); // below the range: the field error takes the banner
  await alt.press('Enter');
  await expect(banner).toContainText('fix the altitude');
  await expect(banner).toContainText('Your latest change runs as soon as the file is ready');
  await banner.getByRole('button', { name: 'Discard change' }).click();
  // In the notices: the live region, read once, keeps the words it said.
  await expect(page.locator('.scene-banner').getByText('Your latest change')).toHaveCount(0);
  await expect(page.locator('main')).toHaveAttribute('data-run-r0', '6778137'); // discarded
});
