import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import data from '../data/tum-architecture.json';
import { Streamed, streamMs } from './streaming';

const FACES = `${process.env.PUBLIC_URL}/images/tum/faces`;
const [Y0, M0] = data.start.split('-').map(Number);
const MONTHS = data.lanes[0].counts.length;
const LANE = 5;
const LANE_GAP = 3;
const H = data.lanes.length * (LANE + LANE_GAP) - LANE_GAP;
const MAX = data.lanes.map((l) => Math.max(...l.counts));
const pct = (v) => {
  const [y, m, d] = v.cut.split('-').map(Number);
  return (((y - Y0) * 12 + (m - M0) + (d - 1) / 30) / MONTHS) * 100;
};
const day = (v) => `Dec 15, ${v.year}`;

// One version's run, as steps: the text arrives (typing itself out), goes in, each lookup, the reply comes out (typing
// itself out), a pause.
function schedule(v) {
  const gap = Math.min(700, 4200 / v.lookups.length);
  const sent = 600 + streamMs(data.question);
  const ev = [
    { at: 300, phase: 'ask' },
    { at: sent, phase: 'send' },
  ];
  v.lookups.forEach((_, i) => ev.push({ at: sent + 600 + i * gap, phase: 'look', look: i }));
  const end = sent + 600 + v.lookups.length * gap;
  ev.push({ at: end + 200, phase: 'answer' });
  ev.push({ at: end + 700, phase: 'done' });
  ev.push({ at: end + 4200 + streamMs(v.reply), phase: 'next' });
  return ev;
}

const ORDER = ['idle', 'ask', 'send', 'look', 'answer', 'done'];
const past = (phase, p) => ORDER.indexOf(phase) >= ORDER.indexOf(p);

function Strips({ fill, opacity }) {
  return (
    <svg className="arch-strips" viewBox={`0 0 ${MONTHS} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {data.lanes.map((lane, k) =>
        lane.counts.map((c, i) =>
          c ? (
            <rect
              key={`${k}-${i}`}
              x={i}
              y={k * (LANE + LANE_GAP)}
              width={1.05}
              height={LANE}
              fill={fill}
              fillOpacity={opacity * (0.14 + (0.86 * Math.log1p(c)) / Math.log1p(MAX[k]))}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

function Face({ year, size }) {
  return (
    <span className="arch-face" style={{ width: size, height: size }}>
      <img src={`${FACES}/${year}.jpg`} alt="" />
    </span>
  );
}

export default function TumArchitecture() {
  const ref = useRef(null);
  const [vi, setVi] = useState(0);
  const [state, setState] = useState({ phase: 'idle', look: -1 });
  const [visible, setVisible] = useState(false);
  const [still] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const v = data.versions[vi];

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // Before paint, so a new version's texts never show for a frame before its run starts.
  useLayoutEffect(() => {
    if (still) {
      setState({ phase: 'done', look: v.lookups.length - 1 });
      return undefined;
    }
    if (!visible) {
      setState({ phase: 'idle', look: -1 });
      return undefined;
    }
    setState({ phase: 'idle', look: -1 });
    const timers = schedule(v).map((e) =>
      setTimeout(() => {
        if (e.phase === 'next') setVi((i) => (i + 1) % data.versions.length);
        else setState((s) => ({ phase: e.phase, look: e.look ?? s.look }));
      }, e.at),
    );
    return () => timers.forEach(clearTimeout);
  }, [vi, visible, still, v]);

  const { phase, look } = state;
  const p = pct(v);
  const looking = phase === 'look';

  return (
    <figure className="arch" ref={ref} aria-label="A model inside a search harness, answering a message as you on a given date">
      <div className="arch-grid">
        <div className="arch-env">
          <div className="arch-label">Environment</div>
          <div className="arch-chat">
            <div className="arch-now">Now: {v.now}</div>
            <div key={`q${vi}`} className={`arch-bubble in${past(phase, 'ask') ? ' on' : ''}`}>
              <Streamed text={data.question} on={past(phase, 'ask')} />
            </div>
            <div key={`a${vi}`} className={`arch-bubble out${past(phase, 'answer') ? ' on' : ''}`}>
              <Streamed text={v.reply} on={past(phase, 'answer')} />
            </div>
          </div>
        </div>

        <div className="arch-wires" aria-hidden="true">
          <div className="arch-wire in">
            {phase === 'send' && <i key={`s${vi}`} className="arch-dot" />}
          </div>
          <div className="arch-wire out">
            {phase === 'answer' && <i key={`r${vi}`} className="arch-dot" />}
          </div>
        </div>

        <div className="arch-harness">
          <div className="arch-label">Search harness</div>
          <div className={`arch-model${looking ? ' busy' : ''}`}>
            <Face year={v.year} size={30} />
            <div>
              <div className="arch-model-name">Inkling 2 Mini</div>
              <div className="arch-model-sub">as you on {day(v)}</div>
            </div>
          </div>
          <div className="arch-link">
            <div className="arch-rail" aria-hidden="true">
              {looking && <i key={`l${vi}-${look}`} className="arch-ping" />}
            </div>
            <div className="arch-query">
              {look >= 0 ? (
                <>
                  <code key={`c${vi}-${look}`}>{v.lookups[look]}</code>
                  <span className="arch-count">
                    {look + 1}/{v.lookups.length}
                  </span>
                </>
              ) : (
                <span className="arch-query-wait">lookups</span>
              )}
            </div>
          </div>
          <div className="arch-lib" style={{ '--cut': `${p}%` }}>
            <Strips fill="#9a9a9a" opacity={0.45} />
            <div className="arch-before">
              <Strips fill="#257de0" opacity={1} />
            </div>
            {looking && (
              <div className="arch-scan-box" aria-hidden="true">
                <i key={`x${vi}-${look}`} className="arch-scan" />
              </div>
            )}
            <div className="arch-cut" />
            <div className="arch-cut-tag">{day(v)}</div>
          </div>
          <div className="arch-lib-key">
            <span>Your library</span>
            <span>only what was known by then</span>
          </div>
        </div>
      </div>

      <div className="arch-versions" role="group" aria-label="Version">
        {data.versions.map((w, i) => (
          <button key={w.year} type="button" aria-pressed={i === vi} onClick={() => setVi(i)}>
            {w.year}
          </button>
        ))}
      </div>
    </figure>
  );
}
