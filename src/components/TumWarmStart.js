import { cx, Detail, useChoice } from './tumFig';

// The pipeline's warm start (TumPipeline), in three beats, on one made-up moment (the couch-moving chat): bigger models
// play me and draft trajectories, their lookups in my library and then the reply; a judge checks each against what I
// actually sent and keeps only a match; Inkling 2 Mini learns the kept trajectory whole. The counts in the details are
// the v7 warm-start set's.

const TEACHER = {
  sol: { name: 'gpt-6.1-sol', color: '#5a67d8' },
  kimi: { name: 'Kimi K2.6', color: '#e0457b' },
};

const DRAFTS = [
  { t: 'sol', looks: ['Sam'], reply: 'sorry can’t this sat :(', ok: false, why: 'Wrong call' },
  { t: 'kimi', looks: [], reply: 'Let me check my schedule and get back to you!', ok: false, why: 'Not my voice' },
  { t: 'sol', looks: ['Sam', 'potluck'], reply: 'yesss I got u, I’ll bring snacks too lol', ok: true, why: 'Kept' },
];
const KEPT = DRAFTS.find((d) => d.ok);

const DETAIL = {
  sol: ['gpt-6.1-sol', 'Plays me: it looks things up in my library as of that date and writes my reply, prompted with my real texts so it sounds like me. Where it misses, it gets three tries.'],
  kimi: ['Kimi K2.6', 'Plays me the same way, its thinking included.'],
  judge: ['Judge', 'A reply is kept only if it makes the call I made and sounds like me (decisions), gets the facts right (recall), or is backed by my records (reflection).'],
  student: ['Inkling 2 Mini', 'Learns from the kept trajectories whole, lookups included: 1,395 of them (689 simulated chats, 571 decisions, 70 reflection, 45 recall and people, 20 lookups).', 'LoRA, one epoch'],
};

const Search = () => (
  <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5l3.5 3.5" />
  </svg>
);

const Mark = ({ ok }) => (
  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
    <circle cx="8" cy="8" r="7.5" />
    <path d={ok ? 'M4.6 8.3l2.2 2.2 4.6-4.8' : 'M5.5 5.5l5 5M10.5 5.5l-5 5'} />
  </svg>
);

// A trajectory: its lookups, then the reply. Each line appears in turn while the draft is written.
function Lines({ d, start = 0 }) {
  return (
    <>
      {d.looks.map((q, i) => (
        <div key={q} className="tw-look" style={{ '--d': start + i * 260 }}>
          <Search />
          search: {q}
        </div>
      ))}
      <div className="tw-reply" style={{ '--d': start + d.looks.length * 260 }}>
        {d.reply}
      </div>
    </>
  );
}

export default function TumWarmStart({ n, onPoke }) {
  const [sel, choose, setSel] = useChoice(onPoke);
  const tap = (key) => (e) => {
    e.stopPropagation();
    choose(key);
  };

  return (
    <div className="ts">
      <div
        className={cx('tw', n >= 1 && 'drafted', n >= 2 && 'judged', n >= 3 && 'learnt')}
        onClick={() => setSel(null)}
      >
        <div className="tw-task">
          <div className="tw-msg">
            <div className="tw-cap">Sam · Fri, May 2, 2025</div>
            <div className="tw-them">could you help me move a couch after the potluck? it’s heavy lol</div>
          </div>
          <div className="tw-sent">
            <div className="tw-cap">What I actually sent</div>
            <div className="tw-mine">yes!! I’ll bring my muscles lol</div>
          </div>
        </div>

        <div className="tw-cards">
          {DRAFTS.map((d, i) => (
            <div key={i} className={cx('tw-card', d.ok ? 'ok' : 'no')} style={{ '--c': TEACHER[d.t].color, '--d0': i * 700 }}>
              <button type="button" className="tw-who" aria-pressed={sel === d.t} onClick={tap(d.t)}>
                <i />
                {TEACHER[d.t].name}
              </button>
              <Lines d={d} start={i * 700 + 150} />
              <button type="button" className="tw-verdict" aria-pressed={sel === 'judge'} onClick={tap('judge')}>
                <Mark ok={d.ok} />
                {d.why}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          className={cx('tw-student', sel === 'student' && 'sel')}
          aria-pressed={sel === 'student'}
          onClick={tap('student')}
        >
          <span className="tw-student-name">Inkling 2 Mini</span>
          <span className="tw-learnt" style={{ '--c': TEACHER[KEPT.t].color }}>
            {KEPT.looks.map((q) => (
              <span key={q} className="tw-look">
                <Search />
                {q}
              </span>
            ))}
            <span className="tw-reply">{KEPT.reply}</span>
          </span>
        </button>
      </div>
      <Detail d={sel ? DETAIL[sel] : null} />
    </div>
  );
}
