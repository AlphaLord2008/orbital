import { beforeEach, describe, expect, it } from 'vitest';
import { testResult } from '../sim/testResult';
import { dismissCsvFailure, downloadCsv, useCsv } from './downloadCsv';

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('CSV download state (WA-F15)', () => {
  beforeEach(() => {
    useCsv.setState({ state: 'idle', rows: 0 });
  });
  it('runs one export at a time and reports the rows of the run being written', async () => {
    const saved: string[] = [];
    const save = (_: Blob, name: string) => saved.push(name);
    downloadCsv(testResult(1, 8), 'a.csv', save);
    downloadCsv(testResult(2, 9), 'b.csv', save); // ignored while the first is preparing
    expect(useCsv.getState()).toEqual({ state: 'preparing', rows: 8 });
    await settled();
    expect(saved).toEqual(['a.csv']);
    expect(useCsv.getState().state).toBe('idle');
  });
  it('is ready again after a failure, in writing or in saving', async () => {
    downloadCsv(testResult(3, 8), 'a.csv', () => {
      throw new Error('cannot save');
    });
    await settled();
    expect(useCsv.getState().state).toBe('failed');
    dismissCsvFailure();
    expect(useCsv.getState().state).toBe('idle');
  });
  it('does not forget an export in progress when the sheet closes', () => {
    downloadCsv(testResult(4, 8), 'a.csv', () => undefined);
    dismissCsvFailure();
    expect(useCsv.getState().state).toBe('preparing');
  });
});
