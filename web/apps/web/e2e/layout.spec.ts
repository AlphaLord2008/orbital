/**
 * Layout regressions found by an independent hands-on assessment (WA-8):
 *  1. The Methodology page scrolled sideways (957 px of content at a 390 px viewport, 1,273 px at 1,200 px).
 *  2. In presentation mode at 1,200 × 655 the readouts sat on the Earth and the orbit.
 * Both are checked from what the browser lays out and renders. The presentation test needs WebGL 2 and,
 * like render.spec.ts, is skipped with that reason where the browser has none (CI's headless Firefox).
 */
import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [320, 640],
  [390, 844],
  [768, 1024],
  [1200, 800],
] as const) {
  test(`methodology page does not scroll sideways at ${String(width)} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/methodology.html');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready); // the Plex fonts change line breaks and widths
    const m = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(
      m.scroll,
      `page is ${String(m.scroll)} px wide in a ${String(m.client)} px viewport`,
    ).toBeLessThanOrEqual(m.client);
  });
}

test('presentation mode at 1200 x 655: no orbit or Earth pixel under the readouts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 655 });
  await page.goto('/?v=1&h=400000&k=1&dt=1&d=10o&m=e');
  const hasWebGL2 = await page.evaluate(() =>
    Boolean(document.createElement('canvas').getContext('webgl2')),
  );
  test.skip(
    !hasWebGL2,
    'No WebGL 2 in this browser: the 3D view is not rendered, so this is NOT verified here.',
  );
  // A finished run and a loaded Earth texture: without them the canvas is blank and the check would pass for nothing.
  await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
  await expect(page.locator('[data-earth-texture]')).toHaveAttribute('data-earth-texture', /.+/, {
    timeout: 15_000,
  });
  await expect(page.getByRole('region', { name: 'Readouts' })).toBeVisible();
  await page.keyboard.press('p');
  const readouts = page.locator('section.pres-readouts');
  await expect(readouts).toBeVisible();
  // The view eases to its new frame over about a second; there is no signal for the glide, so a settle wait.
  await page.waitForTimeout(3500);
  // The text blocks themselves (badge, headline, the three readouts), not the empty width around them.
  const boxes = await page
    .locator(
      'section.pres-readouts .readouts__head, section.pres-readouts .readouts__title, section.pres-readouts .orb-primary__item',
    )
    .evaluateAll((els) =>
      els.map((e) => {
        // The extent of the content, not of the block: the headline's block spans the whole row.
        const range = document.createRange();
        range.selectNodeContents(e);
        const r = range.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    );
  expect(boxes.length).toBeGreaterThanOrEqual(5);
  // Only the WebGL output is sampled: hide every DOM layer above the canvas (CSSOM, not a <style> tag: the CSP forbids it).
  await page.evaluate(() => {
    const sel =
      '.scene-overlay,.scene-inset,header,.hud-layer,.hud-legend,.hud-bottom,.hud-panel,.scene-banner';
    for (const el of document.querySelectorAll<HTMLElement>(sel)) el.style.visibility = 'hidden';
  });
  await page.waitForTimeout(150);
  const shot = (await page.screenshot({ scale: 'css' })).toString('base64');
  const lit = await page.evaluate(
    async ({ png, boxes }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return { n: -1, total: -1 };
      ctx.drawImage(img, 0, 0);
      let n = 0;
      for (const b of boxes) {
        const d = ctx.getImageData(
          Math.round(b.x),
          Math.round(b.y),
          Math.max(1, Math.round(b.w)),
          Math.max(1, Math.round(b.h)),
        ).data;
        // The page background is #0b0e13 (sum 44); the Earth, its rim and the orbit line are all brighter.
        for (let i = 0; i < d.length; i += 4)
          if ((d[i] ?? 0) + (d[i + 1] ?? 0) + (d[i + 2] ?? 0) > 90) n++;
      }
      // Positive control: the whole frame must hold a drawn Earth (tens of thousands of bright pixels).
      const all = ctx.getImageData(0, 0, c.width, c.height).data;
      let total = 0;
      for (let i = 0; i < all.length; i += 4)
        if ((all[i] ?? 0) + (all[i + 1] ?? 0) + (all[i + 2] ?? 0) > 90) total++;
      return { n, total };
    },
    { png: shot, boxes },
  );
  expect(
    lit.total,
    'bright pixels in the whole frame: the Earth must have been drawn',
  ).toBeGreaterThan(20_000);
  expect(lit.n, 'bright scene pixels under the readout text').toBe(0);
});
