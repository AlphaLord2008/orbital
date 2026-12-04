/** The CSV download (WA-F15): one at a time, and it outlives the sheet that started it. */
import { create } from 'zustand';
import { runCsv } from '../sim/csv';
import type { RunResult } from '../sim/protocol';
import { useStore } from '../state/store';

export const useCsv = create<{ state: 'idle' | 'preparing' | 'failed' }>()(() => ({
  state: 'idle',
}));

export function downloadCsv(r: RunResult, filename: string): void {
  if (useCsv.getState().state === 'preparing') return;
  useCsv.setState({ state: 'preparing' });
  const { announce } = useStore.getState();
  runCsv(r).then(
    (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 10_000);
      useCsv.setState({ state: 'idle' });
    },
    (e: unknown) => {
      console.error(e);
      useCsv.setState({ state: 'failed' });
      announce('The CSV could not be written.');
    },
  );
}
