/**
 * Phone layouts (WA-A9, WA-A12, J7): at every phone size and orientation, in every sheet state,
 * nothing runs off the side of the screen, the header controls do not overlap, and the mode
 * switch and the bottom sheet's two buttons are at least 44 × 44 px.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 }, // portrait tablet on the sheet layout
  { width: 561, height: 320 }, // the narrowest with the side panel
  { width: 568, height: 320 }, // the same phones turned: the sheet becomes a side panel
  { width: 640, height: 360 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 932, height: 430 },
] as const;

async function target(l: Locator, page: Page) {
  const b = await l.boundingBox();
  const v = page.viewportSize();
  if (!b || !v) throw new Error('not on screen');
  expect(b.width).toBeGreaterThanOrEqual(44);
  expect(b.height).toBeGreaterThanOrEqual(44);
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(v.width + 0.5);
  expect(b.y + b.height).toBeLessThanOrEqual(v.height + 0.5);
}

/** Nothing sideways: the page, the sheet and its body; and the header whole and unoverlapped. */
async function fits(page: Page, state: string) {
  const found = await page.evaluate(() => {
    const over = (s: string) => {
      const e = document.querySelector(s);
      return e ? e.scrollWidth - e.clientWidth : 0;
    };
    const sheet = document.querySelector('.phone-sheet')?.getBoundingClientRect();
    const header = document.querySelector('.hud-header--phone');
    const h = header?.getBoundingClientRect();
    const items = [...(header?.children ?? [])].map((e) => e.getBoundingClientRect());
    return {
      page: document.documentElement.scrollWidth - window.innerWidth,
      sheet: over('.phone-sheet'),
      body: over('.phone-sheet__body'),
      sheetOutside: sheet ? Math.max(0, -sheet.left, sheet.right - window.innerWidth) : -1,
      headerOverlaps: items.slice(1).filter((r, i) => r.left < (items[i]?.right ?? 0) - 0.5).length,
      headerOutside: h
        ? items.filter((r) => r.left < h.left - 0.5 || r.right > h.right + 0.5).length
        : -1,
    };
  });
  expect(found, state).toEqual({
    page: 0,
    sheet: 0,
    body: 0,
    sheetOutside: 0,
    headerOverlaps: 0,
    headerOutside: 0,
  });
}

async function header(page: Page) {
  const mark = await page.locator('.hud-header--phone .wm__mark').boundingBox();
  expect(mark?.width ?? 0).toBeGreaterThanOrEqual(24);
  await target(page.getByRole('radio', { name: 'Explore' }), page);
  await target(page.getByRole('radio', { name: 'Analyze' }), page);
  await target(page.getByRole('link', { name: 'How this works' }), page);
  await target(page.getByRole('button', { name: 'Data view' }), page);
}

for (const size of SIZES) {
  test(`phone layout ${String(size.width)}×${String(size.height)}: every sheet state fits`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?v=1&h=400000&k=1.1&dt=1&d=2o&m=e');
    await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
    const row = page.locator('.phone-sheet__row button');
    const done = page.getByRole('button', { name: 'Done' });
    for (const mode of ['Explore', 'Analyze'] as const) {
      await page.getByRole('radio', { name: mode }).click();
      await header(page);
      await expect(row).toHaveCount(2);
      for (const i of [0, 1]) await target(row.nth(i), page);
      await fits(page, `${mode}, sheet closed`);
      await page.getByRole('button', { name: /Scenario$/ }).click();
      await fits(page, `${mode}, scenario sheet`);
      await target(done, page);
      await done.click();
    }
    await page.getByRole('button', { name: 'Diagnostics', exact: true }).click();
    for (const tab of ['Diagnostics', 'Evidence', 'Setup']) {
      await page.getByRole('tab', { name: tab }).click();
      await fits(page, `Analyze, ${tab} sheet`);
    }
    await target(done, page);
    await done.click();
    await fits(page, 'closed again');
  });
}
