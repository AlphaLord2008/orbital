import { describe, expect, it } from 'vitest';
import { FIELDS } from './schema';
import { decodeScenario, encodeScenario, URL_MAX } from './url';

/**
 * Deterministic fuzzing of the share-link decoder (WA-E6, WA-F12; WA-8 release-quality checklist).
 * The generator is a fixed-seed PRNG, so every run builds the same inputs and a failure names the
 * case index and the exact query to replay. Nothing here relaxes a rule in url.ts: a link is either
 * read exactly or rejected with a message, never clamped, and decoding never throws.
 */

const SEED = 0x0b17a1;
const CASES = 4000;

/** mulberry32: small, fixed, platform-independent. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KEYS = ['v', 'h', 'k', 'dt', 'd', 'm'] as const;
const JUNK = [
  '',
  ' ',
  '0',
  '-1',
  '+5',
  '1e3',
  '1E3',
  '0x10',
  '1,5',
  '1.',
  '.5',
  '1..5',
  '١٢٣', // Arabic-Indic digits: not ASCII decimals
  'NaN',
  'Infinity',
  '-Infinity',
  'null',
  'undefined',
  '__proto__',
  'constructor',
  '1o',
  '10s',
  '10x',
  'o',
  's',
  '10',
  '%00',
  '%',
  '%ZZ',
  '%E0%A4%A',
  '\u0000',
  '\ud800', // lone surrogate
  '<script>alert(1)</script>',
  '../../etc/passwd',
  '9'.repeat(400),
  '0'.repeat(400) + '1',
  '1'.repeat(30) + '.' + '1'.repeat(30),
  'é'.repeat(100),
];
const SEPARATORS = ['&', '&&', ';', '&amp;', '#', '?'];

function pick<T>(r: () => number, xs: readonly T[]): T {
  return xs[Math.floor(r() * xs.length)] as T;
}

function validQuery(r: () => number): string {
  const h = (100 + Math.floor(r() * 99_900)) * 1000;
  const k = (0.5 + r() * 1.1).toFixed(3);
  const dt = (0.1 + r() * 299.9).toFixed(1);
  const d =
    r() < 0.5 ? `${(0.01 + r() * 999).toFixed(2)}o` : `${String(1 + Math.floor(r() * 1e6))}s`;
  return `?v=1&h=${String(h)}&k=${k}&dt=${dt}&d=${d}&m=${pick(r, ['a', 'e', 'x'])}`;
}

/** One hostile query: a valid one mutated, or built from junk values for the known keys. */
function hostileQuery(r: () => number): string {
  const style = Math.floor(r() * 6);
  if (style === 0) {
    // random bytes of printable and awkward characters
    const n = Math.floor(r() * 700);
    let s = '?';
    for (let i = 0; i < n; i++)
      s += String.fromCharCode(r() < 0.9 ? 32 + Math.floor(r() * 95) : Math.floor(r() * 0xffff));
    return s;
  }
  if (style === 1) {
    // valid query with one value replaced by junk
    const parts = validQuery(r).slice(1).split('&');
    const i = Math.floor(r() * parts.length);
    parts[i] = `${(parts[i] ?? '').split('=')[0] ?? ''}=${pick(r, JUNK)}`;
    return `?${parts.join('&')}`;
  }
  if (style === 2) {
    // valid query with a key dropped or repeated
    const parts = validQuery(r).slice(1).split('&');
    const i = Math.floor(r() * parts.length);
    if (r() < 0.5) parts.splice(i, 1);
    else parts.push(parts[i] ?? '');
    return `?${parts.join('&')}`;
  }
  if (style === 3) {
    // known keys with junk values and odd separators
    const n = 1 + Math.floor(r() * 8);
    const parts: string[] = [];
    for (let i = 0; i < n; i++) parts.push(`${pick(r, KEYS)}=${pick(r, JUNK)}`);
    return `?v=1${pick(r, SEPARATORS)}${parts.join(pick(r, SEPARATORS))}`;
  }
  if (style === 4) {
    // near the length limit, either side
    const base = validQuery(r);
    return (
      base + `&pad=${'x'.repeat(Math.max(0, URL_MAX - base.length - 5 + Math.floor(r() * 12) - 6))}`
    );
  }
  // values at and just beyond each range limit
  const edge = (lim: number) => String(lim * (r() < 0.5 ? 1 - 1e-9 : 1 + 1e-9));
  return `?v=1&h=${edge(pick(r, [FIELDS.altitude.min, FIELDS.altitude.max]) * 1000)}&k=${edge(pick(r, [FIELDS.k.min, FIELDS.k.max]))}&dt=${edge(pick(r, [FIELDS.dt.min, FIELDS.dt.max]))}&d=${edge(pick(r, [FIELDS.orbits.min, FIELDS.orbits.max]))}o`;
}

function corpus(): string[] {
  const r = prng(SEED);
  const out: string[] = [];
  for (let i = 0; i < CASES; i++) out.push(i % 5 === 0 ? validQuery(r) : hostileQuery(r));
  return out;
}

describe('share link v1: deterministic fuzzing (WA-E6)', () => {
  const queries = corpus();

  it('is reproducible: the same seed builds the same corpus', () => {
    expect(corpus()).toEqual(queries);
    expect(new Set(queries).size).toBeGreaterThan(CASES * 0.9);
  });

  it('never throws, always returns one of three shapes, and is a pure function', () => {
    let accepted = 0;
    let rejected = 0;
    queries.forEach((q, i) => {
      const where = `case ${String(i)}: ${JSON.stringify(q.slice(0, 120))}`;
      let d: ReturnType<typeof decodeScenario> | undefined;
      expect(() => {
        d = decodeScenario(q);
      }, where).not.toThrow();
      expect(decodeScenario(q), where).toEqual(d);
      if (d === undefined) return;
      if (d.ok === true) accepted++;
      if (d.ok === false) {
        rejected++;
        expect(d.message.length, where).toBeGreaterThan(0);
        // A message may quote at most the first 24 characters of a bad value, never the whole input.
        expect(d.message.length, where).toBeLessThan(200);
      } else if (d.ok !== true) {
        expect(d.ok, where).toBe('empty');
      }
    });
    // The corpus must exercise both outcomes, or the invariants below would pass vacuously.
    expect(accepted).toBeGreaterThan(100);
    expect(rejected).toBeGreaterThan(1000);
  });

  it('accepts only exact in-range values (never clamps) and re-encodes to the same scenario', () => {
    queries.forEach((q, i) => {
      const where = `case ${String(i)}: ${JSON.stringify(q.slice(0, 120))}`;
      const d = decodeScenario(q);
      if (d.ok !== true) return;
      const s = d.scenario;
      expect(q.length, where).toBeLessThanOrEqual(URL_MAX);
      for (const x of [s.altitudeM, s.k, s.dtS]) expect(Number.isFinite(x), where).toBe(true);
      expect(s.altitudeM, where).toBeGreaterThanOrEqual(FIELDS.altitude.min * 1000);
      expect(s.altitudeM, where).toBeLessThanOrEqual(FIELDS.altitude.max * 1000);
      expect(s.k, where).toBeGreaterThanOrEqual(FIELDS.k.min);
      expect(s.k, where).toBeLessThanOrEqual(FIELDS.k.max);
      expect(s.dtS, where).toBeGreaterThanOrEqual(FIELDS.dt.min);
      expect(s.dtS, where).toBeLessThanOrEqual(FIELDS.dt.max);
      const f = s.duration.kind === 'orbits' ? FIELDS.orbits : FIELDS.seconds;
      const v = s.duration.kind === 'orbits' ? s.duration.n : s.duration.s;
      expect(v, where).toBeGreaterThanOrEqual(f.min);
      expect(v, where).toBeLessThanOrEqual(f.max);
      // Exact: each decoded value is the number written in the link, not a clamped or rounded one.
      // (A repeated key reads its first value, as URLSearchParams.get does.)
      const p = new URLSearchParams(q);
      expect(s.altitudeM, where).toBe(Number(p.get('h')));
      expect(s.k, where).toBe(Number(p.get('k')));
      expect(s.dtS, where).toBe(Number(p.get('dt')));
      expect(v, where).toBe(Number((p.get('d') ?? '').slice(0, -1)));
      const again = decodeScenario(encodeScenario(s, d.mode ?? 'explore'));
      expect(again.ok, where).toBe(true);
      if (again.ok === true) expect(again.scenario, where).toEqual(s);
    });
  });

  it('rejects every link whose value sits just outside a limit', () => {
    const outside = [
      `?v=1&h=${String(FIELDS.altitude.min * 1000 - 1)}&k=1&dt=1&d=10o`,
      `?v=1&h=${String(FIELDS.altitude.max * 1000 + 1)}&k=1&dt=1&d=10o`,
      '?v=1&h=400000&k=0.499&dt=1&d=10o',
      '?v=1&h=400000&k=1.601&dt=1&d=10o',
      '?v=1&h=400000&k=1&dt=0.09&d=10o',
      '?v=1&h=400000&k=1&dt=300.1&d=10o',
      '?v=1&h=400000&k=1&dt=1&d=0.009o',
      '?v=1&h=400000&k=1&dt=1&d=1000.1o',
      '?v=1&h=400000&k=1&dt=1&d=0s',
      `?v=1&h=400000&k=1&dt=1&d=${String(FIELDS.seconds.max + 1)}s`,
    ];
    for (const q of outside) expect(decodeScenario(q).ok, q).toBe(false);
  });

  it('keeps the limits themselves valid (the boundary is inclusive)', () => {
    const inside = [
      `?v=1&h=${String(FIELDS.altitude.min * 1000)}&k=0.5&dt=0.1&d=0.01o`,
      `?v=1&h=${String(FIELDS.altitude.max * 1000)}&k=1.6&dt=300&d=1000o`,
      `?v=1&h=400000&k=1&dt=1&d=${String(FIELDS.seconds.max)}s`,
      '?v=1&h=400000&k=1&dt=1&d=1s',
    ];
    for (const q of inside) expect(decodeScenario(q).ok, q).toBe(true);
  });
});
