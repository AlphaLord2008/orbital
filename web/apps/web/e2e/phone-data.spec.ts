/**
 * WA-A2 on phones: the Data view (the table that stands in for the 3D view, and the CSV) is
 * reachable from the phone header, with 44 px targets and nothing pushed off the screen.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
  { width: 667, height: 375 }, // landscape with the side panel: a narrow header
] as const;

async function onScreen(l: Locator, page: Page) {
  const b = await l.boundingBox();
  const v = page.viewportSize();
  if (!b || !v) throw new Error('not on screen');
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(v.width);
  expect(b.y + b.height).toBeLessThanOrEqual(v.height);
  return b;
}

/** On screen and at least 44 × 44 px (WA-A9, WA-A12). */
async function target(l: Locator, page: Page) {
  const b = await onScreen(l, page);
  expect(b.width).toBeGreaterThanOrEqual(44);
  expect(b.height).toBeGreaterThanOrEqual(44);
}

for (const size of SIZES) {
  test(`phone ${String(size.width)}×${String(size.height)}: the Data view opens, reads, exports and closes`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?v=1&h=400000&k=1&dt=1&d=2o&m=e');
    await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
    const opener = page.getByRole('button', { name: 'Data view' });
    await target(opener, page);
    // The rest of the header is still whole beside it.
    await target(page.getByRole('link', { name: 'How this works' }), page);
    // The mode switch is only checked for place: its items are 40 px tall, as before this change.
    await onScreen(page.getByRole('radio', { name: 'Explore' }), page);
    await onScreen(page.getByRole('radio', { name: 'Analyze' }), page);
    // Nothing in the header overlaps or is cut off, the wordmark included.
    const header = await page.evaluate(() => {
      const items = [...(document.querySelector('.hud-header--phone')?.children ?? [])].map(
        (e) => ({
          r: e.getBoundingClientRect(),
          clipped: e.scrollWidth - e.clientWidth,
        }),
      );
      return {
        overlaps: items.slice(1).filter((x, i) => x.r.left < (items[i]?.r.right ?? 0) - 0.5).length,
        wordmarkClipped: items[0]?.clipped ?? -1,
      };
    });
    expect(header).toEqual({ overlaps: 0, wordmarkClipped: 0 });
    await expect(page.getByRole('heading', { level: 1, name: 'ORBITAL' })).toHaveCount(1);
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Data view' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('tbody tr').first()).toContainText(/\d/);
    const close = dialog.getByRole('button', { name: 'Close' });
    const csv = dialog.getByRole('button', { name: /Download CSV/ });
    await target(close, page);
    await csv.scrollIntoViewIfNeeded();
    await target(csv, page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    const download = page.waitForEvent('download');
    await csv.click();
    expect((await download).suggestedFilename()).toBe('orbital-h400000-k1-dt1.csv');
    await close.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('dialog')).toHaveCount(0);
  });
}

test('phone: no automatically detectable accessibility violations in the Data view (axe)', async ({
  page,
}) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?v=1&h=400000&k=1&dt=1&d=2o&m=a');
  await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Data view' }).click();
  await expect(page.getByRole('dialog', { name: 'Data view' })).toBeVisible();
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running'),
  );
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});
