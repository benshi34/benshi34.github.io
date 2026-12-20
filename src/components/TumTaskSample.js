import { useMemo, useRef } from 'react';
import { cx, Detail, KIND_COLOR, useChoice, useWidth } from './tumFig';

// The pipeline's first step (TumPipeline), drawn in three beats: moments sampled across my history, each at its own date;
// labels put on them (an LLM curator keeps or drops a decision and flags the ones that need a lookup); then each set
// split once into a warm-start slice and an RL slice. The dots are made up. The counts in the details are the real
// sets' (the splits.py manifests and the lookup curator's).

const KINDS = [
  { k: 'dec', name: 'Decisions', color: KIND_COLOR.dec, how: 'Found by rule and kept by an LLM curator.', split: '1,171 warm · 5,361 RL' },
  { k: 'rec', name: 'Recall & people', color: KIND_COLOR.rec, how: 'Asked when their answer was true.', split: '62 warm · 255 RL' },
  { k: 'ref', name: 'Reflection', color: KIND_COLOR.ref, how: 'Posed at every training date.', split: '15 warm · 32 RL' },
  { k: 'sim', name: 'Simulated chats', color: KIND_COLOR.sim, how: 'Posed at every training date.', split: '80 warm · 329 RL' },
];
const KIND = Object.fromEntries(KINDS.map((k, i) => [k.k, { ...k, i }]));

const DETAIL = {
  ...Object.fromEntries(KINDS.map((k) => [k.k, [k.name, k.how, k.split]])),
  look: ['Needs a lookup', 'An LLM curator flags the decisions that need a fact from elsewhere in my library (417 of the 1,171 warm). Recall, people and reflection questions always do.'],
  warm: ['Warm start', 'Each set is split once; the teacher plays me on this slice first (step 2).'],
  rl: ['RL', 'The rest is for RL (step 3). No one chat is more than 15% of the RL draw.'],
};

// Time runs Jan 2019 to Dec 2026; u is the share of the way along.
const T0 = 2019;
const SPAN = 8;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 48 made-up moments: 22 decisions (5 the curator drops, 17 kept), 8 recall, 8 reflection, 10 simulated chats. About a fifth to a third of each set goes warm, as in the real splits.
function makeDots() {
  const r = rng(11);
  const specs = [];
  const add = (k, n, f) => {
    for (let i = 0; i < n; i += 1) specs.push({ k, ...f(i) });
  };
  add('dec', 5, (i) => ({ drop: true, look: i === 2 }));
  add('dec', 17, (i) => ({ warm: i < 4, look: i % 3 === 1 }));
  add('rec', 8, (i) => ({ warm: i < 2, look: true }));
  add('ref', 8, (i) => ({ warm: i < 3, look: true }));
  add('sim', 10, (i) => ({ warm: i < 2 }));
  for (let i = specs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [specs[i], specs[j]] = [specs[j], specs[i]];
  }
  // Spread out so no two touch, even at phone width.
  const DU = 12 / 300;
  const DV = 12 / 100;
  const placed = [];
  for (const s of specs) {
    let pick = null;
    for (let t = 0; t < 4000; t += 1) {
      const u = 0.005 + r() * 0.99;
      const v = r();
      pick = { u, v };
      if (placed.every((p) => ((p.u - u) / DU) ** 2 + ((p.v - v) / DV) ** 2 >= 1)) break;
    }
    placed.push({ ...s, ...pick });
  }
  return placed.map((d, i) => ({ ...d, i, group: d.drop ? null : d.warm ? 'warm' : 'rl' }));
}

const DOTS = makeDots();
const BY_TIME = [...DOTS].sort((a, b) => a.u - b.u).map((d) => d.i);
const RANK = Object.fromEntries(BY_TIME.map((i, n) => [i, n]));

const FIELD = [10, 106];
const BOX_TOP = 142;
const P = 14;
const BOXES = [
  { g: 'warm', name: 'Warm start', share: 0.34 },
  { g: 'rl', name: 'RL', share: 0.66 },
];

// Dots sit on the timeline, then in grids inside the two boxes; the boxes are as tall as their fullest grid needs.
function layout(W) {
  const x = (u) => 10 + u * (W - 20);
  const line = DOTS.map((d) => ({ x: x(d.u), y: FIELD[0] + d.v * (FIELD[1] - FIELD[0]) }));
  const split = line.map((p) => ({ ...p }));
  const gap = 8;
  const inner = W - gap * (BOXES.length - 1);
  let left = 0;
  const boxes = BOXES.map((b) => {
    const w = inner * b.share;
    const members = DOTS.filter((d) => d.group === b.g).sort((p, q) => KIND[p.k].i - KIND[q.k].i || p.u - q.u);
    const cols = Math.max(1, Math.floor((w - 16 + P - 8) / P));
    const rows = Math.ceil(members.length / cols);
    const box = { ...b, x: left, w, members, cols, gh: rows * P - (P - 8) };
    left += w + gap;
    return box;
  });
  const boxH = Math.max(72, 26 + Math.max(...boxes.map((b) => b.gh)) + 10);
  for (const b of boxes) {
    const gw = Math.min(b.members.length, b.cols) * P - (P - 8);
    const x0 = b.x + (b.w - gw) / 2 + 4;
    const y0 = BOX_TOP + 24 + (boxH - 24 - 8 - b.gh) / 2 + 4;
    b.members.forEach((d, j) => {
      split[d.i] = { x: x0 + (j % b.cols) * P, y: y0 + Math.floor(j / b.cols) * P, j };
    });
  }
  return { x, line, split, boxes, boxH, H: BOX_TOP + boxH };
}

export default function TumTaskSample({ n, onPoke }) {
  const board = useRef(null);
  const W = useWidth(board);
  const [sel, choose, setSel] = useChoice(onPoke);
  const L = useMemo(() => (W ? layout(W) : null), [W]);

  const lit = (d) => {
    if (sel == null) return true;
    if (KIND[sel]) return d.k === sel;
    if (sel === 'look') return d.look;
    return d.group === sel;
  };

  const pos = (i) => (n >= 3 && DOTS[i].group ? L.split[i] : L.line[i]);
  const detail = sel ? DETAIL[sel] : null;

  return (
    <div className="ts">
      <div
        className="ts-board"
        ref={board}
        style={L ? { height: L.H } : undefined}
        role="img"
        aria-label="Example: moments sampled across 2019 to 2026, labeled, then split into a warm-start slice and an RL slice"
        onClick={() => setSel(null)}
      >
        {L && (
          <>
            <div className="ts-years" aria-hidden="true">
              {Array.from({ length: SPAN }, (_, k) => T0 + k).map((y) => (
                <span key={y} style={{ left: L.x((y - T0 + 0.5) / SPAN) }}>
                  {W >= 480 ? y : `’${String(y).slice(2)}`}
                </span>
              ))}
            </div>
            {L.boxes.map((b) => (
              <button
                key={b.g}
                type="button"
                className={cx('ts-box', b.g, n >= 3 && 'live', sel === b.g && 'sel')}
                style={{ left: b.x, width: b.w, height: L.boxH }}
                aria-pressed={sel === b.g}
                onClick={(e) => {
                  e.stopPropagation();
                  choose(b.g);
                }}
              >
                {b.name}
              </button>
            ))}
            {DOTS.map((d) => {
              const p = pos(d.i);
              const delay = n >= 3 ? (d.group ? 80 + (p.j ?? 0) * 14 + BOXES.findIndex((b) => b.g === d.group) * 120 : 0) : n === 1 ? RANK[d.i] * 16 : 0;
              return (
                <span
                  key={d.i}
                  aria-hidden="true"
                  className={cx(
                    'ts-dot',
                    n >= 1 && 'on',
                    n >= 2 && d.look && !d.drop && 'ring',
                    n >= 2 && d.drop && 'drop',
                    n >= 3 && d.drop && 'gone',
                    !lit(d) && 'dim',
                  )}
                  style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, '--c': KIND[d.k].color, transitionDelay: `${delay}ms` }}
                />
              );
            })}
          </>
        )}
      </div>

      <div className="ts-legend">
        {KINDS.map((k) => (
          <button key={k.k} type="button" className="ts-key" aria-pressed={sel === k.k} onClick={() => choose(k.k)}>
            <i style={{ '--c': k.color }} />
            {k.name}
          </button>
        ))}
        <button type="button" className="ts-key" aria-pressed={sel === 'look'} onClick={() => choose('look')}>
          <i className="ring" />
          Needs a lookup
        </button>
      </div>
      <Detail d={detail} />
    </div>
  );
}
