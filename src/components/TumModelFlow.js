import { useEffect, useRef, useState } from 'react';
import data from '../data/tum-architecture.json';
import Formula from './TumFormula';
import { prefersReducedMotion } from './conversationPlayer';
import { Streamed, streamMs } from './streaming';

// The architecture as a flow chart: the situation and the time go in, the model searches your library (only what's
// before that time) and reads what comes back, and the output comes out. The circled 1 and 2 are the two things
// training teaches, as numbered in the list above. While it's on screen, a dot traces each hop in turn: both inputs,
// a few lookups (each query shows in the library), then the reply, which types itself out; then it starts over.

const RUN = data.versions.find((v) => v.year === 2024);
const LOOKUPS = RUN.lookups.slice(0, 3);
const REPLY = 'Honestly, probably actually making a game…';

const LOOK0 = 1150; // first query leaves the model
const LOOK = 1250; // one query and its memories coming back
const OUT = LOOK0 + LOOKUPS.length * LOOK + 100;
const NEXT = OUT + 650 + streamMs(REPLY) + 3200;

function schedule() {
  const ev = [{ at: 250, phase: 'in' }];
  LOOKUPS.forEach((_, i) => {
    ev.push({ at: LOOK0 + i * LOOK, phase: 'q', i });
    ev.push({ at: LOOK0 + i * LOOK + 600, phase: 'r', i });
  });
  ev.push({ at: OUT, phase: 'out' });
  ev.push({ at: OUT + 650, phase: 'done' });
  ev.push({ at: NEXT, phase: 'next' });
  return ev;
}

const Var = ({ s }) => (
  <Formula name={`(${s})`}>
    <mo>(</mo>
    <mi>{s}</mi>
    <mo>)</mo>
  </Formula>
);

const Step = ({ n, on }) => (
  <span className={`flow-step${on ? ' on' : ''}`} aria-label={`Step ${n}`}>
    {n}
  </span>
);

// An arrow with a dot that runs along it while `on` (keyed by `k`, so each hop starts the dot from the top).
const Dot = ({ on, k }) => (on ? <i key={k} className="flow-dot" /> : null);

export default function TumModelFlow() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [run, setRun] = useState(0);
  const [still] = useState(() => typeof window !== 'undefined' && prefersReducedMotion());
  const [{ phase, i }, setState] = useState(() => (still ? { phase: 'done', i: LOOKUPS.length - 1 } : { phase: 'idle', i: -1 }));

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (still) return undefined;
    setState({ phase: 'idle', i: -1 });
    if (!visible) return undefined;
    const timers = schedule().map((e) =>
      setTimeout(() => {
        if (e.phase === 'next') setRun((r) => r + 1);
        else setState((s) => ({ phase: e.phase, i: e.i ?? s.i }));
      }, e.at),
    );
    return () => timers.forEach(clearTimeout);
  }, [visible, run, still]);

  const looking = phase === 'q' || phase === 'r';
  const answered = phase === 'done';
  const k = `${run}-${i}`;

  return (
    <figure
      className="flow"
      ref={ref}
      aria-label="Flow chart: the situational context and the time go into the model; the model sends SQL queries to your library, which holds only what came before that time, and gets memories back; then it outputs your response."
    >
      <div className="flow-grid">
        <div className={`flow-box flow-c${phase === 'in' ? ' on' : ''}`}>
          <div className="flow-name">
            Situational context <Var s="c" />
          </div>
          <div className="flow-eg">“What’s something you’ve wanted to do for a long time and haven’t?”</div>
        </div>
        <div className={`flow-box flow-t${phase === 'in' ? ' on' : ''}`}>
          <div className="flow-name">
            Time <Var s="t" />
          </div>
          <div className="flow-eg">Dec 15, 2024</div>
        </div>

        <div className={`flow-down flow-down-c${phase === 'in' ? ' on' : ''}`} aria-hidden="true">
          <Dot on={phase === 'in'} k={`c${run}`} />
        </div>
        <div className={`flow-down flow-down-t${phase === 'in' ? ' on' : ''}`} aria-hidden="true">
          <span className="flow-tag">cutoff</span>
          <Dot on={phase === 'in'} k={`t${run}`} />
        </div>

        <div className="flow-harness" aria-hidden="true">
          <span>Search harness</span>
        </div>

        <div className={`flow-box flow-model${phase === 'r' ? ' on' : ''}`}>
          <div className="flow-name">Model</div>
        </div>

        <div className="flow-loop" aria-hidden="true">
          <div className={`flow-right${phase === 'q' ? ' on' : ''}`}>
            <span className="flow-tag">SQL query</span>
            <Dot on={phase === 'q'} k={`q${k}`} />
          </div>
          <Step n={1} on={looking} />
          <div className={`flow-left${phase === 'r' ? ' on' : ''}`}>
            <span className="flow-tag">memories</span>
            <Dot on={phase === 'r'} k={`r${k}`} />
          </div>
        </div>

        <div className={`flow-db${phase === 'q' ? ' on' : ''}`}>
          <svg className="flow-db-shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M1 12 V88 A49 11 0 0 0 99 88 V12" vectorEffect="non-scaling-stroke" />
            <ellipse cx="50" cy="12" rx="49" ry="11" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="flow-name">Your library</div>
          <div className="flow-sub">
            <Formula name="history" label="History before time t">
              <msub>
                <mi>H</mi>
                <mrow>
                  <mo lspace="0em" rspace="0em">&lt;</mo>
                  <mi>t</mi>
                </mrow>
              </msub>
            </Formula>
            : everything before the cutoff
          </div>
          <div className="flow-query-row" aria-hidden="true">
            {i >= 0 && (
              <code key={k} className="flow-query">
                {LOOKUPS[i]}
              </code>
            )}
          </div>
        </div>

        <div className={`flow-down flow-down-a${phase === 'out' ? ' on' : ''}`} aria-hidden="true">
          <Step n={2} on={phase === 'out' || answered} />
          <Dot on={phase === 'out'} k={`a${run}`} />
        </div>

        <div className={`flow-box flow-a${answered ? ' on' : ''}`}>
          <div className="flow-name">
            Output <Var s="a" />
          </div>
          <div className={`flow-eg flow-reply${answered ? ' shown' : ''}`}>
            <Streamed text={`“${REPLY}”`} on={answered} />
          </div>
        </div>
      </div>
    </figure>
  );
}
