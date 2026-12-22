import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Streamed, streamMs } from './streaming';

// The two kinds of decision from the paragraph above it, played side by side. Light context: a few principal components,
// found in a couple of records (the couch chat from the training pipeline). Heavy context: a long tail, an old friend's dinner
// invite that takes years of the relationship to call. Every message, record and lean here is made up.

const A = {
  name: 'Light context',
  sub: 'a few principal components',
  who: 'Sam',
  msg: 'could you help me move a couch after the potluck? it’s heavy lol',
  reply: 'yes!! I’ll bring my muscles lol',
  reads: [
    { x: 0.985, text: 'Calendar · free Saturday after the potluck', lean: 0.74 },
    { x: 0.955, text: 'Messages · Sam and I text most days', lean: 0.92 },
  ],
};

const B = {
  name: 'Heavy context',
  sub: 'a long tail',
  who: 'Jordan',
  msg: 'hey!! I’m passing through town next weekend, dinner?',
  reply: 'ahh I’d love to! which night?',
  reads: [
    { x: 0.03, text: '2019 · we text every day', lean: 0.68 },
    { x: 0.16, text: '2020 · they move away', lean: 0.56 },
    { x: 0.28, text: '2021 · I miss their birthday', lean: 0.42 },
    { x: 0.41, text: '2022 · three texts all year', lean: 0.35 },
    { x: 0.55, text: '2023 · they like my photo', lean: 0.45 },
    { x: 0.69, text: '2024 · “we should catch up!!” and we never do', lean: 0.38 },
    { x: 0.83, text: '2025 · a friend: “they asked about you”', lean: 0.55 },
    { x: 0.96, text: 'Last month · they text me happy birthday', lean: 0.63 },
  ],
};

// A hash of k into [0, 1), so the scatter is the same every time.
const rnd = (k) => {
  let x = Math.imul(k ^ 0x2c1b3c6d, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca77);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
};
const ROWS = [0.25, 0.5, 0.75];

// The whole library, as faint dots from 2019 to now.
const LIBRARY = Array.from({ length: 84 }, (_, i) => ({ x: 0.01 + 0.98 * rnd(i), y: ROWS[i % 3] }));

// What each side reads, in order. Heavy context reads three more records between each of the ones it names.
const A_STEPS = A.reads.map((r, i) => ({ ...r, y: 0.5, named: i }));
const B_STEPS = B.reads.flatMap((r, i) => {
  const step = { ...r, y: 0.5, named: i };
  const next = B.reads[i + 1];
  if (!next) return [step];
  const fill = [1, 2, 3].map((k) => ({
    x: r.x + ((next.x - r.x) * (k + (rnd(100 + i * 3 + k) - 0.5) * 0.6)) / 4,
    y: ROWS[(i + k) % 3],
  }));
  return [step, ...fill];
});

const ASK = 300;
const START = ASK + Math.max(streamMs(A.msg), streamMs(B.msg)) + 500;
const A_GAP = 850;
const B_GAP = 230;
const A_REPLY = START + A_STEPS.length * A_GAP + 200;
const B_REPLY = START + B_STEPS.length * B_GAP + 400;
const LOOP = B_REPLY + streamMs(B.reply) + 3800;

const IDLE = { ask: false, a: 0, b: 0, aReply: false, bReply: false };
const DONE = { ask: true, a: A_STEPS.length, b: B_STEPS.length, aReply: true, bReply: true };

function schedule() {
  const ev = [{ at: ASK, set: { ask: true } }];
  A_STEPS.forEach((_, i) => ev.push({ at: START + i * A_GAP, set: { a: i + 1 } }));
  B_STEPS.forEach((_, i) => ev.push({ at: START + i * B_GAP, set: { b: i + 1 } }));
  ev.push({ at: A_REPLY, set: { aReply: true } });
  ev.push({ at: B_REPLY, set: { bReply: true } });
  return ev;
}

function Panel({ side, steps, read, ask, replied }) {
  const lit = steps.slice(0, read);
  const named = lit.filter((s) => s.named !== undefined);
  const leans = named.map((s) => side.reads[s.named].lean);
  const lean = leans.length ? leans[leans.length - 1] : 0.5;
  const shown = named.slice(-2);

  return (
    <section className="dt-panel" aria-label={`${side.name}: ${side.sub}`}>
      <div className="dt-top">
        <div className="dt-name">
          {side.name} <span>{side.sub}</span>
        </div>
        <div className="dt-count">
          {read} {read === 1 ? 'record' : 'records'}
        </div>
      </div>

      <div className="dt-msg">
        <div className="dt-cap">{side.who}</div>
        <Streamed text={side.msg} on={ask} className="dt-bubble dt-them" />
      </div>

      <div className="dt-time" aria-hidden="true">
        <div className="dt-dots">
          {LIBRARY.map((d, i) => (
            <i key={i} className="dt-dot" style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }} />
          ))}
          {lit.map((d, i) => (
            <i key={`l${i}`} className="dt-dot lit" style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%` }} />
          ))}
        </div>
        <div className="dt-ends">
          <span>2019</span>
          <span>now</span>
        </div>
      </div>

      <ul className="dt-reads">
        {shown.map((s, k) => (
          <li key={s.named} className={side.reads.length > 2 && k < shown.length - 1 ? 'old' : undefined}>
            {side.reads[s.named].text}
          </li>
        ))}
      </ul>

      <div className="dt-meter">
        <span>no</span>
        <div className="dt-track" aria-hidden="true">
          {leans.map((v, i) => (
            <i key={i} className="dt-trail" style={{ left: `${v * 100}%` }} />
          ))}
          <b className={leans.length ? 'on' : undefined} style={{ left: `${lean * 100}%` }} />
        </div>
        <span>yes</span>
      </div>

      <div className={`dt-reply${replied ? ' on' : ''}`}>
        <Streamed text={side.reply} on={replied} className="dt-bubble dt-me" />
      </div>
    </section>
  );
}

export default function TumDecisionTypes() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [round, setRound] = useState(0);
  const [s, setS] = useState(IDLE);
  const [still] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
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
    const timers = schedule().map((e) => setTimeout(() => setS((p) => ({ ...p, ...e.set })), e.at));
    timers.push(setTimeout(() => setRound((r) => r + 1), LOOP));
    return () => timers.forEach(clearTimeout);
  }, [visible, still, round]);

  return (
    <figure className="dt" ref={ref}>
      <figcaption className="dt-head">
        <span className="dt-title">Two kinds of decisions</span>
      </figcaption>
      <div className="dt-panels" key={round}>
        <Panel side={A} steps={A_STEPS} read={s.a} ask={s.ask} replied={s.aReply} />
        <Panel side={B} steps={B_STEPS} read={s.b} ask={s.ask} replied={s.bReply} />
      </div>
    </figure>
  );
}
