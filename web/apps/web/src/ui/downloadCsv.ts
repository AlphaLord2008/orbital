/** The CSV download (WA-F15): one at a time, and it outlives the sheet that started it. */
import { create } from 'zustand';
import { runCsv } from '../sim/csv';
import type { RunResult } from '../sim/protocol';
import { useStore } from '../state/store';

export const useCsv = create<{
  state: 'idle' | 'preparing' | 'failed';
  /** Rows of the run being written. */
  rows: number;
}>()(() => ({ state: 'idle', rows: 0 }));

/** A failure belongs to the sheet it was reported in; an export in progress is not forgotten. */
export function dismissCsvFailure(): void {
  if (useCsv.getState().state === 'failed') useCsv.setState({ state: 'idle' });
}

function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export function downloadCsv(r: RunResult, filename: string, save = saveFile): void {
  if (useCsv.getState().state === 'preparing') return;
  useCsv.setState({ state: 'preparing', rows: r.x.length });
  useStore.getState().beginExport();
  runCsv(r)
    .then((blob) => {
      save(blob, filename);
      useCsv.setState({ state: 'idle' });
    })
    .catch((e: unknown) => {
      console.error(e);
      useCsv.setState({ state: 'failed' });
      // Said once, through the live region, so it is heard even with the sheet closed.
      useStore.getState().announce('The CSV could not be written.');
    })
    .finally(() => {
      useStore.getState().endExport();
    });
}
