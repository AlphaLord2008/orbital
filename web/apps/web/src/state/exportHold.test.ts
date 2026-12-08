/**
 * New runs wait while a CSV is written (requirements §6.2: heap at the step cap), and nothing the
 * user asked for is lost: the latest inputs run when the export ends, however it ends.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FromWorker, ToWorker } from '../sim/protocol';
import { testResult } from '../sim/testResult';

class FakeWorker {
  static sent: ToWorker[] = [];
  static last: FakeWorker;
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror = null;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(m: ToWorker) {
    FakeWorker.sent.push(m);
  }
  terminate() {
    return undefined;
  }
}

async function setup() {
  vi.resetModules();
  vi.stubGlobal('Worker', FakeWorker);
  FakeWorker.sent = [];
  const { useStore } = await import('./store');
  const { downloadCsv, useCsv } = await import('../ui/downloadCsv');
  const { PRESETS } = await import('../sim/scenario');
  const runs = () => FakeWorker.sent.filter((m) => m.type === 'run');
  /** Answer the newest run request, as the worker would. */
  const answer = (m = runs().at(-1)) => {
    if (m?.type !== 'run') throw new Error('no run to answer');
    const result = { ...testResult(m.id, 8), id: m.id, run: m.run };
    FakeWorker.last.onmessage?.({ data: { type: 'result', result } });
  };
  const at = (km: number) => ({ ...PRESETS.V0.scenario, altitudeM: km * 1000 });
  const s = () => useStore.getState();
  s().setScenario(at(400));
  answer();
  const shownKm = () => (s().resultScenario?.altitudeM ?? 0) / 1000;
  return { useStore, s, runs, answer, at, shownKm, downloadCsv, useCsv };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('runs held during a CSV export', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });
  it('holds new inputs without losing them, and runs only the latest when the export ends', async () => {
    const t = await setup();
    t.s().beginExport();
    t.s().setScenario(t.at(500));
    t.s().setScenario(t.at(600));
    expect(t.runs()).toHaveLength(1);
    expect(t.s().held).toBe(true);
    expect(t.s().scenario.altitudeM).toBe(600_000);
    expect(t.shownKm()).toBe(400);
    t.s().endExport();
    expect(t.runs()).toHaveLength(2);
    expect(t.s().held).toBe(false);
    t.answer();
    expect(t.shownKm()).toBe(600);
  });
  it('starts nothing when nothing was asked for', async () => {
    const t = await setup();
    t.s().beginExport();
    t.s().endExport();
    expect(t.runs()).toHaveLength(1);
    expect(t.s().exporting).toBe(false);
  });
  it('stops a run already computing and starts it again afterwards', async () => {
    const t = await setup();
    t.s().setScenario(t.at(500));
    const interrupted = t.runs().at(-1);
    t.s().beginExport();
    expect(FakeWorker.sent.at(-1)?.type).toBe('cancel');
    expect(t.s().held).toBe(true);
    t.answer(interrupted); // arrives anyway: ignored
    expect(t.shownKm()).toBe(400);
    t.s().endExport();
    t.answer();
    expect(t.shownKm()).toBe(500);
  });
  it('reports inputs that cannot run at once, and does not run what they replaced', async () => {
    const t = await setup();
    t.s().beginExport();
    t.s().setScenario(t.at(500));
    t.s().setScenario({ ...t.at(500), dtS: 0.1, duration: { kind: 'seconds', s: 1e9 } });
    expect(t.s().error).toMatch(/budget/);
    expect(t.s().held).toBe(false);
    t.s().endExport();
    expect(t.runs()).toHaveLength(1);
    expect(t.s().error).toMatch(/budget/);
  });
  it('lets the user discard a held change', async () => {
    const t = await setup();
    t.s().beginExport();
    t.s().setScenario(t.at(500));
    t.s().cancelRun();
    expect(t.s().scenario.altitudeM).toBe(400_000);
    t.s().endExport();
    expect(t.runs()).toHaveLength(1);
  });
  it('resumes after the export succeeds', async () => {
    const t = await setup();
    const result = t.s().result;
    if (!result) throw new Error('no result');
    t.downloadCsv(result, 'a.csv', () => undefined);
    expect(t.s().exporting).toBe(true);
    t.s().setScenario(t.at(500));
    expect(t.runs()).toHaveLength(1);
    await settled();
    expect(t.s().exporting).toBe(false);
    expect(t.runs()).toHaveLength(2);
  });
  it('resumes after the export fails', async () => {
    const t = await setup();
    const result = t.s().result;
    if (!result) throw new Error('no result');
    t.downloadCsv(result, 'a.csv', () => {
      throw new Error('cannot save');
    });
    t.s().setScenario(t.at(500));
    await settled();
    expect(t.useCsv.getState().state).toBe('failed');
    expect(t.s().exporting).toBe(false);
    expect(t.runs()).toHaveLength(2);
    t.answer();
    expect(t.shownKm()).toBe(500);
  });
});

describe('a held change is announced', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });
  const said = 'Writing the CSV. Your latest change runs as soon as the file is ready.';
  it('once, through the live region, when the first change starts waiting', async () => {
    const t = await setup();
    t.s().beginExport();
    const before = t.s().announcement.seq;
    t.s().setScenario(t.at(500));
    expect(t.s().announcement).toEqual({ text: said, seq: before + 1 });
    t.s().setScenario(t.at(600));
    expect(t.s().announcement.seq).toBe(before + 1);
  });
  it('also when it is a run already computing that has to wait', async () => {
    const t = await setup();
    t.s().setScenario(t.at(500));
    const before = t.s().announcement.seq;
    t.s().beginExport();
    expect(t.s().announcement).toEqual({ text: said, seq: before + 1 });
  });
});
