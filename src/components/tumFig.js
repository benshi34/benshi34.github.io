import { useLayoutEffect, useState } from 'react';

// Shared by the three drawn steps of the training pipeline (TumTaskSample, TumWarmStart, TumRl).

export const cx = (...c) => c.filter(Boolean).join(' ');

// One hue a kind of task, checked apart for colour-blind readers.
export const KIND_COLOR = { dec: '#3366cc', rec: '#f08c1a', ref: '#2bb0a0', sim: '#9c2f7e' };

// The element's width, kept current.
export function useWidth(ref) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const sync = () => setW(el.clientWidth);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

// What's picked for details: picking it again clears it, and any pick stops the pipeline's cycling.
export function useChoice(onPoke) {
  const [sel, setSel] = useState(null);
  const choose = (key) => {
    onPoke?.();
    setSel((s) => (s === key ? null : key));
  };
  return [sel, choose, setSel];
}

export function Detail({ d }) {
  return (
    <p className="ts-detail" aria-live="polite" hidden={!d}>
      {d && (
        <>
          <b>{d[0]}</b> {d[1]} {d[2] && <span>{d[2]}</span>}
        </>
      )}
    </p>
  );
}
