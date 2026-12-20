import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// How a decentralized eval would run (the paragraphs above it): the experiment goes out to each participant's Mac as
// code, builds its tasks from their own Homecoming library and scores the model there, and only numbers come back.
// Every participant, count and score here is made up.

const PEOPLE = [
  { id: 'A', note: 'Texts back to 2016', from: 0, dots: 30, tasks: 212, score: 64 },
  { id: 'B', note: 'Mostly group chats', from: 0.1, dots: 27, tasks: 187, score: 58 },
  { id: 'C', note: 'Texts start in 2024', from: 0.8, dots: 8, tasks: 41, score: 49 },
  { id: 'D', note: 'Texts in two languages', from: 0.05, dots: 24, tasks: 158, score: 66 },
];
const AVG = Math.round(PEOPLE.reduce((s, p) => s + p.score, 0) / PEOPLE.length);
const PHASES = ['Send', 'Run on each Mac', 'Send back numbers'];

// A hash of k into [0, 1), so each library's dots land in the same places every time: spread evenly over the years it
// covers, each nudged a little.
const rnd = (k) => {
  let x = Math.imul(k ^ 0x5bd1e995, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca77);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
};
const LIBRARIES = PEOPLE.map((p, n) =>
  Array.from({ length: p.dots }, (_, i) => ({
    x: p.from + (1 - p.from) * (0.03 + (0.94 * (i + 0.5 + (rnd(n * 100 + i) - 0.5) * 0.7)) / p.dots),
    y: [0.3, 0.7][i % 2],
    at: rnd(n * 100 + i + 50),
  }))
);

const TRAVEL = 900;
const STEPS = 10;
const RUN = 2200;

const IDLE = {
  phase: 0,
  mac: PEOPLE.map(() => 'idle'),
  p: PEOPLE.map(() => 0),
  out: PEOPLE.map(() => 0),
  back: PEOPLE.map(() => 0),
  rows: PEOPLE.map(() => false),
  avg: false,
};
const DONE = {
  phase: 3,
  mac: PEOPLE.map(() => 'sent'),
  p: PEOPLE.map(() => 1),
  out: PEOPLE.map(() => 0),
  back: PEOPLE.map(() => 0),
  rows: PEOPLE.map(() => true),
  avg: true,
};

const set = (key, i, v) => (s) => ({ ...s, [key]: s[key].map((x, j) => (j === i ? v : x)) });

// Every change, as [time, update]. Chips: 0 hidden at the start, 1 waits there, 2 travels, 3 hidden at the end.
function schedule() {
  const ev = [[400, (s) => ({ ...s, phase: 1 })]];
  PEOPLE.forEach((_, i) => {
    const t = 400 + i * 140;
    ev.push([t, set('out', i, 1)], [t + 60, set('out', i, 2)]);
    ev.push([t + 60 + TRAVEL, (s) => set('mac', i, 'got')(set('out', i, 3)(s))]);
  });
  const run = 2200;
  ev.push([run, (s) => ({ ...s, phase: 2 })]);
  PEOPLE.forEach((_, i) => {
    const t = run + i * 180;
    ev.push([t, set('mac', i, 'run')]);
    for (let k = 1; k <= STEPS; k++) ev.push([t + (k * RUN) / STEPS, set('p', i, k / STEPS)]);
    ev.push([t + RUN + 150, set('mac', i, 'scored')]);
  });
  const send = run + (PEOPLE.length - 1) * 180 + RUN + 900;
  ev.push([send, (s) => ({ ...s, phase: 3 })]);
  PEOPLE.forEach((_, i) => {
    const t = send + i * 160;
    ev.push([t, set('mac', i, 'review')]);
    ev.push([t + 800, (s) => set('back', i, 1)(set('mac', i, 'sent')(s))], [t + 860, set('back', i, 2)]);
    ev.push([t + 860 + TRAVEL, (s) => set('rows', i, true)(set('back', i, 3)(s))]);
  });
  const avg = send + (PEOPLE.length - 1) * 160 + 860 + TRAVEL + 400;
  ev.push([avg, (s) => ({ ...s, avg: true })]);
  return { ev, loop: avg + 4500 };
}

function status(person, state, p) {
  if (state === 'got') return <>Experiment received</>;
  if (state === 'run') return <>Building tasks · {Math.round(p * person.tasks)}</>;
  if (state === 'scored') return <>Scored {person.tasks} tasks</>;
  if (state === 'review') return <>To send: {person.tasks} tasks · {person.score}%</>;
  if (state === 'sent') return <><span className="de-ok">✓</span> Sent {person.tasks} tasks · {person.score}%</>;
  return <>Library stays on this Mac</>;
}

// Where the chips run: from the experiment to each Mac, and from each Mac to the results.
function useWires(box, exp, macs, res) {
  const [g, setG] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current.getBoundingClientRect();
      const at = (el, edge) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - b.left + r.width / 2, y: (edge === 'top' ? r.top : r.bottom) - b.top };
      };
      const e = at(exp.current, 'bottom');
      const r = at(res.current, 'top');
      setG({
        w: b.width,
        h: b.height,
        out: macs.current.map((m) => [e, at(m, 'top')]),
        back: macs.current.map((m) => [at(m, 'bottom'), r]),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [box, exp, macs, res]);
  return g;
}

function Chip({ wire, state, children, className }) {
  if (!wire) return null;
  const [a, b] = wire;
  const pt = state >= 2 ? b : a;
  return (
    <span
      className={`de-chip ${className}${state === 1 || state === 2 ? ' on' : ''}${state === 2 ? ' go' : ''}`}
      style={{ transform: `translate(${pt.x}px, ${pt.y}px) translate(-50%, -50%)` }}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

function Flow({ s }) {
  const box = useRef(null);
  const exp = useRef(null);
  const res = useRef(null);
  const macs = useRef([]);
  const g = useWires(box, exp, macs, res);

  return (
    <div className="de-flow" ref={box}>
      {g && (
        <svg className="de-wires" width={g.w} height={g.h} aria-hidden="true">
          {[...g.out, ...g.back].map(([a, b], i) => (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          ))}
        </svg>
      )}

      <section className="de-card de-exp" ref={exp} aria-label="The experiment">
        <div className="de-kicker">Experiment</div>
        <div className="de-q">Do my decision rules work on other people?</div>
        <div className="de-parts">
          <span>Task builder</span>
          <span>Inkling 2 Mini</span>
          <span>Judge</span>
        </div>
      </section>

      <div className="de-macs">
        {PEOPLE.map((person, i) => {
          const state = s.mac[i];
          const lit = state === 'idle' || state === 'got' ? 0 : s.p[i];
          return (
            <section
              key={person.id}
              className={`de-card de-mac de-${state}`}
              ref={(el) => {
                macs.current[i] = el;
              }}
              aria-label={`Participant ${person.id}'s Mac`}
            >
              <div className="de-mac-top">
                <b>Participant {person.id}</b>
                <span>Homecoming</span>
              </div>
              <div className="de-note">{person.note}</div>
              <div className="de-lib" aria-hidden="true">
                {LIBRARIES[i].map((d, k) => (
                  <i
                    key={k}
                    className={d.at < lit ? 'lit' : undefined}
                    style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }}
                  />
                ))}
              </div>
              <div className="de-status" aria-live="polite">
                {status(person, state, s.p[i])}
              </div>
            </section>
          );
        })}
      </div>

      <section className="de-card de-res" ref={res} aria-label="What comes back">
        <div className="de-kicker">What comes back · same call, % of tasks</div>
        <ul className="de-rows">
          {PEOPLE.map((person, i) => (
            <li key={person.id} className={s.rows[i] ? 'on' : undefined}>
              <span className="de-who">{person.id}</span>
              <span className="de-bar">
                <b style={{ width: s.rows[i] ? `${person.score}%` : 0 }} />
              </span>
              <span className="de-num">{s.rows[i] ? `${person.score}%` : '–'}</span>
              <span className="de-n">{s.rows[i] ? `${person.tasks} tasks` : ''}</span>
            </li>
          ))}
        </ul>
        <div className={`de-avg${s.avg ? ' on' : ''}`}>
          Average across {PEOPLE.length} people: <b>{AVG}%</b>. Nothing else leaves anyone’s Mac.
        </div>
      </section>

      {PEOPLE.map((person, i) => (
        <Chip key={`o${person.id}`} wire={g?.out[i]} state={s.out[i]} className="de-code">
          {'{ }'}
        </Chip>
      ))}
      {PEOPLE.map((person, i) => (
        <Chip key={`b${person.id}`} wire={g?.back[i]} state={s.back[i]} className="de-score">
          {person.score}%
        </Chip>
      ))}
    </div>
  );
}

export default function TumDecentralized() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [round, setRound] = useState(0);
  const [s, setS] = useState(IDLE);
  const [still] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (still) {
      setS(DONE);
      return undefined;
    }
    setS(IDLE);
    if (!visible) return undefined;
    const { ev, loop } = schedule();
    const timers = ev.map(([at, f]) => setTimeout(() => setS(f), at));
    timers.push(setTimeout(() => setRound((r) => r + 1), loop));
    return () => timers.forEach(clearTimeout);
  }, [visible, still, round]);

  return (
    <figure className="de" ref={ref}>
      <figcaption className="de-head">
        <span className="de-title">How a decentralized eval would run</span>
      </figcaption>
      <ol className="de-phases" aria-hidden="true">
        {PHASES.map((p, i) => (
          <li key={p} className={s.phase === i + 1 ? 'on' : s.phase > i + 1 ? 'done' : undefined}>
            {p}
          </li>
        ))}
      </ol>
      <Flow key={round} s={s} />
    </figure>
  );
}
