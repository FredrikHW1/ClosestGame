import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { serverNow } from '../net';
import { CATEGORIES } from '../game/constants';

/** re-renders every `ms` and returns the server-synced time */
export function useServerNow(ms = 100, active = true) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}

export function usePrevious<T>(value: T) {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}

/** animates a number from `from` to `to` */
export function useCountUp(from: number, to: number, ms = 900, delay = 0) {
  const [v, setV] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const loop = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      const eased = 1 - Math.pow(1 - k, 3);
      setV(Math.round(from + (to - from) * eased));
      if (k < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms, delay]);
  return v;
}

export function categoryLabel(id: string, customLabel?: string) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? customLabel ?? id;
}

/** stable pseudo-random number in [0,1) from a string */
export function hashUnit(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** jumps to the top of the page whenever `key` changes (a new screen or step opened) */
export function useScrollTop(key: string) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}
