import { useCallback, useState } from 'react';

const KEY = 'arborous:held-to-arrange';

/** Whether this student has held a lecture to arrange before, and a way to note that they have. */
export function useHeldBefore(): [boolean, () => void] {
  const [held, setHeld] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  const mark = useCallback(() => {
    setHeld(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* storage refused: the hint simply keeps showing */
    }
  }, []);
  return [held, mark];
}
