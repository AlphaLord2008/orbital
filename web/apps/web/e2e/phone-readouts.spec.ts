/**
 * Phone headline readouts (WA-A9, J7): at every phone size and orientation the three sample
 * readouts (and their units) stay on screen, clear of each other and of the side panel. Values
 * are those of a 400 km orbit; wider values are a separate, recorded finding (see the evidence).
 */
import { expect, test } from '@playwright/test';

const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 561, height: 320 },
  { width: 568, height: 320 },
  { width: 640, height: 360 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 932, height: 430 },
] as const;

for (const size of SIZES) {
  test(`phone readouts ${String(size.width)}×${String(size.height)}: three values, no collision`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // A circular orbit, so the three values do not change as the run plays (an elliptical one
    // grows past 1 000 km and gets wider mid-test).
    await page.goto('/?v=1&h=400000&k=1&dt=1&d=2o&m=e');
    await expect(page.locator('main')).toHaveAttribute('data-run-seq', /\d+/, { timeout: 15_000 });
    // Measure once the layout has stopped moving (the sheet reports its size after first paint):
    // three identical frames in a row. The assertion below is unchanged by this wait.
    await page.evaluate(async () => {
      const snap = () =>
        [...document.querySelectorAll('.phone-readouts .orb-primary__item, .phone-sheet')]
          .map((e) => JSON.stringify(e.getBoundingClientRect()))
          .join('|');
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      let last = snap();
      for (let same = 0; same < 3;) {
        await frame();
        const now = snap();
        same = now === last ? same + 1 : 0;
        last = now;
      }
    });
    const found = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.phone-readouts .orb-primary__item')];
      const rects = items.map((e) => e.getBoundingClientRect());
      const sheet = document.querySelector('.phone-sheet')?.getBoundingClientRect();
      return {
        count: items.length,
        overlaps: rects.slice(1).filter((r, i) => r.left < (rects[i]?.right ?? 0) - 0.5).length,
        // a value cut off inside its own box (text wider than the box that holds it)
        clipped: items.filter((e) => e.scrollWidth > e.clientWidth + 0.5).length,
        outside: rects.filter((r) => r.left < -0.5 || r.right > window.innerWidth + 0.5).length,
        underSheet: sheet
          ? rects.filter(
              (r) =>
                r.right > sheet.left + 0.5 &&
                r.left < sheet.right - 0.5 &&
                r.bottom > sheet.top + 0.5,
            ).length
          : 0,
      };
    });
    // The widths go into the failure message; the assertion itself is unchanged.
    const widths = await page.evaluate(() =>
      [...document.querySelectorAll('.phone-readouts .orb-primary__item')].map(
        (e) =>
          `${e.textContent ?? ''}: text ${String(e.scrollWidth)} box ${String(e.clientWidth)} (${e.getBoundingClientRect().width.toFixed(2)})`,
      ),
    );
    expect(found, widths.join(' | ')).toEqual({
      count: 3,
      overlaps: 0,
      clipped: 0,
      outside: 0,
      underSheet: 0,
    });
  });
}
