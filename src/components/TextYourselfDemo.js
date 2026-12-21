import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from './conversationPlayer';
import { useStepStream, strokes } from './streaming';

// Homecoming's Text Yourself page (desktop/src/renderer/yourself.tsx), replaying saved chats between two yous: the you
// texted as on the right in blue (written by AI, or typed), and the you on the slider replying on the left. It plays
// the way the app runs it, their texts and then the reply's, except that each text types itself out a word at a time
// (streaming.js) where the app shows a writing indicator and then the text whole. With questions, each
// is asked of several yous in turn, the slider moving to each one's own thread. With several saved chats (data.chats),
// each replied to by a different you, that you's face on the slider opens its chat: a blue dot marks a chat you haven't
// opened yet, and an arrow at the slider's edge points to one scrolled out of view. Chats that share the you replying
// (or several questions) keep the buttons under the window. A question shows only the yous it was asked of, each face
// opening its answer, with a blue dot on those you haven't read yet.

const G = {
  person: (
    <>
      <circle cx="12" cy="8.2" r="3.6" />
      <path d="M5 19.5c.9-3.6 3.7-5.4 7-5.4s6.1 1.8 7 5.4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16M12 4c2.6 2.9 2.6 13.1 0 16M12 4c-2.6 2.9-2.6 13.1 0 16" />
    </>
  ),
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" />,
  replay: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <path d="M3.5 3.5V8H8" />
    </>
  ),
  skip: <path d="M5 5l9 7-9 7zM18.5 5v14" fill="currentColor" />,
};

export function Glyph({ name, size = 16, strokeWidth = 1.8, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {G[name]}
    </svg>
  );
}

// The app's sparkle for something AI wrote.
function AiMark({ size = 13 }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f8ef7" />
          <stop offset="0.55" stopColor="#9b6cf6" />
          <stop offset="1" stopColor="#ee6aa7" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.6c.6 5 3.2 9.2 10.4 10.4-7.2 1.2-9.8 5.4-10.4 10.4-.6-5-3.2-9.2-10.4-10.4C8.8 10.8 11.4 6.6 12 1.6Z"
        fill={`url(#${id})`}
      />
    </svg>
  );
}

export const NOW = 'now';
export const label = (v) => (v === NOW ? 'You in 2026' : `You on December 15, ${v}`);
export const abbr = (v) => (v === NOW ? 'You in 2026' : `You on Dec 15, ${v}`); // on a phone's narrow toolbar
const saidAs = (v) => (v === NOW ? 'you in 2026' : `you from ${v}`);
const short = (v) => (v === NOW ? '2026' : v);

// A you: its photo, as the app crops it round your face (photos: the folder of them, one `<version>.jpg` a you). With
// none, as the app draws a you with no photo: the year as it's said ('19), or a person for you now.
export function Face({ version, size = 20, photos }) {
  if (photos) return <img src={`${photos}/${version}.jpg`} alt="" draggable={false} />;
  if (version === NOW) return <Glyph name="person" size={size} />;
  return <span className="tyw-mark" data-mark={`’${version.slice(-2)}`} />;
}

// The chats to play, each a thread a you: one saved chat, or questions you typed, each asked of several yous. Moving
// the slider in the app opens that you's own thread, so each you answers in its own.
function chatsOf(data) {
  if (data.chats) return data.chats.map((c) => ({ ...c, threads: [{ replying: c.replying, day: c.day, turns: c.turns }] }));
  if (!data.questions) return [{ threads: [{ replying: data.replying, day: data.day, turns: data.turns }] }];
  return data.questions.map((q) => ({
    ...q,
    threads: q.threads.map((t) => ({
      replying: t.replying,
      day: t.day,
      turns: [{ theirs: { texts: [q.text] }, reply: { texts: t.reply } }],
    })),
  }));
}

// Every moment of the replay, in order, each with how long to wait before it. A thread at a time: their texts, then
// your texts; then the slider moves to the next you. Each text types itself out before the wait for the next starts.
function timeline(threads) {
  const out = [];
  threads.forEach((th, thread) => {
    if (thread) out.push({ thread, kind: 'switch', wait: 2400 });
    th.turns.forEach((t, turn) => {
      t.theirs.texts.forEach((_, i) => out.push({ thread, turn, kind: 'their', i, wait: i ? 380 : 900 }));
      if (!t.reply.texts.length) return; // their texts alone: the replay ends on them
      t.reply.texts.forEach((_, i) => out.push({ thread, turn, kind: 'reply', i, wait: i ? 320 : 1000 }));
    });
  });
  return out;
}


// What's on screen once the replay has reached `step` (-1: nothing yet): which thread, and how far into it.
function shownAt(events, step) {
  const s = { thread: 0, turns: {} };
  for (let j = 0; j <= Math.min(step, events.length - 1); j++) {
    const e = events[j];
    if (e.kind === 'switch') {
      s.thread = e.thread;
      s.turns = {};
      continue;
    }
    if (!s.turns[e.turn]) s.turns[e.turn] = { their: 0, reply: 0 };
    const t = s.turns[e.turn];
    if (e.kind === 'their') t.their = e.i + 1;
    else if (e.kind === 'reply') t.reply = e.i + 1;
  }
  return s;
}

export function Bubble({ who, tail, face, made, children }) {
  return (
    <div className={`tyw-bubble ${who}${tail ? ' tail' : ''}`}>
      {made && (
        <span className="tyw-made" role="img" aria-label={made} title={made}>
          <AiMark size={12} />
        </span>
      )}
      {children}
      {face}
    </div>
  );
}

// The faces at the top: which you replies. Drawn oldest first, now at the right. The yous with a thread here can be
// clicked to open it (pickable), as in the app. `dotted`: the faces with a chat of their own other than this one, each
// marked with a blue dot; `names`: what each pickable face opens, for its label. The Future demo (FutureDemo.js) also
// passes `lead`, the word before the faces, and `badges`, a mark drawn where a face's dot would be.
export function Slider({ years, version, photos, pickable = [], onPick, dotted = [], names = {}, lead = 'Replying', badges = {} }) {
  const scroll = useRef(null);
  const moved = useRef(false);
  // A dotted face scrolled out of view, at either edge: an arrow there opens it.
  const [edge, setEdge] = useState({ left: null, right: null });
  const dots = dotted.join();
  // Scrolled to the right end, unless that cuts off the you replying: then just far enough to show it clear of the
  // fade. Kept so however wide the window is.
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return undefined;
    const place = (smooth) => {
      const on = el.querySelector('.tyw-stop.on');
      const end = el.scrollWidth - el.clientWidth;
      // 56px of room at its left for the fade, or less where that would push it off the right side.
      const inset = parseFloat(getComputedStyle(el).paddingLeft) || 0;
      const pad = on ? Math.min(56, Math.max(0, el.clientWidth - inset - on.offsetWidth)) : 0;
      const to = on && on.offsetLeft - pad < end ? Math.max(0, on.offsetLeft - pad) : end;
      el.classList.toggle('scrolled', to > 0); // the yous cut off at the left fade out
      if (smooth) el.scrollTo({ left: to, behavior: 'smooth' });
      else el.scrollLeft = to;
    };
    place(moved.current);
    moved.current = true;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return; // its first call, or a change that moves nothing
      width = el.clientWidth;
      place(false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [version]);
  useEffect(() => {
    const el = scroll.current;
    const marked = dots ? dots.split(',') : [];
    if (!el || !marked.length) {
      setEdge((e) => (e.left || e.right ? { left: null, right: null } : e));
      return undefined;
    }
    const check = () => {
      const box = el.getBoundingClientRect();
      let left = null;
      let right = null;
      marked.forEach((v) => {
        const stop = el.querySelector(`[data-v="${v}"]`);
        if (!stop) return;
        const r = stop.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        // Each arrow opens the nearest such face on its side.
        if (mid < box.left + 30) left = v; // under the left fade
        else if (mid > box.right - 8) right = right ?? v;
      });
      setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', check);
      observer.disconnect();
    };
  }, [dots, version]);
  const arrow = (side) =>
    edge[side] && (
      <button
        type="button"
        className={`tyw-edge ${side}`}
        onClick={() => onPick(edge[side])}
        aria-label={names[edge[side]] ?? label(edge[side])}
        title={names[edge[side]] ?? label(edge[side])}
      >
        <Glyph name={side === 'left' ? 'chevronLeft' : 'chevronRight'} size={12} strokeWidth={2.4} />
      </button>
    );
  return (
    <div className="tyw-you">
      <div className="tyw-you-wrap">
        <span className="tyw-you-lead">{lead}</span>
        <div className="tyw-you-pane">
          <div className="tyw-you-scroll" ref={scroll}>
            <div className="tyw-you-track">
              <div className="tyw-you-line" />
              <div className="tyw-you-row">
                {years.map((v) => {
                  const can = !!onPick && pickable.includes(v);
                  const Stop = can ? 'button' : 'div';
                  return (
                    <Stop
                      key={v}
                      data-v={v}
                      className={`tyw-stop${v === version ? ' on' : ''}`}
                      {...(can && {
                        type: 'button',
                        onClick: () => onPick(v),
                        'aria-pressed': v === version,
                        'aria-label': names[v] ?? `${label(v)}’s answer`,
                        title: names[v] ?? (v === version ? 'Answering' : 'Click to see this you’s answer'),
                      })}
                    >
                      <span className="tyw-face">
                        <Face version={v} photos={photos} />
                      </span>
                      {dotted.includes(v) && <span className="tyw-dot" aria-hidden="true" />}
                      {badges[v]}
                      <span className="tyw-year">{short(v)}</span>
                    </Stop>
                  );
                })}
              </div>
            </div>
          </div>
          {arrow('left')}
          {arrow('right')}
        </div>
      </div>
    </div>
  );
}

const YEARS = ['2019', '2020', '2021', '2022', '2023', '2024', '2025', NOW];
const who = (v) => label(v).replace(/^You/, 'you');

// Where each demo was when its slide was left (which chat, how far in, what you've read), for as long as the page is
// open: the deck mounts only the slide on screen, so coming back picks up there instead of starting over.
const SAVED = new WeakMap();

export default function TextYourselfDemo({ data, photos }) {
  const { typed, provider, model } = data;
  const chats = useMemo(() => chatsOf(data), [data]);
  const [saved] = useState(() => SAVED.get(data));
  const [asked, setAsked] = useState(saved?.asked ?? 0);
  // Saved chats each replied to by a different you: which chat each of those faces opens. Null when two share a you
  // (the faces couldn't tell them apart), or for questions: then the buttons under the window switch.
  const byFace = useMemo(() => {
    if (!data.chats || chats.length < 2) return null;
    const m = {};
    for (let i = 0; i < chats.length; i++) {
      if (chats[i].replying in m) return null;
      m[chats[i].replying] = i;
    }
    return m;
  }, [data.chats, chats]);
  const { threads } = chats[asked];
  // Who texts, and about what: the chat's own when each chat is between its own two yous.
  const textingAs = chats[asked].textingAs ?? data.textingAs;
  const topic = chats[asked].topic ?? data.topic;
  const events = useMemo(() => timeline(threads), [threads]);
  const last = events.length - 1;
  // Where each thread is complete: what clicking its you on the slider shows.
  const ends = useMemo(() => threads.map((_, k) => events.reduce((at, e, j) => (e.thread === k ? j : at), -1)), [threads, events]);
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

  // The text the replay is on, typing itself out while it plays (both sides). Stopped (skip, a face clicked, the end),
  // every text is whole.
  const cur = events[step];
  const curWords = useMemo(() => {
    if (!cur || !(cur.kind === 'reply' || cur.kind === 'their')) return null;
    const t = threads[cur.thread].turns[cur.turn];
    return strokes((cur.kind === 'their' ? t.theirs : t.reply).texts[cur.i]);
  }, [cur, threads]);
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

  // The newest text in view, as in Messages: scrolled inside the window, never the page. Kept there as a text streams.
  useEffect(() => {
    const el = thread.current;
    if (!el || !playing) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [step, playing, soFar]);

  // What you've read, as in Messages: a chat once it's opened, a you's answer once it's been on screen ("chat/you"
  // keys). The rest keep a blue dot on their face. Kept through replays and slide changes.
  const shownThread = shownAt(events, step).thread;
  const [read, setRead] = useState(() => saved?.read ?? new Set());
  useEffect(() => {
    const keys = step >= 0 ? [`${asked}`, `${asked}/${shownThread}`] : [`${asked}`];
    setRead((r) => (keys.every((k) => r.has(k)) ? r : new Set([...r, ...keys])));
  }, [step, asked, shownThread]);
  useEffect(() => {
    SAVED.set(data, { asked, step, playing, started: started.current, read });
  }, [data, asked, step, playing, read]);
  // Back on this slide partway through: the newest text in view, where it was left.
  useLayoutEffect(() => {
    if (saved && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [saved]);

  const toEnd = () =>
    requestAnimationFrame(() => {
      const el = thread.current;
      if (el) el.scrollTop = el.scrollHeight; // the end, in view
    });
  const replay = () => {
    started.current = true;
    if (thread.current) thread.current.scrollTop = 0;
    setStep(-1);
    setPlaying(true);
  };
  const skip = () => {
    setPlaying(false);
    setStep(last);
    toEnd();
  };
  // A you on the slider: its thread, complete.
  const open = (v) => {
    const k = threads.findIndex((t) => t.replying === v);
    if (k < 0) return;
    started.current = true;
    setPlaying(false);
    setStep(ends[k]);
    toEnd();
  };
  // Another question: played from the start, from the first you.
  const ask = (i) => {
    if (i === asked && playing) return;
    started.current = true;
    if (thread.current) thread.current.scrollTop = 0;
    setAsked(i);
    setStep(-1);
    setPlaying(true);
  };

  const s = shownAt(events, step);
  const { replying, day, turns } = threads[s.thread];
  // Two past yous: both named short in the toolbar, or the first is cut off before its year.
  const both = textingAs !== NOW && replying !== NOW;
  const them = (
    <span className="tyw-avatar theirs" aria-hidden="true">
      <Face version={textingAs} size={15} photos={photos} />
    </span>
  );
  const you = (
    <span className="tyw-avatar" aria-hidden="true">
      <Face version={replying} size={15} photos={photos} />
    </span>
  );
  // Their side has the sparkle when AI wrote it; what you typed has none.
  const made = typed ? undefined : `Written by AI as ${saidAs(textingAs)}${topic ? `: ${topic}` : ''}`;
  const running = playing && (step < last || streaming);
  // A text as it shows now: the one typing only what is typed so far.
  const live = (kind, turn, i, text) =>
    soFar != null && cur.kind === kind && cur.turn === turn && cur.i === i ? soFar : text;

  return (
    <div className="tyw-demo">
      <div
        className="tyw"
        ref={root}
        role="group"
        aria-label={`Homecoming's Text Yourself: ${who(textingAs)} texting ${who(replying)}`}
      >
        <div className="tyw-toolbar">
          <div className="tyw-who">
            <span className="tyw-who-face" aria-hidden="true">
              <Face version={textingAs} size={14} photos={photos} />
            </span>
            <span className="tyw-who-name">
              <span className="tyw-long">{both ? abbr(textingAs) : label(textingAs)}</span>
              <span className="tyw-abbr">{abbr(textingAs)}</span>
            </span>
            <Glyph name="arrowRight" size={12} strokeWidth={2.2} className="tyw-who-arrow" />
            <span className="tyw-who-face" aria-hidden="true">
              <Face version={replying} size={14} photos={photos} />
            </span>
            <span className="tyw-who-you">{both ? abbr(replying) : label(replying)}</span>
          </div>
          <span className="tyw-spacer" />
          {provider && (
            <span className="tyw-provider">
              <Glyph name="globe" size={14} />
              {provider}
              <span className="tyw-sub">{model}</span>
            </span>
          )}
          {/* The demo's own control, not the app's: play, replay, or skip to the end. */}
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

        {byFace ? (
          // Chats between two yous: one button each, both faces on it, so what opens what is plain. Unread: a blue dot.
          <div className="tyw-chats" role="group" aria-label="Chats">
            {chats.map((c, i) => {
              const from = c.textingAs ?? data.textingAs;
              return (
                <button
                  key={c.id ?? i}
                  type="button"
                  className="tyw-chat"
                  aria-pressed={i === asked}
                  title={c.text}
                  onClick={() => i !== asked && ask(i)}
                >
                  <span className="tyw-chat-face" aria-hidden="true">
                    <Face version={from} size={13} photos={photos} />
                  </span>
                  <Glyph name="arrowRight" size={10} strokeWidth={2.4} className="tyw-chat-arrow" />
                  <span className="tyw-chat-face" aria-hidden="true">
                    <Face version={c.replying} size={13} photos={photos} />
                  </span>
                  <span className="tyw-chat-name">{c.short ?? `${short(from)} → ${short(c.replying)}`}</span>
                  {i !== asked && !read.has(`${i}`) && <span className="tyw-chat-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ) : (
          <Slider
            years={data.questions ? YEARS.filter((v) => threads.some((t) => t.replying === v)) : YEARS}
            version={replying}
            photos={photos}
            pickable={threads.length > 1 ? threads.map((t) => t.replying) : []}
            onPick={open}
            dotted={
              data.questions && threads.length > 1
                ? threads.filter((_, k) => k !== s.thread && !read.has(`${asked}/${k}`)).map((t) => t.replying)
                : []
            }
          />
        )}

        <div className="tyw-scroll" ref={thread}>
          <div className="tyw-thread" key={`${asked}-${s.thread}`}>
            <div className="tyw-day">{day}</div>
            {turns.map((t, i) => {
              const at = s.turns[i];
              if (!at) return null;
              const theirN = at.their;
              const replyN = at.reply;
              return (
                <div key={i} className="tyw-turn">
                  {t.theirs.texts.slice(0, theirN).map((text, j) => (
                    <Bubble
                      key={j}
                      who="them"
                      tail={j === theirN - 1}
                      face={j === theirN - 1 ? them : undefined}
                      made={j === 0 ? made : undefined}
                    >
                      {live('their', i, j, text)}
                    </Bubble>
                  ))}
                  {t.reply.texts.slice(0, replyN).map((text, j) => (
                    <Bubble key={j} who="me" tail={j === replyN - 1} face={j === replyN - 1 ? you : undefined}>
                      {live('reply', i, j, text)}
                    </Bubble>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {!byFace && data.questions && threads.length > 1 && (
        <p className="tyw-hint">Each you answers in turn. Tap a face to jump to its answer.</p>
      )}
      {chats.length > 1 && !byFace && (
        <div className="tyw-asks" role="group" aria-label={data.chats ? 'Conversations' : 'Questions'}>
          {chats.map((c, i) => (
            <button
              key={c.id ?? i}
              type="button"
              className="tyw-ask"
              aria-pressed={i === asked}
              title={c.text}
              onClick={() => ask(i)}
            >
              {c.short ?? c.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
