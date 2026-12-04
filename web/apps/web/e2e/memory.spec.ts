/**
 * WA-6 memory: result buffers are released as soon as their last reader lets go
 * (sim/lifetime.ts). These drive the real app through releases while it is drawing, and fail on
 * any read of a released result, which throws instead of returning empty data.
 */
import { expect, test, type Page } from '@playwright/test';
import { openScenario } from './ui';

// A smaller desktop window: CI draws in software, where these large runs would otherwise cost
// each other, and the tests beside them, most of their time limit.
test.use({ viewport: { width: 960, height: 600 } });

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function ready(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
}

/** Commit an altitude and wait for its run. */
async function run(page: Page, km: string) {
  const main = page.locator('main');
  const before = Number(await main.getAttribute('data-run-seq'));
  await openScenario(page);
  // Analyze also shows the sentence in its drawer, so take the field in the popover.
  const alt = page
    .getByRole('dialog', { name: 'Scenario' })
    .getByLabel('Altitude', { exact: true });
  await alt.fill(km);
  await alt.press('Enter');
  await expect
    .poll(async () => Number(await main.getAttribute('data-run-seq')), { timeout: 15_000 })
    .toBeGreaterThan(before);
}

/**
 * Where the browser has WebGL 2 the 3D view must still be there. CI's headless Firefox has none:
 * there the scene's hold on results is not exercised, and the test says so.
 */
async function sceneAlive(page: Page) {
  const webgl = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null,
  );
  if (webgl) await expect(page.locator('#scene')).toBeVisible();
  else test.info().annotations.push({ type: 'no WebGL 2', description: '3D view not exercised' });
}

async function readoutsAreNumbers(page: Page) {
  const values = page.locator('.orb-primary__item dd');
  await expect(values.first()).toHaveText(/\d/);
  for (const text of await values.allTextContents()) expect(text).not.toMatch(/NaN|undefined/);
}

test('large runs replace each other while playing: nothing reads a released result', async ({
  page,
}) => {
  const errors = watch(page);
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=700000s&m=a'); // two of these exceed the cache
  for (const km of ['500.000', '600.000']) {
    await run(page, km);
    await readoutsAreNumbers(page);
    await sceneAlive(page);
  }
  // Asked for again, an evicted run is computed again, never served from freed memory.
  await run(page, '500.000');
  await expect(page.locator('main')).toHaveAttribute('data-run-cached', 'false');
  await readoutsAreNumbers(page);
  await sceneAlive(page);
  expect(errors).toEqual([]);
});

test('after large runs have been released, every reader works on the run on screen', async ({
  page,
}) => {
  // Paused: playback is the first test's subject, and drawing it would only slow the others
  // running beside this one.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watch(page);
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=700000s&m=a');
  await run(page, '500.000'); // evicts and releases the first run
  await page.keyboard.press('Escape');
  // Every reader of samples: scrubber, drift figures, Evidence tab, Data view, CSV.
  const track = page.getByRole('slider', { name: 'Playback time' });
  await track.press('End');
  await track.press('Home');
  await page.getByRole('tab', { name: 'Evidence' }).click();
  await page.getByRole('button', { name: 'Data view' }).click();
  await expect(page.locator('.dv-table tbody tr').first()).toContainText(/\d/);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download CSV/ }).click();
  const { readFileSync } = await import('node:fs');
  const lines = readFileSync(await (await download).path(), 'utf8')
    .trimEnd()
    .split('\n');
  expect(lines.length - 1).toBe(700_001);
  expect(Number((lines[1] ?? '').split(',')[1])).toBe(6_378_137 + 500_000);
  expect(errors).toEqual([]);
});

test('inputs committed faster than runs arrive leave only the last run on screen, readable', async ({
  page,
}) => {
  // Paused: playback is the first test's subject, and drawing it would only slow the others
  // running beside this one.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watch(page);
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=600000s&m=e');
  await openScenario(page);
  const alt = page.getByLabel('Altitude', { exact: true });
  for (const km of ['500.000', '600.000', '700.000', '400.000', '800.000']) {
    await alt.fill(km);
    await alt.press('Enter');
  }
  await expect(page.locator('main')).toHaveAttribute('data-run-r0', '7178137', { timeout: 15_000 });
  await readoutsAreNumbers(page);
  const mode = page.getByRole('radio', { name: 'Analyze' });
  await page.keyboard.press('Escape');
  await mode.click(); // new readers mount on the surviving result
  await readoutsAreNumbers(page);
  expect(errors).toEqual([]);
});
