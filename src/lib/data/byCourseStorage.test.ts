import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byCourseStorage } from './byCourseStorage';

type S = { byCourse: Record<string, { n: number }> };
const NAME = 'arborous:progress';

beforeEach(() => localStorage.clear());

describe('a store kept a lecture to a key', () => {
  it('reads the old whole form, and the first write moves it to one key a lecture', () => {
    localStorage.setItem(NAME, JSON.stringify({ state: { byCourse: { a: { n: 1 }, b: { n: 2 } } }, version: 0 }));
    const st = byCourseStorage<S>();
    const read = st.getItem(NAME) as { state: S; version: number };
    expect(read.state.byCourse).toEqual({ a: { n: 1 }, b: { n: 2 } });
    st.setItem(NAME, read);
    expect(JSON.parse(localStorage.getItem(`${NAME}/a`)!)).toEqual({ n: 1 });
    expect(JSON.parse(localStorage.getItem(`${NAME}/b`)!)).toEqual({ n: 2 });
    expect(JSON.parse(localStorage.getItem(NAME)!)).toEqual({ version: 0, rest: {} });
    // And a fresh start (a reload) reads it back whole.
    expect((byCourseStorage<S>().getItem(NAME) as { state: S }).state.byCourse).toEqual({ a: { n: 1 }, b: { n: 2 } });
  });

  it('writes only the lecture that changed', () => {
    const st = byCourseStorage<S>();
    const a = { n: 1 };
    st.setItem(NAME, { state: { byCourse: { a, b: { n: 2 } } }, version: 0 });
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    st.setItem(NAME, { state: { byCourse: { a, b: { n: 3 } } }, version: 0 });
    expect(spy.mock.calls.map((c) => c[0])).toEqual([`${NAME}/b`]);
  });

  it('drops a removed lecture’s key', () => {
    const st = byCourseStorage<S>();
    st.setItem(NAME, { state: { byCourse: { a: { n: 1 }, b: { n: 2 } } }, version: 0 });
    st.setItem(NAME, { state: { byCourse: { a: { n: 1 } } }, version: 0 });
    expect(localStorage.getItem(`${NAME}/b`)).toBeNull();
    expect((byCourseStorage<S>().getItem(NAME) as { state: S }).state.byCourse).toEqual({ a: { n: 1 } });
  });

  it('leaves the old form whole when it cannot all be moved', () => {
    const whole = JSON.stringify({ state: { byCourse: { a: { n: 1 }, b: { n: 2 } } }, version: 0 });
    localStorage.setItem(NAME, whole);
    const st = byCourseStorage<S>();
    const read = st.getItem(NAME) as { state: S; version: number };
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === `${NAME}/b`) throw new DOMException('full', 'QuotaExceededError');
      return real.call(this, k, v);
    });
    st.setItem(NAME, read);
    expect(localStorage.getItem(`${NAME}/a`)).toBeNull();
    expect(JSON.parse(localStorage.getItem(NAME)!).state.byCourse).toEqual({ a: { n: 1 }, b: { n: 2 } });
  });

  it('reads nothing as nothing', () => {
    expect(byCourseStorage<S>().getItem(NAME)).toBeNull();
  });
});
