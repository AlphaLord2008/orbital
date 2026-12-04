import { describe, expect, it } from 'vitest';
import { assertReadable, isReleased, ResultOwnership, resultBuffers } from './lifetime';
import { testResult } from './testResult';

const intact = (r: ReturnType<typeof testResult>) =>
  !isReleased(r) && resultBuffers(r).every((b) => b.byteLength > 0);
const freed = (r: ReturnType<typeof testResult>) =>
  isReleased(r) && resultBuffers(r).every((b) => b.byteLength === 0);

describe('result ownership: no premature release', () => {
  it('keeps the delivered result until a newer one has been shown', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    const b = testResult(2, 8);
    own.deliver(a);
    own.cache(a);
    own.shown(a);
    own.deliver(b);
    own.cache(b);
    own.uncache(a); // evicted while the UI has not yet rendered b
    expect(intact(a)).toBe(true);
    own.shown(b);
    expect(freed(a)).toBe(true);
    expect(intact(b)).toBe(true);
  });
  it('keeps a cached result that is no longer on screen', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    const b = testResult(2, 8);
    own.deliver(a);
    own.cache(a);
    own.deliver(b);
    own.shown(b);
    expect(intact(a)).toBe(true);
    own.uncache(a);
    expect(freed(a)).toBe(true);
  });
  it('keeps a result on screen that is not cached', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    own.deliver(a);
    own.shown(a);
    expect(intact(a)).toBe(true);
  });
  it('survives results delivered faster than they are shown, and a cache hit shown again', () => {
    const own = new ResultOwnership();
    const [a, b, c] = [testResult(1, 8), testResult(2, 8), testResult(3, 8)] as const;
    own.deliver(a);
    own.shown(a);
    own.deliver(b); // never rendered
    own.deliver(c);
    own.deliver(a); // back to a (cache hit) before anything rendered
    expect([a, b, c].every(intact)).toBe(true);
    own.shown(a);
    expect(intact(a)).toBe(true);
    expect(freed(b)).toBe(true);
    expect(freed(c)).toBe(true);
  });
});

// Characterisation: the public behaviour was already so; the change only avoids a duplicate entry.
describe('result ownership: repeated delivery', () => {
  it('delivering the result already newest does not retain anything extra', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    const b = testResult(2, 8);
    own.deliver(a);
    own.shown(a);
    own.deliver(a); // cache hit on the run already on screen: React will not re-commit it
    own.deliver(b);
    own.shown(b);
    expect(freed(a)).toBe(true);
    expect(intact(b)).toBe(true);
  });
});

describe('result ownership: active visualization', () => {
  it('a holder (the 3D scene between animation frames) keeps a superseded result readable', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    const b = testResult(2, 8);
    own.deliver(a);
    own.shown(a);
    const drop = own.hold(a);
    own.deliver(b);
    own.shown(b); // React has moved on; the scene has not drawn b yet
    expect(intact(a)).toBe(true);
    drop();
    expect(freed(a)).toBe(true);
    drop(); // idempotent
    expect(intact(b)).toBe(true);
  });
  it('waits for every holder', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    const one = own.hold(a);
    const two = own.hold(a);
    one();
    expect(intact(a)).toBe(true);
    two();
    expect(freed(a)).toBe(true);
  });
});

describe('result ownership: stale references', () => {
  it('a read after release is an error, never silently empty data', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    expect(() => {
      assertReadable(a);
    }).not.toThrow();
    own.discard(a);
    expect(() => {
      assertReadable(a);
    }).toThrow(/released/);
    expect(() => {
      own.deliver(a);
    }).toThrow(/released/);
    expect(() => {
      own.cache(a);
    }).toThrow(/released/);
    expect(() => own.hold(a)).toThrow(/released/);
  });
  it('discarding a result that someone owns does nothing', () => {
    const own = new ResultOwnership();
    const a = testResult(1, 8);
    own.deliver(a);
    own.discard(a);
    expect(intact(a)).toBe(true);
  });
});
