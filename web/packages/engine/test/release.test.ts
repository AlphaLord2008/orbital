/**
 * Early release of a closed run's arrays (requirements-web-alpha §6.2: JS heap at the step
 * cap). When `propagateChunks` is closed before it returns its Trajectory, by
 * `generator.return()`, `generator.throw()` or its own error, it detaches the four state
 * arrays with `ArrayBuffer.prototype.transfer(0)`, so their memory is freed at once instead
 * of at the next garbage collection. A run that returns keeps its arrays intact.
 *
 * The internal arrays are observed by wrapping `ArrayBuffer.prototype.transfer`, so the
 * engine's public API is unchanged. No floating-point result is affected; the conformance
 * suite (C1–C8 against Python) and the analytic validation remain the reference for that.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { propagate, propagateChunks, RuntimeError, type Trajectory } from '../src/index';
import { initialState, MU, RE } from './helpers';

type Transfer = (this: ArrayBuffer, newByteLength?: number) => ArrayBuffer;
interface TransferCall {
  readonly buffer: ArrayBuffer;
  readonly byteLengthBefore: number;
  readonly newByteLength: number | undefined;
  readonly resultByteLength: number;
}

const proto = ArrayBuffer.prototype as ArrayBuffer & { transfer?: Transfer };
const descriptor = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'transfer');
const nativeTransfer = proto.transfer;
let calls: TransferCall[] = [];

/** Record every transfer while delegating to the native method. */
function spyOnTransfer(): void {
  const native = nativeTransfer;
  if (native === undefined) throw new Error('ArrayBuffer.prototype.transfer is missing');
  Object.defineProperty(ArrayBuffer.prototype, 'transfer', {
    configurable: true,
    writable: true,
    value: function (this: ArrayBuffer, newByteLength?: number): ArrayBuffer {
      const byteLengthBefore = this.byteLength;
      const result = native.call(this, newByteLength);
      calls.push({
        buffer: this,
        byteLengthBefore,
        newByteLength,
        resultByteLength: result.byteLength,
      });
      return result;
    },
  });
}

/** Simulate an environment without ArrayBuffer.prototype.transfer. */
function removeTransfer(): void {
  Object.defineProperty(ArrayBuffer.prototype, 'transfer', {
    configurable: true,
    writable: true,
    value: undefined,
  });
}

beforeEach(() => {
  calls = [];
});

afterEach(() => {
  if (descriptor) Object.defineProperty(ArrayBuffer.prototype, 'transfer', descriptor);
});

/** The four state arrays (x, y, vx, vy) of an n-step run were detached and freed. */
function expectReleased(nSteps: number): void {
  const bytes = 8 * (nSteps + 1);
  expect(calls).toHaveLength(4);
  expect(new Set(calls.map((c) => c.buffer)).size).toBe(4);
  for (const c of calls) {
    expect(c.byteLengthBefore).toBe(bytes);
    expect(c.newByteLength).toBe(0); // transfer() without 0 would move, not free, the memory
    expect(c.resultByteLength).toBe(0);
    expect(c.buffer.byteLength).toBe(0); // detached
  }
}

const KEYS = ['t', 'x', 'y', 'vx', 'vy'] as const;
const bytesOf = (a: Float64Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

/** Every array intact (not detached) and bit-identical to the reference run. */
function expectIntactAndIdentical(traj: Trajectory, ref: Trajectory): void {
  for (const key of KEYS) {
    expect(traj[key].length).toBe(ref[key].length);
    expect(traj[key].buffer.byteLength).toBe(traj[key].byteLength);
    expect(bytesOf(traj[key])).toEqual(bytesOf(ref[key]));
  }
  expect(traj.status).toBe(ref.status);
  expect(Object.is(traj.tEnd, ref.tEnd)).toBe(true);
  expect(traj.nStepsRequested).toBe(ref.nStepsRequested);
  expect(Object.is(traj.dt, ref.dt)).toBe(true);
}

/** Reference run with no transfer available: nothing can be detached on this path. */
function referenceRun(...args: Parameters<typeof propagate>): Trajectory {
  removeTransfer();
  try {
    return propagate(...args);
  } finally {
    if (descriptor) Object.defineProperty(ArrayBuffer.prototype, 'transfer', descriptor);
  }
}

describe('test environment', () => {
  it('provides ArrayBuffer.prototype.transfer (Node 26, Chromium, Firefox, WebKit)', () => {
    expect(typeof nativeTransfer).toBe('function');
  });
});

describe('a run closed before it returns releases its arrays', () => {
  const { r0, v0 } = initialState(400_000, 1.0);
  const n = 1_000;

  it('generator.return() after the first chunk detaches x, y, vx, vy', () => {
    spyOnTransfer();
    const gen = propagateChunks(r0, v0, 1.0, n, MU, RE, 100);
    expect(gen.next()).toEqual({ done: false, value: { stepsDone: 100, stepsTotal: n } });
    expect(calls).toHaveLength(0); // nothing released while the run is live
    const closed = (gen as Iterator<unknown>).return?.();
    expect(closed?.done).toBe(true);
    expectReleased(n);
    expect(gen.next().done).toBe(true); // closed for good
    expect(calls).toHaveLength(4);
  });

  it('generator.throw() detaches the arrays and rethrows the same error', () => {
    spyOnTransfer();
    const gen = propagateChunks(r0, v0, 1.0, n, MU, RE, 100);
    gen.next();
    const err = new Error('abandoned');
    expect(() => gen.throw(err)).toThrow(err);
    expectReleased(n);
  });

  it('a generator closed before it starts has allocated nothing to release', () => {
    spyOnTransfer();
    const gen = propagateChunks(r0, v0, 1.0, n, MU, RE, 100);
    (gen as Iterator<unknown>).return?.();
    expect(calls).toHaveLength(0);
  });

  it('a non-finite state still throws the same RuntimeError, and releases the arrays', () => {
    spyOnTransfer();
    // As Python's F7 test: a finite but absurd velocity overflows the position in step 1.
    const thrown = (() => {
      try {
        propagate([7e6, 0], [1e300, 0], 1e10, 5);
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect(thrown).toBeInstanceOf(RuntimeError);
    expect((thrown as RuntimeError).message).toBe('state became non-finite at step 1');
    expectReleased(5);
  });
});

describe('a run that returns keeps its arrays intact and bit-identical', () => {
  it('completed, single chunk', () => {
    const { r0, v0 } = initialState(400_000, 1.0);
    const ref = referenceRun(r0, v0, 1.0, 20_000);
    spyOnTransfer();
    const traj = propagate(r0, v0, 1.0, 20_000);
    expect(traj.status).toBe('completed');
    expect(calls).toHaveLength(0);
    expectIntactAndIdentical(traj, ref);
  });

  it('completed, chunked (7 steps), and return() after completion detaches nothing', () => {
    const { r0, v0 } = initialState(400_000, 1.1);
    const ref = referenceRun(r0, v0, 1.0, 20_000, MU, RE, 1_000_000);
    spyOnTransfer();
    const gen = propagateChunks(r0, v0, 1.0, 20_000, MU, RE, 7);
    let step = gen.next();
    let yields = 0;
    while (step.done !== true) {
      yields++;
      step = gen.next();
    }
    expect(yields).toBe(Math.floor(19_999 / 7));
    const traj = step.value;
    (gen as Iterator<unknown>).return?.();
    expect(calls).toHaveLength(0);
    expectIntactAndIdentical(traj, ref);
  });

  it.each([1_000_000, 3])('impact (arrays sliced), chunk = %i steps', (chunk) => {
    const { r0, v0 } = initialState(400_000, 0.9);
    const ref = referenceRun(r0, v0, 1.0, 100_000, MU, RE, 1_000_000);
    spyOnTransfer();
    const traj = propagate(r0, v0, 1.0, 100_000, MU, RE, chunk);
    expect(traj.status).toBe('impact');
    expect(traj.x.length).toBeLessThan(100_001);
    expect(calls).toHaveLength(0);
    expectIntactAndIdentical(traj, ref);
  });
});

describe('without ArrayBuffer.prototype.transfer the arrays are left to garbage collection', () => {
  it('return() closes the run without error', () => {
    removeTransfer();
    const { r0, v0 } = initialState(400_000, 1.0);
    const gen = propagateChunks(r0, v0, 1.0, 1_000, MU, RE, 100);
    gen.next();
    expect((gen as Iterator<unknown>).return?.().done).toBe(true);
  });

  it('a non-finite state throws the same RuntimeError', () => {
    removeTransfer();
    expect(() => propagate([7e6, 0], [1e300, 0], 1e10, 5)).toThrow(
      new RuntimeError('state became non-finite at step 1'),
    );
  });
});
