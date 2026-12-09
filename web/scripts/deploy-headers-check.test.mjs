import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Deploy workflow checks the served headers with grep lines in a step that GitHub runs under
// `bash -e`. A negated command (`! grep ...`) never stops a `bash -e` script, so a check written
// that way cannot fail. This test runs the real lines from deploy.yml against fixture headers, so
// a check that cannot fail is caught here instead of on the first real deployment.
const workflow = readFileSync(
  new URL('../../.github/workflows/deploy.yml', import.meta.url),
  'utf8',
);
const START = '          grep -qi "^content-security-policy';
const END = '          # The entry bundle must be found';
const start = workflow.indexOf(START);
const end = workflow.indexOf(END);
const checks = workflow
  .slice(start, end)
  .split('\n')
  .map((l) => l.replace(/^ {10}/, ''))
  .join('\n');

const GOOD = [
  'HTTP/2 200',
  "content-security-policy: default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self'",
  'x-content-type-options: nosniff',
  'strict-transport-security: max-age=31536000; includeSubDomains',
  '',
].join('\n');

function run(headers) {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-headers-'));
  try {
    writeFileSync(join(dir, 'headers.txt'), headers);
    writeFileSync(join(dir, 'step.sh'), checks);
    // The same shell invocation GitHub uses for a step with no `shell:` key.
    const r = spawnSync('bash', ['-e', 'step.sh'], { cwd: dir, encoding: 'utf8' });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('Deploy workflow: served-header checks', () => {
  it('finds the checks in deploy.yml', () => {
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    expect(checks).toContain('unsafe-inline');
  });

  it('extracts only header checks, and every one the step relies on', () => {
    // If a marker drifts or a line is inserted, the extraction could run curl, sleep or the asset
    // loop here; fail instead.
    const lines = checks
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l !== '' && !l.startsWith('#'));
    for (const l of lines) expect(l).toMatch(/^(if )?grep -qi /);
    for (const needle of [
      'content-security-policy',
      'unsafe-inline',
      'nosniff',
      'cross-origin-opener-policy',
    ]) {
      expect(checks).toContain(needle);
    }
  });

  it('keeps the step on the default shell, `bash -e`, that run() reproduces', () => {
    const at = workflow.indexOf('name: Check deployed headers');
    expect(at).toBeGreaterThan(0);
    const next = workflow.indexOf('\n      - ', at);
    const step = workflow.slice(at, next === -1 ? undefined : next);
    expect(step).not.toMatch(/^\s*shell:/m);
    expect(workflow).not.toMatch(/^defaults:/m);
  });

  it('passes headers that meet every check', () => {
    expect(run(GOOD).status).toBe(0);
  });

  // In these two, every check before the unsafe-inline one passes, so only that check can reject.
  it("fails when the CSP contains 'unsafe-inline'", () => {
    const bad = GOOD.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'");
    const r = run(bad);
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/unsafe-inline/i);
  });

  it("fails when 'unsafe-inline' appears in any case", () => {
    const bad = GOOD.replace("style-src 'self'", "style-src 'self' 'UNSAFE-INLINE'");
    expect(run(bad).status).not.toBe(0);
  });

  it("fails when 'unsafe-inline' is added to script-src (also stops the CSP prefix check)", () => {
    const bad = GOOD.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'");
    expect(run(bad).status).not.toBe(0);
  });

  it('fails when the CSP is missing or does not start as required', () => {
    expect(run(GOOD.replace("default-src 'self'", 'default-src *')).status).not.toBe(0);
    expect(run(GOOD.replace(/content-security-policy:.*\n/, '')).status).not.toBe(0);
  });

  it('fails when nosniff is missing', () => {
    expect(run(GOOD.replace('x-content-type-options: nosniff\n', '')).status).not.toBe(0);
  });

  // ADR-0006 amendment 4a: no Cross-Origin-Opener-Policy. Every earlier check passes in these, so
  // only the COOP check can reject them; any value counts, and the name in any case.
  it('fails when a Cross-Origin-Opener-Policy header is served', () => {
    const r = run(`${GOOD}cross-origin-opener-policy: same-origin\n`);
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/opener-policy/i);
  });

  it('fails for any Cross-Origin-Opener-Policy value, in any case', () => {
    expect(run(`${GOOD}Cross-Origin-Opener-Policy: unsafe-none\n`).status).not.toBe(0);
    expect(run(`${GOOD}CROSS-ORIGIN-OPENER-POLICY: same-origin-allow-popups\n`).status).not.toBe(0);
  });
});
