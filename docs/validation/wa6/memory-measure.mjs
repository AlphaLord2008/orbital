// ORBITAL WA-6 memory measurement (requirements-web-alpha §6.2, heap at the step cap; ruling
// 2026-12-03: array buffers count; peak, without forced garbage collection; main thread and
// worker). A page console cannot see either, so this reads a Chromium browser over its remote
// debugging port. It only reads: it never forces a collection and never touches the page.
//
//   node memory-measure.mjs <part of the page URL> [debugging port, default 9222]
//
// Start it with the RC page open, perform the steps in device-validation.md M8, then press
// Ctrl+C. A transferred buffer belongs to one thread at a time, so the two sums can be added.
const [match, port = '9222'] = process.argv.slice(2);
if (!match) throw new Error('usage: node memory-measure.mjs <part of the page URL> [port]');

const { webSocketDebuggerUrl } = await (
  await fetch(`http://127.0.0.1:${port}/json/version`)
).json();
const ws = new WebSocket(webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = () => reject(new Error('could not connect to the browser'));
});

let id = 0;
const waiting = new Map();
const workers = new Set();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) {
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  } else if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'worker') {
    workers.add(m.params.sessionId);
  } else if (m.method === 'Target.detachedFromTarget') {
    workers.delete(m.params.sessionId);
  }
};
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    const i = ++id;
    waiting.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
    setTimeout(() => resolve({}), 5000); // a thread that has gone away never answers
  });

const targets = (await send('Target.getTargets')).result.targetInfos;
const page = targets.find((t) => t.type === 'page' && t.url.includes(match));
if (!page) throw new Error(`no open page whose URL contains "${match}"`);
const main = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).result
  .sessionId;
await send(
  'Target.setAutoAttach',
  { autoAttach: true, waitForDebuggerOnStart: false, flatten: true },
  main,
);
const version = (await send('Browser.getVersion')).result.product;

const read = async (session) => {
  const r = (await send('Runtime.getHeapUsage', {}, session)).result;
  return r ? { heap: r.usedSize / 1e6, buffers: r.backingStorageSize / 1e6 } : null;
};

let running = true;
let samples = 0;
let withWorker = 0;
let peak = { totalMB: 0 };
let safePeakMB = 0;
/** The last two readings, to judge the middle one against its neighbours' worker figures. */
const recent = [];
let last = Date.now();
let longestGapMs = 0;
process.on('SIGINT', () => {
  running = false;
});
console.log(`Sampling ${page.url} in ${version}. Perform the steps, then press Ctrl+C.`);
while (running) {
  const [m, ...w] = await Promise.all([read(main), ...[...workers].map(read)]);
  const now = Date.now();
  longestGapMs = Math.max(longestGapMs, now - last);
  last = now;
  if (m) {
    const sum = (key) => w.reduce((a, x) => a + (x?.[key] ?? 0), 0);
    const totalMB = m.heap + m.buffers + sum('heap') + sum('buffers');
    samples++;
    recent.push({ main: m.heap + m.buffers, worker: sum('heap') + sum('buffers') });
    if (recent.length > 3) recent.shift();
    if (recent.length === 3)
      safePeakMB = Math.max(safePeakMB, recent[1].main + Math.min(...recent.map((x) => x.worker)));
    if (w.some(Boolean)) withWorker++;
    if (totalMB > peak.totalMB)
      peak = {
        totalMB,
        mainHeapMB: m.heap,
        mainBuffersMB: m.buffers,
        workerHeapMB: sum('heap'),
        workerBuffersMB: sum('buffers'),
      };
  }
  await new Promise((resolve) => setTimeout(resolve, 5));
}
console.log(
  JSON.stringify({
    browser: version,
    url: page.url,
    samples,
    samplesIncludingWorker: withWorker,
    longestGapMs,
    peak: Object.fromEntries(Object.entries(peak).map(([k, v]) => [k, Math.round(v)])),
    safePeakMB: Math.round(safePeakMB),
    limitMB: 250,
  }),
);
ws.close();
process.exit(0);
