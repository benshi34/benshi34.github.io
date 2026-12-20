import { useEffect, useRef, useState } from 'react';

// Six simulated chats from the trained Inkling 2 Mini's eval, two at a time: a model plays the friend, and Mini replies
// as me on that date. Each pair's messages appear in order; while the reader hasn't picked a tab, the pairs take turns.

const PAGES = [
  { label: '2020 & 2022', chats: [0, 1] },
  { label: '2024', chats: [2, 3] },
  { label: 'Now', chats: [4, 5] },
];
const STEP = 380;
const HOLD = 6000;

const still = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Chat({ chat, shown }) {
  return (
    <section className="ms-chat" aria-label={`${chat.title}, ${chat.date}`}>
      <header className="ms-top">
        <b>{chat.title}</b>
        <span>Mini as me · {chat.date}</span>
      </header>
      <div className="ms-body">
        {chat.messages.map((m, i) => {
          const on = i < shown;
          if (m.gap) {
            return (
              <div key={i} className={`ms-gap${on ? ' on' : ''}`} aria-hidden="true">
                ⋯
              </div>
            );
          }
          const next = chat.messages[i + 1];
          const last = !next || next.gap || next.me !== m.me;
          return (
            <div key={i} className={`ms-msg ${m.me ? 'ms-me' : 'ms-them'}${last ? ' ms-last' : ''}${on ? ' on' : ''}`}>
              <span>{m.text}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TumMiniSamples({ data }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState(false);
  const [shown, setShown] = useState(still() ? Infinity : 0);
  const longest = (p) => Math.max(...PAGES[p].chats.map((c) => data.chats[c].messages.length));

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // Play the page's messages in order, then (until the reader picks a tab) move on to the next pair.
  useEffect(() => {
    if (still() || !visible) return undefined;
    setShown(0);
    const n = longest(page);
    const timers = [];
    for (let k = 1; k <= n; k++) timers.push(setTimeout(() => setShown(k), k * STEP));
    if (!picked) timers.push(setTimeout(() => setPage((p) => (p + 1) % PAGES.length), n * STEP + HOLD));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, visible, picked]);

  const pick = (p) => {
    setPicked(true);
    if (p === page) return;
    if (!still()) setShown(0);
    setPage(p);
  };

  return (
    <figure className="ms" ref={ref}>
      <figcaption className="ms-head">
        <span className="ms-title">Inkling 2 Mini, texting as me</span>
        <span className="ms-sub">
          Six simulated chats from its eval. A model plays the friend (gray); every blue reply is the trained Inkling 2
          Mini (v5ar in the chart above), as me on that date. Picked from its 72 chats.
        </span>
      </figcaption>
      <div className="ms-tabs" role="tablist" aria-label="Chats">
        {PAGES.map((p, i) => (
          <button
            key={p.label}
            type="button"
            role="tab"
            aria-selected={i === page}
            className={`ms-tab${i === page ? ' on' : ''}`}
            onClick={() => pick(i)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="ms-pages">
        {PAGES.map((p, i) => (
          <div key={p.label} className={`ms-page${i === page ? ' on' : ''}`} role="tabpanel" aria-hidden={i !== page}>
            {p.chats.map((c) => (
              <Chat key={c} chat={data.chats[c]} shown={i === page ? shown : 0} />
            ))}
          </div>
        ))}
      </div>
    </figure>
  );
}

export default TumMiniSamples;
