import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import TumTaskSample from './TumTaskSample';
import TumWarmStart from './TumWarmStart';
import TumRl from './TumRl';
import { cx } from './tumFig';

// The training pipeline (q1_user_model training/pipeline.sh and harness/RL.md): tasks sampled from my history, each at
// its own date; a warm start distilled from frontier models that play me; then RL with a judge. One model serves every
// date: a version is that model given its date and my library cut there. A stepper names the three steps, one line
// joining their dots; each step is drawn in three beats, its details a tap away.

const STEPS = [
  {
    key: 'tasks',
    label: 'Sample tasks',
    title: 'Sample tasks from my history',
    phases: ['Sample', 'Label', 'Split'],
    Example: TumTaskSample,
  },
  {
    key: 'warm',
    label: 'Warm start',
    title: 'Warm start: rejection sampling for trajectories from bigger models',
    phases: ['Draft', 'Judge', 'Learn'],
    Example: TumWarmStart,
  },
  {
    key: 'rl',
    label: 'RL',
    title: 'RL: practice against a judge',
    phases: ['Sample', 'Score', 'Update'],
    beat: 2700,
    Example: TumRl,
  },
];

const BEATS = 3;
const BEAT = 1900;
const HOLD = 3400;

// Plays each step in turn while the figure is on screen. Picking a step, or tapping inside one, stops the cycling;
// picking the one on show again replays it.
export default function TumPipeline() {
  const ref = useRef(null);
  const [at, setAt] = useState(0);
  const [n, setN] = useState(0);
  const [run, setRun] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const [still] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const panels = useRef(null);
  const [height, setHeight] = useState(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // The panel takes the height of the step on show, easing between steps.
  useLayoutEffect(() => {
    const el = panels.current?.children[at];
    if (!el) return undefined;
    const sync = () => setHeight(el.offsetHeight);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [at]);

  useEffect(() => {
    if (still) {
      setN(BEATS);
      return undefined;
    }
    setN(0);
    if (!visible) return undefined;
    const beat = STEPS[at].beat ?? BEAT;
    const timers = Array.from({ length: BEATS }, (_, i) => setTimeout(() => setN(i + 1), 400 + i * beat));
    if (auto) timers.push(setTimeout(() => setAt((i) => (i + 1) % STEPS.length), 400 + BEATS * beat + HOLD));
    return () => timers.forEach(clearTimeout);
  }, [at, run, visible, still, auto]);

  const pick = (i) => {
    setAuto(false);
    if (i === at) setRun((r) => r + 1);
    else setAt(i);
  };

  return (
    <figure className="tp" ref={ref} aria-label="The training pipeline behind each temporal user model">
      <div className="tp-steps" role="tablist" aria-label="Training steps">
        <div className="tp-track" aria-hidden="true">
          <i style={{ '--p': at / (STEPS.length - 1) }} />
        </div>
        {STEPS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            id={`tp-tab-${s.key}`}
            aria-selected={i === at}
            aria-controls={`tp-panel-${s.key}`}
            className={cx('tp-step', i <= at && 'done', i === at && 'on')}
            onClick={() => pick(i)}
          >
            <span className="tp-dot">{i + 1}</span>
            <span className="tp-step-label">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="tp-panels" style={height ? { height } : undefined}>
        <div ref={panels}>
          {STEPS.map((s, i) => (
            <div
              key={s.key}
              role="tabpanel"
              id={`tp-panel-${s.key}`}
              aria-labelledby={`tp-tab-${s.key}`}
              hidden={i !== at}
              className="tp-panel"
            >
              <div className="tp-title">{s.title}</div>
              <div className="tp-stage">
                <div className="tp-ex-head">
                  <div className="tp-ex-label">Example</div>
                  <ol className="tp-phases" aria-hidden="true">
                    {s.phases.map((ph, k) => (
                      <li key={ph} className={cx(i === at && k === n - 1 && 'on', i === at && k < n - 1 && 'done')}>
                        {ph}
                      </li>
                    ))}
                  </ol>
                </div>
                <s.Example n={i === at ? n : 0} onPoke={() => setAuto(false)} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
