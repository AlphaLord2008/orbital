import { describe, expect, it, vi } from 'vitest';
import { CACHE_BYTES, resultBytes, SimClient } from './client';
import { isReleased, ResultOwnership } from './lifetime';
import type { FromWorker, RunResult, ToWorker } from './protocol';
import { STEP_BUDGET } from './scenario';
import { testResult } from './testResult';

function setup(limit?: number) {
  const sent: ToWorker[] = [];
  const worker = {
    postMessage: (m: ToWorker) => sent.push(m),
    terminate: () => undefined,
    onmessage: null as ((e: { data: FromWorker }) => void) | null,
    onerror: null,
  };
  const own = new ResultOwnership();
  const client = new SimClient({
    spawn: () => worker as unknown as Worker,
    ownership: own,
    ...(limit === undefined ? {} : { cacheBytes: limit }),
  });
  const got: { r: RunResult; cached: boolean }[] = [];
  const cb = {
    onProgress: () => undefined,
    onResult: (r: RunResult, cached: boolean) => got.push({ r, cached }),
    onError: vi.fn(),
  };
  /** Ask for the run of `r`; unless cached, answer as the worker would. */
  const ask = (r: RunResult) => {
    const before = sent.length;
    client.run(r.run, cb);
    const m = sent[before];
    if (m?.type === 'run')
      worker.onmessage?.({ data: { type: 'result', result: { ...r, id: m.id } } });
    return (got.at(-1) as { r: RunResult }).r;
  };
  return { client, worker, own, sent, got, cb, ask };
}

describe('result cache (60 MiB) and release', () => {
  it('limits the cache to 60 MiB, which still holds one run at the step budget', () => {
    expect(CACHE_BYTES).toBe(60 * 1024 * 1024);
    const n = STEP_BUDGET + 1;
    expect(5 * 8 * n + 3 * 4 * n).toBeLessThan(CACHE_BYTES);
  });
  it('releases an evicted result only after the new one is shown', () => {
    const a = testResult(1, 1000);
    const s = setup(resultBytes(a));
    const ra = s.ask(a);
    s.own.shown(ra);
    const rb = s.ask(testResult(2, 1000)); // evicts a
    expect(isReleased(ra)).toBe(false);
    s.own.shown(rb);
    expect(isReleased(ra)).toBe(true);
    expect(isReleased(rb)).toBe(false);
  });
  it('never serves a released result: an evicted input is recomputed', () => {
    const a = testResult(1, 1000);
    const s = setup(resultBytes(a));
    s.own.shown(s.ask(a));
    s.own.shown(s.ask(testResult(2, 1000)));
    const again = s.ask(testResult(1, 1000));
    expect(s.got.at(-1)?.cached).toBe(false);
    expect(isReleased(again)).toBe(false);
    expect(again.x.length).toBe(1000);
  });
  it('a cache hit hands back the same readable result', () => {
    const a = testResult(1, 1000);
    const s = setup(10 * resultBytes(a));
    const ra = s.ask(a);
    s.own.shown(ra);
    s.own.shown(s.ask(testResult(2, 1000)));
    const hit = s.ask(a);
    expect(hit).toBe(ra);
    expect(s.got.at(-1)?.cached).toBe(true);
    expect(isReleased(hit)).toBe(false);
  });
  it('releases a result larger than the cache once it leaves the screen', () => {
    const s = setup(1);
    const ra = s.ask(testResult(1, 1000));
    s.own.shown(ra);
    expect(isReleased(ra)).toBe(false);
    s.own.shown(s.ask(testResult(2, 1000)));
    expect(isReleased(ra)).toBe(true);
  });
  it('releases a superseded result that arrives late', () => {
    const s = setup();
    s.client.run(testResult(1, 100).run, s.cb);
    const first = s.sent[0];
    s.client.run(testResult(2, 100).run, s.cb);
    const late = { ...testResult(1, 100), id: first?.type === 'run' ? first.id : -1 };
    s.worker.onmessage?.({ data: { type: 'result', result: late } });
    expect(s.got).toHaveLength(0);
    expect(isReleased(late)).toBe(true);
    s.client.cancel();
  });
});
