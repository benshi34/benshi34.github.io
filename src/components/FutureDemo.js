import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from './conversationPlayer';
import { Bubble, Face, Glyph, NOW, Slider, abbr, label } from './TextYourselfDemo';
import { useStepStream, strokes } from './streaming';

// Each you forecasts its own life a year on; the you a year later says how things are; a judge says whether the two line
// up. You now forecasts too, and that one is left open: the future that hasn't happened yet. Drawn in Text Yourself's
// window, as the other demos are: you now texts the questions on the right; the yous answer on the left. It plays the
// way the Self-reflection demo does, each you in turn, and a face on the row opens its forecast, complete. Each face
// carries its verdict for the question picked, so the row reads as a track record. Each text types itself out a word at
// a time (streaming.js).

const VERDICTS = {
  right: { text: 'Lined up', glyph: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
  partly: { text: 'Partly lined up', glyph: <path d="M5 12h14" /> },
  missed: { text: 'Didn’t line up', glyph: <path d="M7 7l10 10M17 7L7 17" /> },
  unclear: { text: 'Hard to tell', glyph: <path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 2-2.8 2.6-2.8 4M12 17.5h.01" /> },
  open: { text: 'Not known yet', glyph: <path d="M6 12h.01M12 12h.01M18 12h.01" /> },
};

function Mark({ verdict, size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {VERDICTS[verdict].glyph}
    </svg>
  );
}

// Every moment of a question's replay, each with how long to wait before it: a you at a time, its forecast asked and
// answered, then a year on, the check asked and answered and the verdict; for you now, the forecast and an open year.
// Each text types itself out before the wait for the next one starts.
function timeline(rows) {
  const out = [];
  rows.forEach((r, row) => {
    if (row) out.push({ row, kind: 'switch', wait: 2400 });
    out.push({ row, kind: 'ask', wait: 900 });
    r.prediction.forEach((_, i) => out.push({ row, kind: 'predict', i, wait: i ? 320 : 1000 }));
    out.push({ row, kind: 'later', wait: 1300 });
    if (!r.later) return;
    out.push({ row, kind: 'check', wait: 900 });
    r.actual.forEach((_, i) => out.push({ row, kind: 'actual', i, wait: i ? 320 : 1000 }));
    out.push({ row, kind: 'verdict', wait: 900 });
  });
  return out;
}

function shownAt(events, step) {
  const s = { row: 0, ask: false, predict: 0, later: false, check: false, actual: 0, verdict: false };
  for (let j = 0; j <= Math.min(step, events.length - 1); j++) {
    const e = events[j];
    if (e.kind === 'switch') Object.assign(s, { row: e.row, ask: false, predict: 0, later: false, check: false, actual: 0, verdict: false });
    else if (e.kind === 'ask') s.ask = true;
    else if (e.kind === 'predict') s.predict = e.i + 1;
    else if (e.kind === 'later') s.later = true;
    else if (e.kind === 'check') s.check = true;
    else if (e.kind === 'actual') s.actual = e.i + 1;
    else if (e.kind === 'verdict') s.verdict = true;
  }
  return s;
}

// Where the demo was when its slide was left, for as long as the page is open (the deck mounts only the slide on screen).
const SAVED = new WeakMap();

export default function FutureDemo({ data, photos }) {
  const { questions } = data;
  const [saved] = useState(() => SAVED.get(data));
  const [asked, setAsked] = useState(saved?.asked ?? 0);
  const q = questions[asked];
  const rows = q.rows;
  const events = useMemo(() => timeline(rows), [rows]);
  const last = events.length - 1;
  const ends = useMemo(() => rows.map((_, k) => events.reduce((at, e, j) => (e.row === k ? j : at), -1)), [rows, events]);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const [step, setStep] = useState(saved ? Math.min(saved.step, last) : reduced ? last : -1);
  const [playing, setPlaying] = useState(saved?.playing ?? false);
  const started = useRef(saved ? saved.started : reduced);
  const root = useRef(null);
  const thread = useRef(null);

  // Starts once the window is mostly in view, and only the first time.
  useEffect(() => {
    const el = root.current;
    if (!el || started.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0.45 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The text the replay is on, typing itself out while it plays. Stopped (skip, a face clicked, the end), every text is
  // whole.
  const cur = events[step];
  const curWords = useMemo(() => {
    if (!cur) return null;
    const row = rows[cur.row];
    const text = { ask: q.forecast, check: q.check, predict: row.prediction[cur.i], actual: row.actual?.[cur.i] }[cur.kind];
    return text ? strokes(text) : null;
  }, [cur, rows, q]);
  const { text: soFar, streaming } = useStepStream(step, curWords, playing);

  // The next moment once this one's text has finished streaming.
  useEffect(() => {
    if (!playing || streaming) return undefined;
    if (step >= last) {
      setPlaying(false);
      return undefined;
    }
    const id = setTimeout(() => setStep((s) => s + 1), events[step + 1].wait);
    return () => clearTimeout(id);
  }, [playing, streaming, step, last, events]);

  useEffect(() => {
    const el = thread.current;
    if (!el || !playing) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [step, playing, soFar]);

  useEffect(() => {
    SAVED.set(data, { asked, step, playing, started: started.current });
  }, [data, asked, step, playing]);
  useLayoutEffect(() => {
    if (saved && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [saved]);

  const toTop = () => {
    if (thread.current) thread.current.scrollTop = 0;
  };
  const replay = () => {
    started.current = true;
    toTop();
    setStep(-1);
    setPlaying(true);
  };
  const skip = () => {
    setPlaying(false);
    setStep(last);
    requestAnimationFrame(() => {
      if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
    });
  };
  // A face on the row: that you's forecast and its check, complete, from the top.
  const open = (v) => {
    const k = rows.findIndex((r) => r.version === v);
    if (k < 0) return;
    started.current = true;
    setPlaying(false);
    setStep(ends[k]);
    requestAnimationFrame(toTop);
  };
  const ask = (i) => {
    if (i === asked && playing) return;
    started.current = true;
    toTop();
    setAsked(i);
    setStep(-1);
    setPlaying(true);
  };

  const s = shownAt(events, step);
  const r = rows[s.row];
  const running = playing && (step < last || streaming);
  // A text as it shows now: the one typing only what is typed so far.
  const live = (kind, i, text) => (soFar != null && cur.kind === kind && (cur.i ?? 0) === i ? soFar : text);
  const avatar = (v) => (
    <span className="tyw-avatar" aria-hidden="true">
      <Face version={v} size={15} photos={photos} />
    </span>
  );
  const nowFace = (
    <span className="tyw-avatar theirs" aria-hidden="true">
      <Face version={NOW} size={15} photos={photos} />
    </span>
  );
  const badges = Object.fromEntries(
    rows.map((x) => {
      const v = x.later ? x.verdict : 'open';
      return [x.version, <span key="b" className={`fut-badge ${v}`} aria-hidden="true"><Mark verdict={v} size={9} /></span>];
    })
  );
  const graded = rows.filter((x) => x.later);
  const count = (v) => graded.filter((x) => x.verdict === v).length;
  const tally = [
    [count('right'), 'lined up'],
    [count('partly'), 'partly'],
    [count('missed'), 'didn’t'],
    [count('unclear'), 'hard to tell'],
  ].filter(([n]) => n);

  return (
    <div className="tyw-demo fut-demo">
      <div className="tyw" ref={root} role="group" aria-label={`Homecoming's Text Yourself: ${label(r.version)} predicting a year on`}>
        <div className="tyw-toolbar">
          <div className="tyw-who">
            <span className="tyw-who-face" aria-hidden="true">
              <Face version={r.version} size={14} photos={photos} />
            </span>
            <span className="tyw-who-name">{abbr(r.version)}</span>
            <Glyph name="arrowRight" size={12} strokeWidth={2.2} className="tyw-who-arrow" />
            {r.later ? (
              <>
                <span className="tyw-who-face" aria-hidden="true">
                  <Face version={r.later} size={14} photos={photos} />
                </span>
                <span className="tyw-who-you">{abbr(r.later)}</span>
              </>
            ) : (
              <span className="tyw-who-you fut-open-name">A year from now</span>
            )}
          </div>
          <span className="tyw-spacer" />
          <button
            type="button"
            className="tyw-replay"
            onClick={running ? skip : replay}
            aria-label={running ? 'Skip to the end' : step < 0 ? 'Play' : 'Replay'}
            title={running ? 'Skip to the end' : step < 0 ? 'Play' : 'Replay'}
          >
            <Glyph name={running ? 'skip' : step < 0 ? 'play' : 'replay'} size={12} strokeWidth={2} />
            <span>{running ? 'Skip to the end' : step < 0 ? 'Play' : 'Replay'}</span>
          </button>
        </div>

        <Slider
          years={rows.map((x) => x.version)}
          version={r.version}
          photos={photos}
          pickable={rows.map((x) => x.version)}
          onPick={open}
          lead="Predicting"
          badges={badges}
          names={Object.fromEntries(
            rows.map((x) => [
              x.version,
              x.later
                ? `${label(x.version)}’s forecast: ${VERDICTS[x.verdict].text.toLowerCase()}`
                : `${label(x.version)}’s forecast: not known yet`,
            ])
          )}
        />

        <div className="tyw-scroll" ref={thread}>
          <div className="tyw-thread" key={`${asked}-${s.row}`}>
            <div className="tyw-day">{r.day}</div>
            {s.ask && (
              <div className="tyw-turn">
                <Bubble who="them" tail face={nowFace}>
                  {live('ask', 0, q.forecast)}
                </Bubble>
                {r.prediction.slice(0, s.predict).map((text, j) => (
                  <Bubble key={j} who="me" tail={j === s.predict - 1} face={j === s.predict - 1 ? avatar(r.version) : undefined}>
                    {live('predict', j, text)}
                  </Bubble>
                ))}
              </div>
            )}
            {s.later && r.later && (
              <div className="tyw-day fut-later">
                A year later · {r.laterDay}
              </div>
            )}
            {s.later && !r.later && (
              <div className="fut-unknown">
                <span className="fut-pill open">
                  <Mark verdict="open" />
                  Not known yet
                </span>
                <span className="fut-why">We’ll find out in a year.</span>
              </div>
            )}
            {s.check && (
              <div className="tyw-turn">
                <Bubble who="them" tail face={nowFace}>
                  {live('check', 0, q.check)}
                </Bubble>
                {r.actual.slice(0, s.actual).map((text, j) => (
                  <Bubble key={j} who="me" tail={j === s.actual - 1} face={j === s.actual - 1 ? avatar(r.later) : undefined}>
                    {live('actual', j, text)}
                  </Bubble>
                ))}
              </div>
            )}
            {s.verdict && (
              <div className="fut-verdict">
                <span className={`fut-pill ${r.verdict}`}>
                  <Mark verdict={r.verdict} />
                  {VERDICTS[r.verdict].text}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="tyw-hint">
        {tally.length
          ? `${questions.length > 1 ? 'Past yous on this one' : 'Your past yous’ forecasts'}: ${tally.map(([n, t]) => `${n} ${t}`).join(' · ')}. `
          : ''}
        Tap a face to see its forecast.
      </p>
      {questions.length > 1 && (
        <div className="tyw-asks" role="group" aria-label="Questions">
          {questions.map((x, i) => (
            <button key={x.id} type="button" className="tyw-ask" aria-pressed={i === asked} title={x.forecast} onClick={() => ask(i)}>
              {x.short}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
