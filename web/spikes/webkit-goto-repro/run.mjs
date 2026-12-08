#!/usr/bin/env node
// Minimal reproduction of the intermittent WebKit `page.goto` stall seen in ORBITAL's CI
// (docs/validation/wa6/webkit-goto-2026-12-08). Investigation only; not part of the product.
//
// No ORBITAL application code: a static page (HTML, one stylesheet, one script) served by the
// project's own test server (scripts/serve-dist.mjs) with ORBITAL's response headers
// (apps/web/public/_headers) or a variant of them. N workers each launch their own WebKit
// browser, as Playwright test workers do, and navigate in a loop; a navigation that does not
// reach `load` within the timeout is a stall. The server log (ORBITAL_SERVER_LOG) is kept so a
// stall can be matched with what the server saw.
//
//   node run.mjs --name A --coop on --workers 2 --seconds 420 --ctx new --ka on --load 0 --out out
//
//   --coop on|off|unsafe-none|allow-popups   keep, remove or change the Cross-Origin-Opener-Policy header (the only header varied)
//   --until load|domcontentloaded|commit   the event page.goto waits for
//   --probe on       after a stall, record page.url() and try one more goto (diagnosis only)
//   --ka on|off      off adds "Connection: close" (one request per connection)
//   --ctx new|reuse|page   new context per navigation | new page in one context | one page
//   --load N         N busy-loop processes (CPU contention)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const cfg = {
  name: arg('name', 'run'),
  coop: arg('coop', 'on'),
  ka: arg('ka', 'on'),
  ctx: arg('ctx', 'new'),
  workers: Number(arg('workers', '2')),
  seconds: Number(arg('seconds', '60')),
  load: Number(arg('load', '0')),
  timeoutMs: Number(arg('timeout', '10000')),
  until: arg('until', 'load'),
  probe: arg('probe', 'off'),
  port: Number(arg('port', '4400')),
  out: arg('out', 'out'),
};

const root = fileURLToPath(new URL('../../', import.meta.url)); // web/
const require = createRequire(join(root, 'apps/web/'));
const { webkit } = require('@playwright/test');

// --- the site and its headers ---------------------------------------------------------------
const site = mkdtempSync(join(tmpdir(), 'goto-site-'));
mkdirSync(join(site, 'assets'));
writeFileSync(
  join(site, 'index.html'),
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>repro</title>' +
    '<link rel="stylesheet" href="/assets/a.css"><script type="module" src="/assets/a.js"></script>' +
    '</head><body><main>repro</main></body></html>',
);
writeFileSync(join(site, 'assets/a.css'), 'main{font:16px sans-serif}');
writeFileSync(join(site, 'assets/a.js'), 'document.documentElement.dataset.ready="1";');
let headers = readFileSync(join(root, 'apps/web/public/_headers'), 'utf8');
if (cfg.coop === 'off') headers = headers.replace(/^\s*Cross-Origin-Opener-Policy:.*\n/m, '');
else if (cfg.coop === 'unsafe-none' || cfg.coop === 'allow-popups')
  headers = headers.replace(
    /^(\s*Cross-Origin-Opener-Policy:).*$/m,
    `$1 ${cfg.coop === 'allow-popups' ? 'same-origin-allow-popups' : 'unsafe-none'}`,
  );
if (cfg.ka === 'off') headers = headers.replace(/^\/\*\n/m, '/*\n  Connection: close\n');
writeFileSync(join(site, '_headers'), headers);
const sentHeaders = headers
  .split('\n')
  .filter((l) => /Cross-Origin|Connection/.test(l))
  .map((l) => l.trim());

mkdirSync(cfg.out, { recursive: true });
const serverLog = join(cfg.out, `${cfg.name}.server.log`);
const server = spawn(process.execPath, [join(root, 'scripts/serve-dist.mjs'), site, String(cfg.port)], {
  env: { ...process.env, ORBITAL_SERVER_LOG: serverLog },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes('Serving') && resolve());
  server.on('exit', (c) => reject(new Error(`server exited ${c}`)));
});
const loads = Array.from({ length: cfg.load }, () =>
  spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }),
);

// --- the navigation loop --------------------------------------------------------------------
const url = (w, i) => `http://127.0.0.1:${cfg.port}/?n=${w}-${i}`;
const endAt = Date.now() + cfg.seconds * 1000;
const times = [];
const stalls = []; // page.goto timeouts only
const otherErrors = []; // any other navigation error
const setupErrors = []; // newContext / newPage / launch failed
const withTimeout = (p, ms) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('close timeout')), ms))]);

async function worker(w) {
  let browser = await webkit.launch();
  let shared;
  let sharedPage;
  for (let i = 0; Date.now() < endAt; i++) {
    let context;
    let page;
    try {
      if (cfg.ctx === 'new') {
        context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
        page = await context.newPage();
      } else if (cfg.ctx === 'reuse') {
        shared ??= await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
        page = await shared.newPage();
      } else {
        shared ??= await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
        sharedPage ??= await shared.newPage();
        page = sharedPage;
      }
      const t0 = Date.now();
      const startedAt = new Date(t0).toISOString();
      try {
        await page.goto(url(w, i), { waitUntil: cfg.until, timeout: cfg.timeoutMs });
        times.push(Date.now() - t0);
      } catch (e) {
        const message = String(e.message).split('\n')[0];
        const stall = { worker: w, iter: i, startedAt, ms: Date.now() - t0, error: message };
        if (!/Timeout \d+ms exceeded/.test(message)) {
          otherErrors.push(stall); // a crash or interrupted navigation is not a stall
          sharedPage = undefined;
          throw new Error('navigation error'); // handled below: replace the context
        }
        if (cfg.probe === 'on') {
          // Diagnosis only: what the page looks like, and whether one more navigation gets through.
          stall.urlAfterStall = page.url();
          const p0 = Date.now();
          try {
            await page.goto(url(w, `${i}-probe`), { waitUntil: cfg.until, timeout: 15000 });
            stall.probe = { ok: true, ms: Date.now() - p0 };
          } catch (e2) {
            stall.probe = { ok: false, ms: Date.now() - p0, error: String(e2.message).split('\n')[0] };
          }
        }
        stalls.push(stall);
        sharedPage = undefined; // do not reuse a page that may be wedged
      }
    } catch (e) {
      if (e.message !== 'navigation error') {
        setupErrors.push({ worker: w, iter: i, startedAt: new Date().toISOString(), error: String(e.message).split('\n')[0] });
        // The browser may be gone: start a new one so the worker does not log the same error until the end.
        await browser.close().catch(() => {});
        browser = await webkit.launch();
        shared = undefined;
        sharedPage = undefined;
      }
    } finally {
      try {
        if (cfg.ctx === 'new') await withTimeout(context?.close() ?? Promise.resolve(), 10000);
        else if (cfg.ctx === 'reuse') await withTimeout(page?.close() ?? Promise.resolve(), 10000);
      } catch {
        // a wedged context: replace the browser so the worker can go on
        await browser.close().catch(() => {});
        browser = await webkit.launch();
        shared = undefined;
        sharedPage = undefined;
      }
    }
  }
  await browser.close().catch(() => {});
}

const started = Date.now();
await Promise.all(Array.from({ length: cfg.workers }, (_, w) => worker(w)));
const elapsed = (Date.now() - started) / 1000;
for (const l of loads) l.kill();
await new Promise((r) => setTimeout(r, 600));
server.kill();

// --- match each stall with the server log ---------------------------------------------------
let log = [];
try {
  log = readFileSync(serverLog, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
} catch {
  /* no log */
}
// A stall is matched only when exactly one document request reached the server between 50 ms
// before and 100 ms after it started (the log keeps no query string); otherwise it is reported
// as ambiguous (other workers navigating at the same time) or unmatched (none).
for (const s of stalls) {
  const t0 = Date.parse(s.startedAt);
  const docs = log.filter((o) => o.event === 'req' && o.path === '/' && Date.parse(o.t) >= t0 - 50 && Date.parse(o.t) <= t0 + 100);
  if (docs.length !== 1) {
    s.server = docs.length === 0 ? 'unmatched: no document request in the window' : `ambiguous: ${docs.length} document requests in the window`;
    continue;
  }
  const req = docs[0];
  const mine = log.filter((o) => o.conn === req.conn);
  const fin = mine.find((o) => o.event === 'res-finish' && o.nth === req.nth);
  const until = t0 + cfg.timeoutMs;
  s.server = {
    conn: req.conn,
    nth: req.nth,
    arrivedAfterMs: Date.parse(req.t) - t0,
    finish: fin?.status ?? null,
    finishMs: fin?.ms ?? null,
    aborted: mine.some((o) => o.event === 'res-aborted'),
    // Later requests on the same connection (always 0 with --ka off), and on any other connection
    // until the timeout (other workers' pages also appear there when workers > 1).
    laterRequestsOnSameConnection: mine.filter((o) => o.event === 'req' && o.nth > req.nth && Date.parse(o.t) <= until).length,
    requestsOnOtherConnections: log.filter((o) => o.event === 'req' && o.conn !== req.conn && Date.parse(o.t) > Date.parse(req.t) && Date.parse(o.t) <= until).length,
  };
}
times.sort((a, b) => a - b);
const q = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))] ?? null;
const summary = {
  config: cfg,
  sentHeaders,
  runner: { node: process.version, playwright: require('@playwright/test/package.json').version, platform: process.platform },
  elapsedSeconds: Math.round(elapsed),
  navigations: times.length + stalls.length + otherErrors.length,
  stalls: stalls.length,
  otherNavigationErrors: otherErrors,
  setupErrors,
  stallsMatchedToOneRequest: stalls.filter((s) => typeof s.server === 'object').length,
  loadMs: { median: q(0.5), p95: q(0.95), p99: q(0.99), max: times.at(-1) ?? null },
  stallDetails: stalls,
  serverLog: { lines: log.length, requests: log.filter((o) => o.event === 'req').length, aborted: log.filter((o) => o.event === 'res-aborted').length },
};
writeFileSync(join(cfg.out, `${cfg.name}.json`), JSON.stringify(summary, null, 2));
console.log(
  `${cfg.name}: coop=${cfg.coop} until=${cfg.until} ka=${cfg.ka} ctx=${cfg.ctx} workers=${cfg.workers} load=${cfg.load} -> ${summary.navigations} navigations in ${summary.elapsedSeconds}s, ${summary.stalls} stalls (timeouts), ${otherErrors.length} other navigation errors, ${setupErrors.length} setup errors; load median ${summary.loadMs.median} ms, p99 ${summary.loadMs.p99} ms, max ${summary.loadMs.max} ms`,
);
for (const s of stalls) console.log('  stall', JSON.stringify(s));
process.exit(0);
