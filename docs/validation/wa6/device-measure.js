// ORBITAL WA-6 device measurements (requirements-web-alpha §6). Paste into the browser console of
// the release-candidate page on the device (a phone: through the remote inspector). It reads the
// page and types into the altitude field; it changes nothing else. Every result names the browser.
//
//   await orbital.frames()   // 8 s of playback: frame rate, p95 interval, long tasks
//   await orbital.runs()     // 20 new runs: input -> orbit p95 (open the scenario controls first)
//   orbital.state()          // last run, Earth texture, worst interaction so far, transfer, heap
(() => {
  const q = (a, p) => {
    const s = [...a].sort((x, y) => x - y);
    return s[Math.max(0, Math.ceil(p * s.length) - 1)];
  };
  const supported = PerformanceObserver.supportedEntryTypes ?? [];
  const missing = 'not reported by this browser';
  const long = [];
  let worst = null;
  if (supported.includes('longtask'))
    new PerformanceObserver((l) => long.push(...l.getEntries())).observe({ type: 'longtask' });
  if (supported.includes('event'))
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.interactionId) worst = Math.max(worst ?? 0, e.duration);
    }).observe({ type: 'event', durationThreshold: 16 });
  const main = () => document.querySelector('main').dataset;
  const frame = () => new Promise(requestAnimationFrame);
  const entries = () => [
    ...performance.getEntriesByType('navigation'),
    ...performance.getEntriesByType('resource'),
  ];
  const kb = (list, key) => list.reduce((a, e) => a + e[key], 0) / 1000;
  const renderer = () => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'no WebGL 2';
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  };
  const print = (o) => {
    const r = { browser: navigator.userAgent, renderer: renderer(), url: location.href, ...o };
    console.log(JSON.stringify(r));
    return r;
  };
  window.orbital = {
    async frames(ms = 8000) {
      long.length = 0;
      const d = [];
      let last = await frame();
      const end = last + ms;
      while (last < end) {
        const now = await frame();
        d.push(now - last);
        last = now;
      }
      const blocking = long.reduce((a, e) => a + Math.max(0, e.duration - 50), 0);
      return print({
        fps: +((1000 * d.length) / d.reduce((a, b) => a + b, 0)).toFixed(1),
        p95FrameMs: +q(d, 0.95).toFixed(1),
        maxFrameMs: +Math.max(...d).toFixed(1),
        longTasks: supported.includes('longtask')
          ? { count: long.length, blockingMs: Math.round(blocking) }
          : missing,
        playing: !!document.querySelector('button[aria-label="Pause"]'),
      });
    },
    async runs(n = 20) {
      const input = [...document.querySelectorAll('label')].find(
        (l) => l.textContent.trim() === 'Altitude',
      )?.control;
      if (!input) throw new Error('Open the scenario controls first (Altitude must be on screen).');
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      const times = [];
      let steps;
      long.length = 0;
      const base = 500 + Math.random() * 10; // new inputs, so nothing comes from the cache
      for (let i = 0; i < n; i++) {
        const before = main().runSeq;
        set.call(input, (base + 17 * i).toFixed(3));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await frame();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        const limit = performance.now() + 30000;
        while (main().runSeq === before) {
          if (performance.now() > limit) throw new Error(`No result for input ${i + 1} in 30 s.`);
          await frame();
        }
        if (main().runCached === 'true') throw new Error('A run came from the cache; run again.');
        times.push(Number(main().runMs));
        steps = Number(main().runSteps);
        await new Promise((r) => setTimeout(r, 400));
      }
      return print({
        steps,
        runs: n,
        p95Ms: Math.round(q(times, 0.95)),
        maxMs: Math.round(Math.max(...times)),
        timesMs: times.map(Math.round),
        longTasks: supported.includes('longtask')
          ? long.map((e) => Math.round(e.duration))
          : missing,
      });
    },
    state() {
      const larger = entries().filter((e) => /earth-[48]k/.test(e.name));
      const t = document.querySelector('[data-earth-texture]')?.dataset;
      return print({
        build:
          document.body.innerText.match(/build [0-9a-f]{7}/)?.[0] ?? 'open Analyze to see the build',
        lastRunMs: main().runMs,
        lastRunSteps: main().runSteps,
        earthTexture: t
          ? { tier: t.earthTexture, MiB: +(t.earthTextureBytes / 1048576).toFixed(1) }
          : 'no 3D view',
        worstInteractionMs: supported.includes('event') ? (worst ?? 'none over 16 ms') : missing,
        // Upper bound for "transfer before first orbit": everything this page load fetched,
        // less the 4K and 8K textures, which are requested only once the orbit is on screen.
        // Meaningful only on a first, uncached load, before orbital.runs().
        transferKB: Math.round(kb(entries(), 'transferSize') - kb(larger, 'transferSize')),
        largerTextureKB: Math.round(kb(larger, 'transferSize')),
        fontKB: +kb(
          entries().filter((e) => /\.woff2?$/.test(e.name)),
          'encodedBodySize',
        ).toFixed(1),
        jsHeapMB: performance.memory
          ? Math.round(performance.memory.usedJSHeapSize / 1e6)
          : missing,
      });
    },
  };
  return 'orbital.frames(), orbital.runs(), orbital.state() are ready';
})();
