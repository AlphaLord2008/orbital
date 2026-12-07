/**
 * WA-5 journeys (requirements-web-alpha §9): J2 altitude vs period, J3 evidence tiers across
 * presets, J4 tier 1 → tier 2 with drift growing, J5 share link and presentation, J6 invalid
 * input. Plus WA-F18 (mode switch keeps the run and playback) and the phone layouts (WA-A12).
 */
import { expect, test, type Page } from '@playwright/test';
import { openScenario, pickPreset } from './ui';

const OMEGA_EARTH = 7.292115e-5;

async function ready(page: Page, url = '/') {
  await page.goto(url);
  await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
}

async function settled(page: Page, before: string | null) {
  await expect
    .poll(async () => page.locator('main').getAttribute('data-run-seq'), { timeout: 15_000 })
    .not.toBe(before);
}

const seq = (page: Page) => page.locator('main').getAttribute('data-run-seq');
const tier = (page: Page) => page.locator('.hud-panel--right .diag-tier .orb-tier').first();
/** A row of the drawer's tables: its label, then its run/exact tag. */
const kv = (page: Page, label: RegExp) =>
  page
    .locator('.hud-panel--right dt', { hasText: label })
    .first()
    .locator('xpath=following-sibling::dd[1]');
const num = (s: string | null) =>
  Number((s ?? '').replace(/[\s\u202f]/g, '').replace(/[a-z]+$/, ''));

test('J2: GEO has a sidereal-day period, and dragging altitude changes the period monotonically', async ({
  page,
}) => {
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=10o&m=a');
  const s0 = await seq(page);
  await pickPreset(page, 'P1');
  await settled(page, s0);
  const exact = num(await kv(page, /First period\s+exact/).textContent());
  expect(
    Math.abs(exact - (2 * Math.PI) / OMEGA_EARTH) / ((2 * Math.PI) / OMEGA_EARTH),
  ).toBeLessThan(1e-5);

  await pickPreset(page, 'V0');
  await expect(tier(page)).toHaveAttribute('data-tier', '1', { timeout: 15_000 });
  await openScenario(page);
  const slider = page.getByRole('slider', { name: 'Altitude slider' });
  let last = 0;
  for (let i = 0; i < 3; i++) {
    const before = await seq(page);
    await slider.press('ArrowRight');
    await settled(page, before);
    const p = num(await kv(page, /First period\s+exact/).textContent());
    expect(p).toBeGreaterThan(last);
    last = p;
  }
  // The slider moved off the reference case, so it says so.
  await expect(tier(page)).toHaveAttribute('data-tier', '3');
  await expect(slider).toHaveAttribute('aria-valuetext', /km$/);
});

test('J3: E1 is Tier 2, k = 1.11 is Unvalidated, I1 and X1 are Tier 2', async ({ page }) => {
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=10o&m=a');
  const pick = async (id: string) => {
    const before = await seq(page);
    await pickPreset(page, id);
    await settled(page, before);
  };
  await pick('E1');
  await expect(tier(page)).toHaveAttribute('data-tier', '2');
  await expect(tier(page)).toContainText('E1');
  const before = await seq(page);
  const k = page.getByLabel('Speed factor', { exact: true });
  await k.fill('1.11');
  await k.press('Enter');
  await settled(page, before);
  await expect(tier(page)).toHaveAttribute('data-tier', '3');
  await expect(
    page
      .getByText(
        'k = 1.11 matches no tested case. Nearby cases give no evidence for this one, so no accuracy is claimed.',
      )
      .first(),
  ).toBeVisible();
  await expect(page.locator('.orb-gates')).toHaveCount(0); // no measured values for an unvalidated run
  await pick('I1');
  await expect(tier(page)).toContainText('I1');
  // The exact crossing time is tagged exact (dt) and drawn as an exact value (dd).
  await expect(kv(page, /Surface crossing\s+exact/)).toHaveClass(/is-exact/);
  await expect(kv(page, /Surface crossing\s+exact/)).toContainText(/\d\s*s$/);
  await pick('X1');
  await expect(tier(page)).toContainText('X1');
});

test('J4: V0 is Tier 1, P2 is Tier 2 with its measured errors, and drift grows with playback', async ({
  page,
}) => {
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=10o&m=a');
  await expect(tier(page)).toHaveAttribute('data-tier', '1');
  await expect(page.locator('.orb-gates')).toContainText('8.66 × 10⁻¹⁵');
  await expect(page.getByText('Completed · v0.1.0 · 2026-11-23')).toBeVisible();
  const before = await seq(page);
  await pickPreset(page, 'P2');
  await settled(page, before);
  await expect(tier(page)).toContainText('P2');
  // P2-r1, read from the registered results.
  await expect(page.locator('.orb-gates tr', { hasText: 'Energy |Δε/ε₀|' })).toContainText(
    '4.61 × 10⁻³',
  );
  const pause = page.getByRole('button', { name: 'Pause' });
  if (await pause.isVisible()) await pause.click();
  const track = page.getByRole('slider', { name: 'Playback time' });
  await page.getByRole('tab', { name: 'Evidence' }).click(); // the drift plots in full
  const plot = page.locator('.orb-plot').first();
  const points = async () =>
    ((await plot.locator('polygon').getAttribute('points')) ?? '').split(' ').length;
  await track.press('Home');
  await track.press('PageUp');
  // The headline is a decimal or d.dd × 10ⁿ; never blank, NaN or negative.
  const SCI = /^(0|\d+(\.\d+)?( × 10⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?)$/;
  const v1 = (await plot.locator('.orb-plot__num').textContent()) ?? '';
  expect(v1).toMatch(SCI);
  const n1 = await points();
  await track.press('End');
  const n2 = await points();
  expect(n2).toBeGreaterThan(n1);
  await expect(plot).toContainText('played to');
  expect((await plot.locator('.orb-plot__num').textContent()) ?? '').toMatch(SCI);
});

test('J5: a copied link reopens the identical run, tier and mode; presentation mode', async ({
  page,
  context,
}) => {
  await ready(page, '/');
  await page.getByRole('radio', { name: 'Analyze' }).click();
  const before = await seq(page);
  await pickPreset(page, 'E1');
  await settled(page, before);
  await expect(page).toHaveURL(/\?v=1&h=400000&k=1\.1&dt=1&d=2o&m=a$/);
  const url = page.url();
  expect(url.length).toBeLessThanOrEqual(512 + 64);
  await page.getByRole('button', { name: 'Copy link' }).click();

  const other = await context.newPage();
  await ready(other, url);
  await expect(other.getByRole('radio', { name: 'Analyze' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(tier(other)).toContainText('E1');
  await expect(other.locator('main')).toHaveAttribute(
    'data-run-steps',
    (await page.locator('main').getAttribute('data-run-steps')) ?? '',
  );

  await other.keyboard.press('p');
  await expect(other.locator('.pres-readouts')).toBeVisible();
  await expect(other.locator('.hud-panel')).toHaveCount(0);
  await other.keyboard.press('Escape');
  await expect(other.locator('.hud-panel')).toHaveCount(2);
});

test('J6: invalid input never crashes or shows NaN; the error is announced and the last run stays, dimmed', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page, '/?v=1&h=400000&k=1.1&dt=1&d=2o&m=a');
  const runs = await seq(page);
  const alt = page.getByLabel('Altitude', { exact: true });
  for (const bad of ['50', 'abc', '1e3', '-400', '']) {
    await alt.fill(bad);
    await alt.press('Enter');
    await expect(page.getByRole('alert').first()).toContainText('Enter 100 to 100 000 km.');
    await expect(page.locator('main')).toHaveClass(/app--invalid/);
    await expect(
      page.getByText(/Showing the last valid run · fix the altitude in the scenario/),
    ).toBeVisible();
    await expect(page.getByText('Input needs attention')).toBeVisible();
    expect(await page.locator('body').innerText()).not.toMatch(/NaN|Infinity|undefined/);
  }
  expect(await seq(page)).toBe(runs); // nothing was run, nothing was clamped
  await alt.press('Escape');
  await expect(page.locator('main')).not.toHaveClass(/app--invalid/);
  expect(errors).toEqual([]);
});

test('a link whose inputs cannot run together says why and opens V0 (WA-E6)', async ({ page }) => {
  // k = 1.6 escapes, so a duration in orbits has no meaning; each field alone is in range.
  await ready(page, '/?v=1&h=400000&k=1.6&dt=0.1&d=10o&m=a');
  await expect(page.getByRole('alert')).toContainText('This link could not be opened.');
  await expect(page.getByRole('alert')).toContainText('not bound');
  // As for every rejected link, V0 opens in the default mode (Explore).
  await expect(page.locator('.hud-readouts .orb-tier').first()).toHaveAttribute('data-tier', '1');
  // Over the step budget: 10⁷ steps.
  await ready(page, '/?v=1&h=400000&k=1&dt=0.1&d=1000000s&m=a');
  await expect(page.getByRole('alert')).toContainText('exceed the 1,000,000-step budget');
});

test('WA-F18: switching mode keeps the run, the playback time and the camera', async ({ page }) => {
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=10o&m=e');
  const pause = page.getByRole('button', { name: 'Pause' });
  if (await pause.isVisible()) await pause.click();
  const track = page.getByRole('slider', { name: 'Playback time' });
  await track.press('PageUp');
  const t = await track.getAttribute('aria-valuenow');
  const runs = await seq(page);
  await page.getByRole('radio', { name: 'Analyze' }).click();
  await expect(page.getByRole('slider', { name: 'Playback time' })).toHaveAttribute(
    'aria-valuenow',
    t ?? '',
  );
  await page.getByRole('radio', { name: 'Explore' }).click();
  await expect(page.getByRole('slider', { name: 'Playback time' })).toHaveAttribute(
    'aria-valuenow',
    t ?? '',
  );
  expect(await seq(page)).toBe(runs);
  await expect(page).toHaveURL(/m=e$/);
});

for (const [w, h] of [
  [320, 568],
  [360, 640],
  [390, 844],
  [844, 390],
] as const) {
  test(`phone ${String(w)}×${String(h)}: nothing overflows, targets are 44 px, controls work`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h });
    await ready(page, '/');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const controls = page.getByRole('button', { name: /Scenario$/ });
    await expect(controls).toBeVisible();
    expect((await controls.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    const play = page.getByRole('button', { name: /Play|Pause/ });
    const box = await play.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(h);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await controls.click();
    const alt = page.getByLabel('Altitude', { exact: true });
    await expect(alt).toBeVisible();
    const before = await seq(page);
    await alt.fill('800');
    await alt.press('Enter');
    await settled(page, before);
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('Custom scenario')).toBeVisible();
  });
}

/**
 * axe on a settled screen: entrance animations (150–200 ms opacity) are let finish first, so
 * contrast is judged on the colours the user reads, not a frame of a fade-in.
 */
async function axeScan(page: Page): Promise<void> {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

test('no automatically detectable accessibility violations in Analyze, its dialogs and the phone sheets (axe)', async ({
  page,
}) => {
  await ready(page, '/?v=1&h=400000&k=1.1&dt=1&d=2o&m=a');
  await axeScan(page);
  await page.getByRole('button', { name: 'Data view' }).click();
  await expect(page.getByRole('dialog', { name: 'Data view' })).toBeVisible();
  await axeScan(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Data view' })).toBeHidden();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await axeScan(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Diagnostics' }).click();
  await axeScan(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await openScenario(page);
  await axeScan(page); // the phone scenario sheet
});

test('no automatically detectable accessibility violations on every Analyze tab and the scenario popover (axe)', async ({
  page,
}) => {
  await ready(page, '/?v=1&h=400000&k=1.1&dt=1&d=2o&m=a');
  for (const tab of ['Evidence', 'Setup']) {
    await page.getByRole('tab', { name: tab }).click();
    await axeScan(page);
  }
  await openScenario(page);
  await axeScan(page); // the scenario popover
});

/**
 * Close the open dialog and press "?" in the same browser task. The dialog's native `close` event
 * is queued, so the key always arrives before it: the race needs no timing to reproduce. Resolves
 * once that event has fired, so what follows also shows a late event does no harm.
 */
async function closeThenAskForShortcuts(page: Page, how: 'button' | 'escape'): Promise<void> {
  await page.evaluate(async (how) => {
    const d = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (!d) throw new Error('no open dialog');
    const closed = new Promise((resolve) => {
      d.addEventListener('close', resolve, { once: true });
    });
    if (how === 'button') d.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
    else d.requestClose(); // Escape's own sequence: `cancel`, then close
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    await closed;
    await new Promise(requestAnimationFrame);
  }, how);
}

for (const how of ['button', 'escape'] as const) {
  test(`a key pressed as a dialog closes is not lost (${how})`, async ({ page }) => {
    await ready(page);
    const opener = page.getByRole('button', { name: 'Data view' });
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Data view' })).toBeVisible();
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await closeThenAskForShortcuts(page, how); // another dialog
    await expect(sheet).toBeVisible();
    await closeThenAskForShortcuts(page, how); // the same dialog again
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0);
  });
}

test('closing a dialog returns focus to the button that opened it', async ({ page }) => {
  await ready(page);
  const opener = page.getByRole('button', { name: 'Data view' });
  const dialog = page.getByRole('dialog', { name: 'Data view' });
  for (const close of ['Escape', 'Enter']) {
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    if (close === 'Enter') await dialog.getByRole('button', { name: 'Close' }).focus();
    await page.keyboard.press(close);
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test('keyboard: the scenario popover opens, edits and closes from the keyboard; Analyze tabs follow the arrow keys', async ({
  page,
}) => {
  await ready(page, '/');
  const chip = page.getByRole('button', { name: /Scenario$/ });
  await chip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Scenario' })).toBeVisible();
  // Focus moves into the popover, to the first input of the sentence.
  await expect(page.getByLabel('Altitude', { exact: true })).toBeFocused();
  const before = await seq(page);
  await page.keyboard.press('Tab'); // to the speed factor
  await expect(page.getByLabel('Speed factor', { exact: true })).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A'); // select all: Cmd+A on macOS, where Ctrl+A moves to the line start
  await page.keyboard.type('1.05');
  await page.keyboard.press('Enter');
  await settled(page, before);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Scenario' })).toHaveCount(0);
  await expect(chip).toBeFocused(); // focus returns to the chip

  await page.getByRole('radio', { name: 'Analyze' }).click();
  const diag = page.getByRole('tab', { name: 'Diagnostics' });
  await diag.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Evidence' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Evidence' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Setup' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Preset')).toBeVisible(); // every control is still reachable
});

test('CSV export holds every sample at full precision, from the exact initial state (WA-F15)', async ({
  page,
}) => {
  await ready(page, '/?v=1&h=400000&k=1&dt=1&d=10o&m=a');
  await page.getByRole('button', { name: 'Data view' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download CSV/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('orbital-h400000-k1-dt1.csv');
  const path = await file.path();
  const { readFileSync } = await import('node:fs');
  const lines = readFileSync(path, 'utf8').trimEnd().split('\n');
  expect(lines[0]).toBe('t_s,x_m,y_m,vx_m_per_s,vy_m_per_s');
  expect(lines.length - 1).toBe(55_537); // every computed sample, as in the scene label
  // r₀ = (R_E + h, 0), v₀ = (0, √(μ/r₀)) exactly (WA-F2), written as round-trip decimals.
  const first = (lines[1] ?? '').split(',').map(Number);
  expect(first.slice(0, 4)).toEqual([0, 6_378_137 + 400_000, 0, 0]);
  expect(first[4]).toBe(Math.sqrt(3.986004418e14 / (6_378_137 + 400_000)));
  for (const line of [lines[2], lines.at(-1)])
    expect((line ?? '').split(',').every((v) => Number.isFinite(Number(v)))).toBe(true);
});

test('reduced motion: playback is paused on load and nothing animates by itself (WA-A7)', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await ready(page, '/');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const track = page.getByRole('slider', { name: 'Playback time' });
  const t0 = await track.getAttribute('aria-valuenow');
  await page.waitForTimeout(1500);
  expect(await track.getAttribute('aria-valuenow')).toBe(t0);
  await ctx.close();
});
