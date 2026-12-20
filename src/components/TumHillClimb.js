import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

// The hill climb (q1_user_model slides/autoresearch_progress, Nov 26 - Dec 3): every model trained, in the order run, on
// three held-out scores. Faint dots are single runs, short dashes the mean of a version's seeds, the step line each
// size's running best; untrained models sit hollow at the left, off the line. A dot marks each point where a running
// best rose, and hovering a version names what it changed and its scores. The data is src/data/tum-hill-climb.json
// (slides/export_hill_climb.py). The figure shows Mini only (miniOnly below): Small's runs and the six versions run on
// Small alone are left out, and so are the teacher lines; untrained Small stays, as a dashed line to beat.

const M = { top: 18, right: 14, bottom: 30, left: 40 };
const SIZES = [{ key: 'Mini', label: 'Inkling 2 Mini', short: 'Mini' }];
const SAVED = new WeakMap();

const cx = (...c) => c.filter(Boolean).join(' ');

function fmt(kind, v) {
  if (kind === 'pct') return `${Math.round(v * 100)}%`;
  return v.toFixed(kind === 'num1' ? 1 : 2);
}

// Mini's versions only, renumbered in run order; each score keeps Mini's points and rises, drops the teacher lines, and
// gains a dashed line at untrained Small's score.
function miniOnly({ versions, metrics }) {
  const keep = versions.map((_, i) => metrics.some((m) => m.points.some((p) => p.x === i && p.size === 'Mini')));
  const at = [];
  let k = 0;
  keep.forEach((on, i) => {
    at[i] = on ? k++ : null;
  });
  return {
    versions: versions.filter((_, i) => keep[i]),
    metrics: metrics.map((m) => {
      const small = m.points.find((p) => p.size === 'Small' && p.kind === 'untrained');
      return {
        ...m,
        points: m.points.filter((p) => p.size === 'Mini').map((p) => ({ ...p, x: at[p.x] })),
        stops: m.stops
          .map((st) => ({ ...st, x: at[st.x], moves: st.moves.filter((mv) => mv.size === 'Mini') }))
          .filter((st) => st.x != null && st.moves.length),
        refs: [
          ...m.refs.filter((r) => !/teacher/i.test(r.label)),
          ...(small ? [{ label: 'Inkling 2 Small, untrained', v: small.v, right: true }] : []),
        ],
      };
    }),
  };
}

// Each size's line: its mean where a version has one, else its one run; the running best of that, as steps.
function bests(points) {
  const out = {};
  SIZES.forEach(({ key }) => {
    const line = new Map();
    points.filter((p) => p.size === key && p.kind === 'run').forEach((p) => line.set(p.x, p.v));
    points.filter((p) => p.size === key && p.kind === 'mean').forEach((p) => line.set(p.x, p.v));
    const xs = [...line.keys()].sort((a, b) => a - b);
    let best = -Infinity;
    out[key] = xs.map((x) => {
      best = Math.max(best, line.get(x));
      return { x, best, v: line.get(x) };
    });
  });
  return out;
}

export default function TumHillClimb({ data }) {
  const { versions, metrics } = useMemo(() => miniOnly(data), [data]);
  const last = versions.length - 1;
  const [saved] = useState(() => SAVED.get(data));

  const root = useRef(null);
  const box = useRef(null);
  const clip = useId().replace(/:/g, '');
  const [width, setWidth] = useState(640);
  const [visible, setVisible] = useState(false);
  const [drawn, setDrawn] = useState(saved?.drawn ?? false);
  const [mi, setMi] = useState(saved?.mi ?? 0); // the metric shown
  const [hover, setHover] = useState(null);

  const metric = metrics[mi];
  const stops = metric.stops;
  const view = [-0.7, last + 0.7];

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

  useEffect(() => () => SAVED.set(data, { mi, drawn: true }), [data, mi]);

  useEffect(() => {
    if (visible && !drawn) setDrawn(true);
  }, [visible, drawn]);

  const pickMetric = (i) => {
    setDrawn(true);
    setHover(null);
    setMi(i);
  };

  const narrow = width < 440;
  const H = narrow ? 170 : 210;
  const vals = [...metric.points.map((p) => p.v), ...metric.refs.map((r) => r.v)];
  const span = Math.max(...vals) - Math.min(...vals);
  const tickStep = metric.fmt === 'pct' ? 0.2 : metric.fmt === 'num1' ? 1 : 0.1;
  const yMin = Math.max(0, Math.floor((Math.min(...vals) - span * 0.06) / tickStep) * tickStep);
  const yMax = Math.ceil((Math.max(...vals) + span * 0.06) / tickStep) * tickStep;
  const every = tickStep * (narrow && metric.fmt !== 'pct' ? 2 : 1);
  const ticks = [];
  for (let v = Math.ceil(yMin / every - 1e-9) * every; v <= yMax + 1e-9; v += every) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  const x = (i) => M.left + ((i - view[0]) / (view[1] - view[0])) * (width - M.left - M.right);
  const y = (v) => M.top + (1 - (v - yMin) / (yMax - yMin)) * H;
  const base = M.top + H;
  const lines = bests(metric.points);
  const stopX = new Set(stops.map((s) => s.x));

  const stepPath = (pts) => {
    if (!pts.length) return '';
    let d = `M${x(pts[0].x)},${y(pts[0].best)}`;
    for (let i = 1; i < pts.length; i++) d += `H${x(pts[i].x)}V${y(pts[i].best)}`;
    return `${d}H${x(last + 0.7)}`;
  };

  // The note over the plot: what's hovered, else what the score is.
  const info = (() => {
    if (hover == null) return <span className="hc-what">{metric.what}</span>;
    const v = versions[hover];
    const here = SIZES.map((s) => {
      const p = lines[s.key].find((q) => q.x === hover);
      const u = metric.points.find((q) => q.x === hover && q.size === s.key && q.kind === 'untrained');
      const val = p ? p.v : u?.v;
      return val == null ? null : { ...s, val };
    }).filter(Boolean);
    return (
      <>
        <b>{v.tick}</b>
        <span className="hc-what">{v.what}</span>
        {here.map((s) => (
          <span key={s.key} className={cx('hc-val', s.key.toLowerCase())}>
            <i aria-hidden="true" />
            {s.short} {fmt(metric.fmt, s.val)}
          </span>
        ))}
      </>
    );
  })();

  // Labels under the axis: the versions where a best rose, none closer than 30px to the last one kept; and the one
  // hovered, clearing any within 30px of it.
  const labelled = new Set();
  let lastAt = -Infinity;
  versions.forEach((v, i) => {
    if (!stopX.has(i) || x(i) - lastAt < 30) return;
    labelled.add(i);
    lastAt = x(i);
  });
  const tickShown = (i) => (hover == null ? labelled.has(i) : i === hover || (labelled.has(i) && Math.abs(x(i) - x(hover)) >= 30));

  return (
    <figure className={cx('hc', drawn && 'drawn', narrow && 'narrow')} ref={root}>
      <div className="hc-head">
        <div className="hc-title">What we tried: 42 trained models, Nov 26 – Dec 3</div>
        <div className="hc-metrics" role="tablist" aria-label="Score">
          {metrics.map((m, i) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={i === mi}
              className={cx('hc-metric', i === mi && 'on')}
              onClick={() => pickMetric(i)}
            >
              {narrow ? m.short : m.label}
            </button>
          ))}
        </div>
        <div className="hc-legend" aria-hidden="true">
          <span className="mini">
            <i />
            Mini
          </span>
          <span className="untr">
            <i />
            untrained
          </span>
          <span className="best">
            <i />
            running best
          </span>
        </div>
      </div>

      <div className="hc-info" aria-live="polite">
        {info}
      </div>

      <div className="hc-plot" ref={box} onPointerLeave={() => setHover(null)}>
        <svg
          width={width}
          height={base + M.bottom}
          role="img"
          aria-label={`${metric.label} for each model trained, in the order run, with each size's running best`}
        >
          <defs>
            <clipPath id={clip}>
              <rect x={M.left - 6} y={0} width={Math.max(0, width - M.left - M.right + 12)} height={base + 2} />
            </clipPath>
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} className="hc-grid" />
              <text x={M.left - 8} y={y(v)} className="hc-tick" textAnchor="end" dominantBaseline="middle">
                {fmt(metric.fmt === 'num2' ? 'num1' : metric.fmt, v).replace(/^0(?=\.)/, '')}
              </text>
            </g>
          ))}
          <line x1={M.left} x2={width - M.right} y1={base} y2={base} className="hc-axis" />

          <g clipPath={`url(#${clip})`} key={metric.key}>
            {metric.refs.map((r) => {
              const a = r.from != null ? x(r.from) : M.left;
              const b = r.to != null ? x(r.to) : width - M.right;
              if (b < M.left || a > width - M.right) return null;
              const atRight = r.right || (r.from != null && r.to == null);
              return (
                <g key={r.label} className="hc-ref">
                  <line x1={Math.max(a, M.left)} x2={Math.min(b, width - M.right)} y1={y(r.v)} y2={y(r.v)} />
                  {/* Named at its left end, or at the right edge when it starts partway and runs off it (or asks
                      to, clear of the untrained dots at the left); under the line when another runs just above. */}
                  <text
                    x={atRight ? width - M.right - 2 : Math.max(a, M.left) + 4}
                    y={metric.refs.some((o) => o !== r && y(o.v) < y(r.v) && y(r.v) - y(o.v) < 14) ? y(r.v) + 13 : y(r.v) - 5}
                    textAnchor={atRight ? 'end' : 'start'}
                  >
                    {r.label} {fmt(metric.fmt, r.v)}
                  </text>
                </g>
              );
            })}
            {hover != null && (
              <rect
                className="hc-band"
                x={x(hover - 0.5)}
                y={M.top - 6}
                width={Math.max(0, x(hover + 0.5) - x(hover - 0.5))}
                height={H + 6}
              />
            )}
            {metric.points
              .filter((p) => p.kind === 'run')
              .map((p, k) => (
                <circle key={k} cx={x(p.x)} cy={y(p.v)} r={narrow ? 2.6 : 3.2} className={cx('hc-run', p.size.toLowerCase())} />
              ))}
            {metric.points
              .filter((p) => p.kind === 'mean')
              .map((p, k) => (
                <line
                  key={k}
                  x1={x(p.x) - 5}
                  x2={x(p.x) + 5}
                  y1={y(p.v)}
                  y2={y(p.v)}
                  className={cx('hc-mean', p.size.toLowerCase())}
                />
              ))}
            {['Mini'].map((s) => (
              <path key={s} d={stepPath(lines[s])} className={cx('hc-best', s.toLowerCase())} pathLength="1" />
            ))}
            {metric.points
              .filter((p) => p.kind === 'untrained')
              .map((p) => (
                <circle key={p.size} cx={x(0)} cy={y(p.v)} r={4.5} className={cx('hc-untr', p.size.toLowerCase())} />
              ))}
            {stops.map((s, k) =>
              s.moves.map((mv) => (
                <circle
                  key={`${k}${mv.size}`}
                  cx={x(s.x)}
                  cy={y(mv.after)}
                  r={hover === s.x ? 6 : 4.5}
                  className={cx('hc-up', mv.size.toLowerCase())}
                />
              )),
            )}
          </g>

          {versions.map(
            (v, i) =>
              tickShown(i) && (
                <text
                  key={i}
                  x={x(i)}
                  y={base + 16}
                  textAnchor="middle"
                  className={cx('hc-xtick', hover === i && 'on')}
                >
                  {v.tick}
                </text>
              ),
          )}

          {/* A column per version, for hover (a tap on a phone). */}
          {versions.map((v, i) => {
            const half = (x(1) - x(0)) / 2;
            return (
              <rect
                key={i}
                x={x(i) - half}
                y={M.top - 8}
                width={Math.max(0, half * 2)}
                height={H + 8}
                className="hc-hit"
                onPointerEnter={() => setHover(i)}
              />
            );
          })}
        </svg>
      </div>

    </figure>
  );
}
