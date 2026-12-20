import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Streamed, streamMs } from './streaming';

// How much you change every six months: the same questions asked of you at each clock, six months apart, and a judge's
// 0-4 score of how different each answer is from six months before, less how different two answers from the same day
// are (so 0 is no change beyond noise). The line is the mean over questions, the wash its spread over resampled
// questions. On first view it draws in, then zooms to each peak and low in turn: the two yous either side, the question,
// both answers, and the phrases that changed (or, at a low, that stayed) marked. Tapping a point flies there too.

const M = { top: 26, right: 18, bottom: 60, left: 38 };
const MONTH = 30.44 * 864e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SAVED = new WeakMap(); // data -> where the viewer left it, kept across slides

const time = (date) => new Date(`${date}T12:00:00`).getTime();
const monthOf = (date) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const cx = (...c) => c.filter(Boolean).join(' ');
const mon = (date) => MONTHS[Number(date.slice(5, 7)) - 1];
// Six months, short: "Jun–Dec ’22", "Dec ’22–Jun ’23", "Jun ’26–now".
const range = (dates, i) => {
  const [a, b] = [dates[i], dates[i + 1]];
  if (b.version === 'now') return `${mon(a.date)} ’${a.date.slice(2, 4)}–now`;
  if (a.date.slice(0, 4) === b.date.slice(0, 4)) return `${mon(a.date)}–${mon(b.date)} ’${a.date.slice(2, 4)}`;
  return `${mon(a.date)} ’${a.date.slice(2, 4)}–${mon(b.date)} ’${b.date.slice(2, 4)}`;
};
const signed = (v) => (v > 0.005 ? `+${v.toFixed(1)}` : v < -0.005 ? `−${(-v).toFixed(1)}` : '0');

// A smooth line that turns only at its points (Fritsch-Carlson monotone cubic), so each peak and low is a point.
function smooth(pts) {
  const n = pts.length;
  const d = pts.slice(1).map((p, i) => (p.y - pts[i].y) / (p.x - pts[i].x));
  const m = pts.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const h0 = pts[i].x - pts[i - 1].x;
    const h1 = pts[i + 1].x - pts[i].x;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
  });
  let path = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1].x - pts[i].x) / 3;
    path += `C${pts[i].x + h},${pts[i].y + m[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - m[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return path;
}

// One text with the judge's phrases marked, as [text, tag] parts for Streamed.
function markParts(text, marks) {
  const spans = [];
  marks.forEach((m) => {
    let at = text.indexOf(m);
    while (at !== -1) {
      spans.push([at, at + m.length]);
      at = text.indexOf(m, at + m.length);
    }
  });
  spans.sort((a, b) => a[0] - b[0]);
  const out = [];
  let i = 0;
  spans.forEach(([s, e]) => {
    if (s < i) return;
    if (s > i) out.push([text.slice(i, s)]);
    out.push([text.slice(s, e), 'mark']);
    i = e;
  });
  if (i < text.length) out.push([text.slice(i)]);
  return out;
}

// An answer's texts type themselves out one after another (the two answers at once): when each starts, and how long
// the whole answer takes, in ms.
const GAP = 250;
const starts = (texts) => texts.map((_, n) => texts.slice(0, n).reduce((t, x) => t + streamMs(x) + GAP, 0));
const typingMs = (texts) => starts(texts).at(-1) + streamMs(texts.at(-1));

const Chevron = ({ left }) => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

const ZoomOut = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20M7.5 10.5h6" />
  </svg>
);

export default function ChangeOverTime({ data, photos }) {
  const { dates, series, stops, span } = data;
  const [saved] = useState(() => SAVED.get(data));
  const reduce = useRef(
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  ).current;

  const box = useRef(null);
  const root = useRef(null);
  const clip = useId().replace(/:/g, '');
  const [width, setWidth] = useState(640);
  const [visible, setVisible] = useState(false);
  const [drawn, setDrawn] = useState(saved?.drawn ?? false);
  const [at, setAt] = useState(saved?.at ?? null); // the stop zoomed to, or null for all of it
  const [settled, setSettled] = useState(true); // the zoom has arrived
  const [auto, setAuto] = useState(saved ? saved.auto : !reduce); // the first-view tour
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(null);

  const t0 = time(dates[0].date);
  const t1 = time(dates[dates.length - 1].date);
  const all = [t0 - 1.5 * MONTH, t1 + 1.5 * MONTH];
  const window_ = (k) => {
    const a = time(dates[stops[k].i].date);
    const b = time(dates[stops[k].i + 1].date);
    return [a - (b - a) / 2, b + (b - a) / 2]; // the two yous at a quarter and three quarters across
  };
  const [view, setView] = useState(() => (at == null ? all : window_(at)));
  const viewRef = useRef(view);
  viewRef.current = view;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => () => SAVED.set(data, { at, auto: false, drawn: true }), [data, at]);

  // Draw the line in the first time it's seen.
  useEffect(() => {
    if (visible && !drawn) setDrawn(true);
  }, [visible, drawn]);

  // Fly the view to the stop picked: out to all of it first when coming from another stop, then in. Before paint, so a
  // new stop's card never shows its answers for a frame before the zoom.
  useLayoutEffect(() => {
    const target = at == null ? all : window_(at);
    const from = viewRef.current;
    if (reduce) {
      setView(target);
      setSettled(true);
      return undefined;
    }
    const legs = [];
    const fromAll = Math.abs(from[1] - from[0] - (all[1] - all[0])) < MONTH;
    if (at != null && !fromAll) legs.push([all, 650]);
    legs.push([target, at == null ? 700 : 950]);
    setSettled(false);
    let raf = 0;
    let leg = 0;
    let start = null;
    let a = from;
    const step = (now) => {
      if (start == null) start = now;
      const [b, ms] = legs[leg];
      const e = ease(Math.min(1, (now - start) / ms));
      const ca = (a[0] + a[1]) / 2;
      const cb = (b[0] + b[1]) / 2;
      const wa = a[1] - a[0];
      const wb = b[1] - b[0];
      const w = wa * (wb / wa) ** e; // zoom at an even pace: the width moves geometrically
      // The centre moves as the width does, so the place zoomed to holds still on screen; a pan just eases.
      const c = ca + (cb - ca) * (Math.abs(wa - wb) > 1 ? (wa - w) / (wa - wb) : e);
      setView([c - w / 2, c + w / 2]);
      if (e < 1) raf = requestAnimationFrame(step);
      else if (++leg < legs.length) {
        a = b;
        start = null;
        raf = requestAnimationFrame(step);
      } else {
        setView(b);
        setSettled(true);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, width]);

  // The tour: a beat after the line draws, the first stop; each stop held for as long as its bar runs (see onEnd).
  useEffect(() => {
    if (!auto || !visible || !drawn || at != null || !settled) return undefined;
    const id = setTimeout(() => setAt(0), saved ? 300 : 1900);
    return () => clearTimeout(id);
  }, [auto, visible, drawn, at, settled, saved]);

  const next = () => {
    if (at == null || at >= stops.length - 1) {
      setAt(null);
      setAuto(false); // once through, then it rests on all of it
    } else setAt(at + 1);
  };
  const go = (k) => {
    setAuto(false);
    setDrawn(true);
    setAt(k);
  };

  const narrow = width < 440;
  const H = narrow ? 128 : 160;
  const lo = Math.min(0, ...series.map((s) => s.lo));
  const hi = Math.max(...series.map((s) => s.hi));
  const step = hi > 1.2 ? 0.5 : 0.25; // ticks; the bounds round to the nearest quarter, so no empty band of grid
  const yMin = Math.floor(lo / 0.25) * 0.25;
  const yMax = Math.ceil(hi / 0.25) * 0.25;
  const ticks = [];
  for (let v = Math.ceil(yMin / step) * step; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  const x = (t) => M.left + ((t - view[0]) / (view[1] - view[0])) * (width - M.left - M.right);
  const y = (v) => M.top + (1 - (v - yMin) / (yMax - yMin)) * H;
  const base = M.top + H;
  const mid = (i) => (time(dates[i].date) + time(dates[i + 1].date)) / 2;
  const pts = series.map((s, i) => ({ x: x(mid(i)), y: y(s.value) }));
  const line = smooth(pts);
  const top = smooth(series.map((s, i) => ({ x: x(mid(i)), y: y(s.hi) })));
  const bottom = smooth(series.map((s, i) => ({ x: x(mid(i)), y: y(s.lo) })).reverse());
  const band = `${top}L${bottom.slice(1)}Z`;
  const zoomed = at != null;
  const stop = zoomed ? stops[at] : null;
  const stopAt = new Map(stops.map((s, k) => [s.i, k]));
  const avg = series.reduce((t, s) => t + s.value, 0) / series.length;

  // The faces along the axis: one a year (each December, and now) across all of it; zoomed in, the two either side.
  const faces = dates.map((d, k) => {
    const end = zoomed && (k === stop.i || k === stop.i + 1);
    const yearly = d.version === 'now' || d.date.slice(5, 7) === '12';
    return { ...d, k, end, show: zoomed ? end : yearly };
  });

  // Reading time, plus the time the answers take to type out.
  const hold = stop
    ? Math.min(16, Math.max(7, 3 + (stop.a.texts.join('').length + stop.b.texts.join('').length) / 30)) +
      Math.max(typingMs(stop.a.texts), typingMs(stop.b.texts)) / 1000
    : 0;
  const shown = hover ?? (zoomed ? stop.i : null);

  return (
    <div className={cx('chg', zoomed && 'zoomed', drawn && 'drawn', narrow && 'narrow')} ref={root}>
      <div className="chg-head">
        <div className="chg-hero">
          <span className="chg-big">{span.toFixed(1)}</span>
          <span className="chg-of">of 4</span>
        </div>
        <div className="chg-sub">How different your answers are now from {monthOf(dates[0].date)}.</div>
      </div>

      <div className="chg-label">Change every six months, beyond same-day noise</div>
      <div className="chg-plot" ref={box} onPointerLeave={() => setHover(null)}>
        <svg width={width} height={base + M.bottom} role="img" aria-label={`How much your answers change every six months, ${monthOf(dates[0].date)} to now`}>
          <defs>
            <clipPath id={clip}>
              <rect x={M.left} y={0} width={Math.max(0, width - M.left - M.right)} height={base + 4} />
            </clipPath>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'chg-axis' : 'chg-grid'} />
              <text x={M.left - 8} y={y(v)} className="chg-tick" textAnchor="end" dominantBaseline="middle">
                {signed(v)}
              </text>
            </g>
          ))}
          <g clipPath={`url(#${clip})`}>
            {stop && (
              <g className={cx('chg-window', settled && 'in')}>
                {[stop.i, stop.i + 1].map((k) => (
                  <line key={k} x1={x(time(dates[k].date))} x2={x(time(dates[k].date))} y1={M.top - 6} y2={base} />
                ))}
              </g>
            )}
            <path d={band} className="chg-band" />
            <line x1={M.left} x2={width - M.right} y1={y(avg)} y2={y(avg)} className="chg-avg" />
            <text x={x(time(dates[0].date)) + 2} y={y(avg) - 5} className="chg-avg-label">
              average {signed(avg)}
            </text>
            <path d={line} className="chg-line" pathLength="1" />
            {series.map((s, i) => {
              const k = stopAt.get(i);
              const isStop = k != null;
              const on = zoomed && stop.i === i;
              return (
                <g key={i} className={cx('chg-pt', isStop && 'stop', on && 'on', hover === i && 'hover')}>
                  {on && <circle cx={pts[i].x} cy={pts[i].y} r={11} className="chg-pt-halo" />}
                  <circle cx={pts[i].x} cy={pts[i].y} r={isStop ? 5 : 3} className="chg-pt-dot" />
                </g>
              );
            })}
          </g>
          {/* Hit areas: a column per six months, so a hover finds the nearest; a stop's opens it. */}
          {!zoomed &&
            series.map((s, i) => {
              const a = i === 0 ? M.left : (pts[i - 1].x + pts[i].x) / 2;
              const b = i === series.length - 1 ? width - M.right : (pts[i].x + pts[i + 1].x) / 2;
              const k = stopAt.get(i);
              return (
                <rect
                  key={i}
                  x={a}
                  y={M.top - 10}
                  width={Math.max(0, b - a)}
                  height={H + 20}
                  className={cx('chg-hit', k != null && 'stop')}
                  onPointerEnter={() => setHover(i)}
                  onClick={k != null ? () => go(k) : undefined}
                  {...(k != null && {
                    tabIndex: 0,
                    role: 'button',
                    'aria-label': `Zoom in on ${monthOf(dates[i].date)} to ${monthOf(dates[i + 1].date)}`,
                    onFocus: () => setHover(i),
                    onBlur: () => setHover(null),
                    onKeyDown: (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        go(k);
                      }
                    },
                  })}
                />
              );
            })}
        </svg>

        {shown != null && (
          <div
            className={cx('chg-val', series[shown].value < 0 && 'below', zoomed && 'big')}
            style={{
              left: Math.min(Math.max(pts[shown].x, 60), width - 60),
              top: pts[shown].y + (series[shown].value < 0 ? 14 : -14),
            }}
            aria-hidden="true"
          >
            {!zoomed && (
              <span className="chg-val-when">{range(dates, shown)}</span>
            )}
            {signed(series[shown].value)}
          </div>
        )}

        {faces.map((f) => {
          const fx = x(time(f.date));
          if (fx < M.left - 30 || fx > width - M.right + 30) return null;
          return (
            <div
              key={f.version}
              className={cx('chg-stop', f.show && 'show', f.end && 'end')}
              style={{ left: fx, top: base + 9 }}
              aria-hidden="true"
            >
              <span className="chg-face">
                <img src={`${photos}/${f.photo}.jpg`} alt="" draggable={false} />
              </span>
              <span className="chg-year">
                {f.end
                  ? f.version === 'now'
                    ? 'Now'
                    : monthOf(f.date)
                  : f.version === 'now'
                    ? 'Now'
                    : narrow
                      ? `’${f.date.slice(2, 4)}`
                      : f.date.slice(0, 4)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="chg-detail" aria-live="polite">
        {stop ? (
          <div
            key={at}
            className={cx('chg-card', stop.kind, settled && 'in')}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
          >
            <div className="chg-card-head">
              <span className="chg-kind">
                <mark>{stop.kind === 'peak' ? 'What changed' : 'What stayed'}</mark>
              </span>
              <div className="chg-nav">
                <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous">
                  <Chevron left />
                </button>
                <button type="button" onClick={() => go(at + 1)} disabled={at === stops.length - 1} aria-label="Next">
                  <Chevron />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuto(false);
                    setAt(null);
                  }}
                  aria-label="Zoom out"
                >
                  <ZoomOut />
                </button>
              </div>
            </div>
            <div className="chg-q">{stop.question}</div>
            {/* The two answers under the two yous: the pair spans the plot, so each column sits under its face. */}
            <div className="chg-pair" style={narrow ? undefined : { marginLeft: M.left - 16, marginRight: M.right - 16 }}>
              {[stop.a, stop.b].map((ans, j) => (
                <div key={j} className="chg-ans">
                  {ans.texts.map((t, n) => (
                    <Streamed
                      key={n}
                      as="p"
                      className="chg-bubble"
                      parts={markParts(t, ans.marks)}
                      on={settled}
                      delay={starts(ans.texts)[n]}
                    />
                  ))}
                </div>
              ))}
            </div>
            {auto && settled && (
              <div className="chg-timer" aria-hidden="true">
                <i
                  key={at}
                  style={{ animationDuration: `${hold}s`, animationPlayState: paused || !visible ? 'paused' : 'running' }}
                  onAnimationEnd={next}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="chg-hint">
            <span className="chg-hint-label">Zoom in on</span>
            {stops.map((s, k) => (
              <button key={k} type="button" className={cx('chg-chip', s.kind)} onClick={() => go(k)}>
                <span className="chg-chip-dot" aria-hidden="true" />
                {range(dates, s.i)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
