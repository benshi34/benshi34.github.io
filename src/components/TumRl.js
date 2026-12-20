import { useState } from 'react';
import reward from '../data/tum-rl-reward.json';
import { cx, Detail, useChoice } from './tumFig';

// The pipeline's RL step (TumPipeline), on the warm start's made-up moment (the couch-moving chat), in three beats:
// the model samples replies, the judge scores each against what I actually sent, and the update moves it toward the
// replies that beat the rest. The replies and their scores are made up. The chart is real: RL v4's training reward
// (Inkling 2 Mini from warm start v4, 7a's recipe), the mean reward of each step's 128 rollouts averaged over its two
// runs (rl/runs/v4rl-mini-2026-11-30 and v4rl-rep-mini-2026-11-30, log.jsonl; a resumed step's later row counts), in
// tum-rl-reward.json. The held-out scores in the note (0.69 to 0.75) are from tum-hill-climb.json.

const R = reward.reward;
const SPAN = 4; // the line: a centred 9-step average, fewer steps at the ends
const AVG = R.map((_, i) => {
  const xs = R.slice(Math.max(0, i - SPAN), i + SPAN + 1);
  return xs.reduce((a, b) => a + b, 0) / xs.length;
});
const LO = 0.1;
const HI = 0.5;
const VX = 100;
const VY = 60;
const px = (i) => (i / (R.length - 1)) * VX;
const py = (v) => VY - ((v - LO) / (HI - LO)) * VY;
const line = (vs) => vs.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(2)},${py(v).toFixed(2)}`).join('');
const RAW_PATH = line(R);
const AVG_PATH = line(AVG);
const last = AVG.length - 1;

const SETS = [
  [
    ['ya ofc! what time', 0.8],
    ['sorry can’t this sat :(', 0.1],
    ['Sure, I can help you move the couch.', 0.5],
    ['yess I can help lol', 0.9],
  ],
  [
    ['ya ofc! what time', 0.8],
    ['yes!! i’m in lol', 0.9],
    ['yesss I got u, I’ll bring snacks too lol', 1],
    ['Sure, happy to help after the potluck!', 0.5],
  ],
];
const WHO = ['warm start', 'after 33 steps'];

const DETAIL = {
  model: ['Inkling 2 Mini', 'Starting from the warm start, it answers each RL task 8 ways (4 shown here). Recall questions ride along, scored on the facts, so it keeps looking things up instead of guessing.'],
  judge: ['Judge', 'Scores every reply against what I actually sent: the same call, in my voice.'],
  reward: [
    'Training reward',
    'The judge’s average reward on each step’s RL tasks, over two runs. Each step draws new tasks, so it jumps around; the blue line is a 9-step average. On 600 held-out moments, the reward went from 0.69 to 0.75.',
  ],
};

export default function TumRl({ n, onPoke }) {
  const [sel, choose, setSel] = useChoice(onPoke);
  const tap = (key) => (e) => {
    e.stopPropagation();
    choose(key);
  };
  const set = n >= 3 ? 1 : 0;
  const [hover, setHover] = useState(null);
  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))));
  };

  return (
    <div className="ts">
      <div className="tr" onClick={() => setSel(null)}>
        <div className="tw-task">
          <div className="tw-msg">
            <div className="tw-cap">Sam · Fri, May 2, 2025</div>
            <div className="tw-them">could you help me move a couch after the potluck? it’s heavy lol</div>
          </div>
          <div className="tw-sent tr-sent">
            <div className="tw-cap">What I actually sent</div>
            <div className="tw-mine">yes!! I’ll bring my muscles lol</div>
          </div>
        </div>

        <div className="tr-main">
          <div className="tr-samples">
            <button type="button" className="tr-who" aria-pressed={sel === 'model'} onClick={tap('model')}>
              <b>Inkling 2 Mini</b>
              {n >= 1 && (
                <span key={set} className="tr-ver">
                  {WHO[set]}
                </span>
              )}
            </button>
            {n >= 1 &&
              SETS[set].map(([text, v], i) => (
                <div key={`${set}-${i}`} className="tr-row" style={{ '--i': i }}>
                  <div className="tw-reply">{text}</div>
                  {n >= 2 && (
                    <button
                      type="button"
                      className="tr-score"
                      aria-pressed={sel === 'judge'}
                      aria-label={`Judge’s score ${v.toFixed(1)}`}
                      onClick={tap('judge')}
                      style={{ '--v': v }}
                    >
                      <i />
                      <b>{v.toFixed(1)}</b>
                    </button>
                  )}
                </div>
              ))}
          </div>

          <button
            type="button"
            className={cx('tr-chart', sel === 'reward' && 'sel', n >= 3 && 'drawn')}
            aria-pressed={sel === 'reward'}
            aria-label={`Training reward over 33 RL steps, from ${AVG[0].toFixed(2)} to ${AVG[last].toFixed(2)} (9-step average)`}
            onClick={tap('reward')}
          >
            <span className="tr-chart-head">
              <span className="tr-chart-name">Training reward</span>
              <span className="tr-readout" aria-hidden="true">
                {hover !== null ? `Step ${hover + 1} · ${R[hover].toFixed(2)}` : n >= 3 ? `${AVG[0].toFixed(2)} → ${AVG[last].toFixed(2)}` : ''}
              </span>
            </span>
            <span className="tr-plot" aria-hidden="true" onPointerMove={point} onPointerLeave={() => setHover(null)}>
              <svg className="tr-raw" viewBox={`0 0 ${VX} ${VY}`} preserveAspectRatio="none">
                <path d={RAW_PATH} vectorEffect="non-scaling-stroke" />
              </svg>
              <svg className="tr-avg" viewBox={`0 0 ${VX} ${VY}`} preserveAspectRatio="none">
                <path d={AVG_PATH} vectorEffect="non-scaling-stroke" />
              </svg>
              <i className="tr-end" style={{ top: `${(py(AVG[last]) / VY) * 100}%` }} />
              {hover !== null && (
                <>
                  <i className="tr-cross" style={{ left: `${(px(hover) / VX) * 100}%` }} />
                  <i className="tr-dot" style={{ left: `${(px(hover) / VX) * 100}%`, top: `${(py(R[hover]) / VY) * 100}%` }} />
                </>
              )}
            </span>
            <span className="tr-axis" aria-hidden="true">
              <span>Step 1</span>
              <span>Step 33</span>
            </span>
          </button>
        </div>
      </div>
      <Detail d={sel ? DETAIL[sel] : null} />
    </div>
  );
}
