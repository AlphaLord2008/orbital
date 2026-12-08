import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { headersFor, instrumentServer, parseHeaders } from './serve-dist.mjs';

// The local server must apply _headers the way Cloudflare does, or e2e and Lighthouse
// would test a different policy from production.
const rules = parseHeaders(
  readFileSync(new URL('../apps/web/public/_headers', import.meta.url), 'utf8'),
);

describe('serve-dist _headers handling', () => {
  it('applies the CSP to every path', () => {
    for (const path of ['/', '/index.html', '/assets/index-abc.js', '/404.html']) {
      expect(headersFor(rules, path).get('content-security-policy')).toMatch(/^default-src 'self'/);
    }
  });

  it('never allows inline scripts or styles', () => {
    const csp = headersFor(rules, '/').get('content-security-policy') ?? '';
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
  });

  it('caches hashed assets immutably and revalidates the HTML entry', () => {
    expect(headersFor(rules, '/assets/index-abc.js').get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(headersFor(rules, '/').get('cache-control')).toBe('no-cache');
    expect(headersFor(rules, '/index.html').get('cache-control')).toBe('no-cache');
  });

  it('joins a header set by several matching rules with ", " (Cloudflare semantics)', () => {
    const r = parseHeaders('/*\n  X-Test: a\n/x\n  X-Test: b\n');
    expect(headersFor(r, '/x').get('x-test')).toBe('a, b');
    expect(headersFor(r, '/y').get('x-test')).toBe('a');
  });
});

describe('serve-dist request log (diagnostics only)', () => {
  it('records arrival, response and connection events, and no headers', async () => {
    const lines = [];
    const server = createServer((req, res) => {
      res.statusCode = req.url === '/missing' ? 404 : 200;
      res.setHeader('content-length', '2');
      res.end('ok');
    });
    instrumentServer(server, (l) => lines.push(JSON.parse(l)));
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address();
    const a = await fetch(`http://127.0.0.1:${port}/?v=1&k=1`, { headers: { 'x-secret': 'zzz' } });
    await a.text();
    const b = await fetch(`http://127.0.0.1:${port}/missing`);
    await b.text();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await new Promise((r) => setTimeout(r, 20));
    const events = lines.map((l) => l.event);
    expect(events.filter((e) => e === 'req')).toHaveLength(2);
    expect(events).toContain('conn-open');
    expect(events).toContain('conn-close');
    const finishes = lines.filter((l) => l.event === 'res-finish');
    expect(finishes.map((l) => l.status)).toEqual([200, 404]);
    expect(finishes[0]).toMatchObject({ method: 'GET', url: '/?v=1&k=1', length: '2' });
    for (const l of lines) expect(l.t).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(JSON.stringify(lines)).not.toContain('zzz');
    // keep-alive: both requests normally share a connection; nth counts them
    expect(lines.filter((l) => l.event === 'req').map((l) => l.nth)).toContain(1);
  });
});
