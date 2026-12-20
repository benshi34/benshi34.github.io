import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from './conversationPlayer';

// Every chat in the Temporal User Models post types its texts out a character at a time, the way a person types:
// uneven keys, a beat between words, a pause after a comma or a sentence, now and then a hesitation; about 68
// characters a second. The rhythm looks random but is the same every time, so timings worked out ahead (streamMs) hold.
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const strokes = (text) => (graphemes ? Array.from(graphemes.segment(text), (s) => s.segment) : Array.from(text));
// A hash of k into [0, 1).
const rnd = (k) => {
  let x = Math.imul(k ^ 0x5bd1e995, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca77);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae3d);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};
const SPEED = 0.65; // shortens every wait: 1 would be about 44 characters a second
// The wait before key k of `ks` shows, in ms.
export const pace = (ks, k) => {
  const prev = ks[k - 1];
  const cur = ks[k];
  const s = k * 977 + cur.codePointAt(0);
  let t = 8 + rnd(s) * 16;
  if (prev === ' ') t += rnd(s + 1) * 26;
  if (cur === ' ' && /[.!?]/.test(prev)) t += 90 + rnd(s + 2) * 100;
  else if (cur === ' ' && /[,;:]/.test(prev)) t += 45 + rnd(s + 2) * 55;
  if (rnd(s + 3) < 0.04) t += 60 + rnd(s + 4) * 110;
  return Math.round(t * SPEED);
};
const typeMs = (ks) => ks.reduce((t, _, k) => (k ? t + pace(ks, k) : t), 0);
// How long a text takes to come in whole (its first character shows at once), in ms.
export const streamMs = (text) => typeMs(strokes(text));

// For a replay that steps through moments (TextYourselfDemo, FutureDemo): `ws`, the strokes of the text at `step`
// (null when that moment has none), typing while `playing`. `text` is that text so far (null when it isn't streaming:
// stopped, every text is whole); `streaming` is true until it's whole, and the replay waits for it.
export function useStepStream(step, ws, playing) {
  const [streamed, setStreamed] = useState({ step, ws, n: 1 });
  // A new moment starts its text over, set while rendering so nothing reads the last one's count (a replay reaching
  // the last text again would otherwise find it already whole and stop).
  const fresh = streamed.step !== step || streamed.ws !== ws;
  if (fresh) setStreamed({ step, ws, n: 1 });
  const n = fresh ? 1 : streamed.n;
  useEffect(() => {
    if (!playing || !ws) return undefined;
    let k = 1;
    let id;
    const more = () => {
      if (k >= ws.length) return;
      id = setTimeout(() => {
        k += 1;
        setStreamed({ step, ws, n: k });
        more();
      }, pace(ws, k));
    };
    more();
    return () => clearTimeout(id);
  }, [playing, step, ws]);
  const live = playing && !!ws;
  return { text: live ? ws.slice(0, n).join('') : null, streaming: live && n < ws.length };
}

const joinWords = (items, prefix) => {
  const runs = [];
  items.forEach(({ w, p, Wrap }) => {
    const last = runs[runs.length - 1];
    if (last && last.p === p) last.s += w;
    else runs.push({ p, Wrap, s: w });
  });
  return runs.map(({ p, Wrap, s }) => (Wrap ? <Wrap key={`${prefix}${p}`}>{s}</Wrap> : <Fragment key={`${prefix}${p}`}>{s}</Fragment>));
};

// For a figure on its own clock: a text that types itself out when `on` turns true (or its text changes while on),
// keeping its place from the start (the rest laid out unseen) so nothing around it moves. Whole when
// it starts out on, while off, and with reduced motion. `parts`: [text, tag] pairs, for marked spans (or just `text`);
// `delay`: ms before it starts, unseen until then; `within`: the most it may take, in ms (a longer text comes in
// faster); `as` and `className`: the element it is. While streaming it has the class `streaming`, so a highlight in it
// can wait for the whole text.
export function Streamed({ text, parts, on = true, delay = 0, within, as: Tag = 'span', className }) {
  const sig = parts ? parts.map(([t, wrap]) => `${wrap || ''}\u0001${t}`).join('\u0002') : text;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for parts / text
  const list = useMemo(() => (parts ?? [[text]]).flatMap(([t, Wrap], p) => strokes(t).map((w) => ({ w, p, Wrap }))), [sig]);
  const ks = useMemo(() => list.map((x) => x.w), [list]);
  const [n, setN] = useState(Infinity);
  const prev = useRef({ on, sig });
  useLayoutEffect(() => {
    const was = prev.current;
    prev.current = { on, sig };
    if (!on) {
      setN(Infinity);
      return undefined;
    }
    if ((was.on && was.sig === sig) || prefersReducedMotion()) return undefined;
    const total = typeMs(ks);
    const scale = within && total > within ? within / total : 1;
    setN(0);
    let k = 0;
    let id;
    const more = (wait) => {
      id = setTimeout(() => {
        k += 1;
        setN(k);
        if (k < ks.length) more(pace(ks, k) * scale);
      }, wait);
    };
    more(delay);
    return () => clearTimeout(id);
  }, [on, sig, list, ks, delay, within]);
  const shown = Math.min(n, list.length);
  const streaming = shown < list.length;
  return (
    <Tag
      className={[className, streaming && 'streaming'].filter(Boolean).join(' ') || undefined}
      style={shown === 0 ? { visibility: 'hidden' } : undefined}
      aria-busy={streaming || undefined}
    >
      {joinWords(list.slice(0, shown), 'v')}
      {streaming && (
        <span className="stream-rest" aria-hidden="true">
          {joinWords(list.slice(shown), 'r')}
        </span>
      )}
    </Tag>
  );
}
